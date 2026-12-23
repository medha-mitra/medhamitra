/**
 * Log-in with Supabase Auth.
 *
 *  - Sign up: name, email and password, then a 6-digit code emailed to confirm the address.
 *  - Log in: email (or privileged login ID) and password.
 *  - Google: only for accounts that already exist (the before-user-created hook in
 *    0009_google_signin_only.sql refuses new Google accounts on the server). Google's own sign-in
 *    is enough: no extra emailed code.
 *  - Forgot password: a 6-digit code, then a new password.
 *
 * After log-in the person's `profiles` row becomes the current user for the screens.
 */
import type { User } from '@/types';
import { supabase } from '@/lib/supabase';
import { config } from '@/lib/config';
import { db } from './mock-db';
import { AuthError, type AuthStep, type CodePurpose } from './auth-types';

/** Privileged log-in IDs (GKVIP01...) are stored in Supabase Auth as this email. */
export const PRIVILEGED_EMAIL_DOMAIN = 'privileged.mitramedha.in';
const toEmail = (identifier: string) => {
  const v = identifier.trim().toLowerCase();
  return v.includes('@') ? v : `${v}@${PRIVILEGED_EMAIL_DOMAIN}`;
};

interface ProfileRow {
  id: string; full_name: string; role: 'student' | 'admin'; status: 'active' | 'suspended';
  city: string | null; phone: string | null; target_exam: string | null; trial_ends_at: string;
  is_privileged: boolean; login_id: string | null; created_at: string; last_active_at: string;
}

/** The signed-in person as Supabase Auth knows them (email + Google/sign-up metadata). */
interface AuthUser { id: string; email?: string; created_at?: string; user_metadata?: Record<string, unknown> }

/** Best display name: the profile's name, else Google's full_name / name, else the part of the email before @. */
function displayName(p: Partial<ProfileRow> | null, au: AuthUser | null, email: string): string {
  const meta = au?.user_metadata ?? {};
  const pick = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '');
  return pick(p?.full_name) || pick(meta.full_name) || pick(meta.name) || email.split('@')[0] || 'Student';
}

function toUser(p: ProfileRow, email: string, au: AuthUser | null = null): User {
  return {
    id: p.id, name: displayName(p, au, email), email, role: p.role, status: p.status,
    trialEndsAt: p.trial_ends_at, privileged: p.is_privileged || undefined, loginId: p.login_id ?? undefined,
    city: p.city ?? '—', phone: p.phone ?? undefined, targetExam: p.target_exam ?? undefined,
    joinedAt: (p.created_at ?? new Date().toISOString()).slice(0, 10), lastActiveAt: p.last_active_at ?? new Date().toISOString(),
  };
}

/** Put the signed-in person into the local store so every screen (including the navbar) sees them. */
function adopt(user: User | null) {
  db.write((d) => ({
    ...d,
    users: user ? [user, ...d.users.filter((u) => u.id !== user.id)] : d.users,
    sessionUserId: user?.id ?? null,
  }));
}

const log = (...a: unknown[]) => console.info('[auth]', ...a);

/**
 * Read the person's row in public.profiles, matched on profiles.id = auth user id.
 * - Row missing (e.g. account made before the sign-up trigger existed): ask the server to
 *   create it with ensure_my_profile() (0007). Existing rows are never overwritten.
 * - Still unreadable: keep the person signed in with their Google/email name as a student,
 *   and say why in the console, instead of silently showing "Log in / Sign up".
 */
async function loadProfile(userId: string, email: string, au: AuthUser | null = null): Promise<User> {
  const sb = supabase();
  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  log('profile query (profiles.id =', userId + '):', data ? `found "${(data as ProfileRow).full_name}" role=${(data as ProfileRow).role}` : 'no row', error ? `error ${error.code}: ${error.message}` : '');
  if (data) return toUser(data as ProfileRow, email, au);
  if (error) console.warn('[auth] profiles read failed:', error.message,
    error.code === '42501' ? '→ the API has no permission on the table: run supabase/migrations/0008_api_grants.sql' : '');
  else {
    log('no profiles row for', userId, '- creating it with ensure_my_profile()');
    const r = await sb.rpc('ensure_my_profile');
    if (!r.error && r.data) return toUser((Array.isArray(r.data) ? r.data[0] : r.data) as ProfileRow, email, au);
    if (r.error) console.warn('[auth] ensure_my_profile failed (run 0007_auth_fixes.sql):', r.error.message);
  }
  // Fallback: signed in, shown by name, treated as a student. The server still checks everything.
  const created = au?.created_at ?? new Date().toISOString();
  return {
    id: userId, name: displayName(null, au, email), email, role: 'student', status: 'active',
    trialEndsAt: new Date(new Date(created).getTime() + (db.read().settings.trialDays || 7) * 86_400_000).toISOString(),
    city: '—', joinedAt: created.slice(0, 10), lastActiveAt: new Date().toISOString(),
  };
}

/** Plain-English versions of the messages Supabase sends back. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'That email (or login ID) and password don’t match.';
  if (m.includes('email not confirmed')) return 'Finish signing up first: enter the 6-digit code we emailed you.';
  if (m.includes('already registered')) return 'An account with this email already exists. Log in instead.';
  if (m.includes('password should be')) return 'Choose a longer password (at least 8 characters).';
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('seconds')) return 'Please wait a minute before asking for another code.';
  if (m.includes('expired') || m.includes('invalid') && m.includes('otp') || m.includes('token has expired or is invalid')) return 'That code is wrong or has expired. Ask for a new one.';
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'No account uses that email. Create an account first.';
  return message;
}

/**
 * True while a log-in is waiting for its emailed code. The password check briefly
 * creates a Supabase session; this stops the site treating that as "logged in".
 */
let awaitingCode = false;

export const supabaseAuthService = {
  currentUser(): User | null {
    const s = db.read();
    return s.users.find((u) => u.id === s.sessionUserId) ?? null;
  },

  /** Run once when the site opens: restores the session saved in this browser. */
  async init(): Promise<void> {
    // Coming back to the site from Google or from an email link. Two kinds of return address:
    //  ?code=…                     PKCE (Google, or the default Supabase email link). Needs the secret
    //                               "code verifier" saved in THIS browser when sign-in started.
    //  ?token_hash=…&type=…        an email link built from {{ .TokenHash }}. Works in ANY browser or app.
    // (Implicit-flow #access_token links never happen: the client is set to PKCE, so we don't mix flows.)
    const params = new URLSearchParams(window.location.search);
    // Supabase can put an error in ?query or in #hash (e.g. #error=access_denied&error_code=otp_expired).
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const code = params.get('code');
    const tokenHash = params.get('token_hash');
    const linkType = (params.get('type') ?? 'email') as 'email' | 'signup' | 'recovery' | 'magiclink' | 'invite' | 'email_change';
    const fromRedirect = Boolean(code || tokenHash);
    const startedGoogle = (() => { try { return localStorage.getItem('mm-google-started') === '1'; } catch { return false; } })();
    const errCode = params.get('error_code') ?? hashParams.get('error_code');
    const oauthError = params.get('error_description') ?? hashParams.get('error_description');
    const notice = (text: string) => { try { sessionStorage.setItem('mm-auth-notice', text); } catch { /* storage blocked */ } };
    const sb = supabase();
    const got = await sb.auth.getSession();
    if (got.error) console.warn('[auth] getSession error:', got.error.message);
    let session = got.data.session;

    if (tokenHash) {
      // Email link with a token hash: verify it directly. No code verifier needed.
      const v = await sb.auth.verifyOtp({ token_hash: tokenHash, type: linkType });
      log('email link (token_hash, type', linkType + '):', v.error ? `error: ${v.error.message}` : 'verified');
      if (v.data?.session) session = v.data.session;
      else notice(/expired|invalid/i.test(v.error?.message ?? '')
        ? 'That email link has expired or was already used. Log in with your email and password, or use Forgot password.'
        : `The email link didn’t work (${v.error?.message ?? 'unknown error'}). Please log in.`);
    } else if (!session && code) {
      // ?code=… but no session yet: finish the PKCE exchange ourselves to learn why.
      const ex = await sb.auth.exchangeCodeForSession(code);
      if (ex.data?.session) session = ex.data.session;
      else {
        const msg = ex.error?.message ?? 'unknown error';
        console.warn('[auth] could not finish sign-in from ?code:', msg);
        const otherBrowser = /verifier/i.test(msg);
        if (startedGoogle) {
          notice(otherBrowser
            ? `Google sign-in finished on a different web address than it started on. Open the site at ${config.siteUrlHint || 'its main address'} and press Continue with Google again.`
            : `Sign-in didn’t finish (${msg}). Please press Continue with Google again.`);
        } else {
          // Email confirmation link opened in another browser or app (e.g. the Gmail app).
          // Supabase has ALREADY confirmed the email before sending the person here; only the session is missing.
          notice(otherBrowser
            ? 'Your email is confirmed. The link opened in a different browser or app from the one you signed up in, so it couldn’t log you in here. Log in with your email and password.'
            : 'That email link has expired or was already used. Log in with your email and password, or use Forgot password.');
        }
      }
    }
    try { localStorage.removeItem('mm-google-started'); } catch { /* storage blocked */ }

    // Continue with Google: a session here means Supabase accepted an EXISTING account (the
    // before-user-created hook refuses new Google accounts, which arrive as oauthError below).
    // It is adopted like any other session: profile load, suspended check, then the dashboard.
    if (fromRedirect && !session && !window.location.hash.includes('login')) window.history.replaceState(null, '', window.location.pathname + '#/login');
    if (fromRedirect) {
      // Remove ?code / ?token_hash from the address so a refresh doesn't try to use them again.
      window.history.replaceState(null, '', window.location.pathname + (session ? window.location.hash : '#/login'));
    }
    log('session on load:', session ? `${session.user.email} (${session.user.id})` : 'none');
    if (session) {
      try {
        const user = await loadProfile(session.user.id, session.user.email ?? '', session.user);
        if (user.status === 'suspended') { await sb.auth.signOut(); adopt(null); }
        else {
          adopt(user);
          log('signed in as', user.name, `(${user.role})`);
          if (fromRedirect) {
            window.location.hash = tokenHash && linkType === 'recovery' ? '#/password'
              : user.role === 'admin' ? '#/admin' : '#/dashboard';
          }
        }
      }
      catch (e) { console.warn('[auth] could not load the profile:', e); adopt(null); }
    } else if (db.read().sessionUserId) {
      adopt(null);                         // signed out elsewhere: forget the local copy
    }
    if (oauthError || errCode) {
      console.error('Sign-in link failed:', errCode, oauthError);
      const refusedNewGoogle = startedGoogle && /not an authorized user|sign up first/i.test(oauthError ?? '');
      if (refusedNewGoogle) notice('You are not an authorized user. Please sign up first with your email, then you can use Continue with Google to log in.');
      else notice(errCode === 'otp_expired'
        ? 'That email link has expired or was already used. If you just signed up, your email may already be confirmed: log in with your email and password.'
        : `Sign-in didn’t finish: ${oauthError ?? errCode}. Please try again.`);
      window.history.replaceState(null, '', window.location.pathname + '#/login');
    }
    sb.auth.onAuthStateChange((event, s) => {
      log('event', event, s ? `user ${s.user.id}` : 'no session', awaitingCode ? '(waiting for email code)' : '');
      if (awaitingCode) return;
      if (event === 'SIGNED_OUT') adopt(null);
      if (event === 'PASSWORD_RECOVERY') window.location.hash = '#/password';
      if (event === 'SIGNED_IN' && s && db.read().sessionUserId !== s.user.id) {
        // Defer: Supabase asks that no other Supabase call runs inside this callback.
        setTimeout(() => {
          loadProfile(s.user.id, s.user.email ?? '', s.user)
            .then((u) => { adopt(u); log('signed in (event) as', u.name); })
            .catch((e) => console.warn('[auth] SIGNED_IN but profile failed:', e));
        }, 0);
      }
    });
  },

  /**
   * Log-in: `identifier` is an email, or a privileged login ID such as GKVIP01.
   * Supabase checks that the email and password match the ones chosen at sign-up.
   * No code at log-in. Only an account that never finished sign-up gets its sign-up code again.
   */
  async login(identifier: string, password: string): Promise<AuthStep> {
    const sb = supabase();
    const email = toEmail(identifier);
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      if (error?.message.toLowerCase().includes('email not confirmed')) {
        // Signed up but never typed the 6-digit code: send a fresh sign-up code.
        const r = await sb.auth.resend({ type: 'signup', email });
        if (r.error) throw new AuthError(friendly(r.error.message));
        return { kind: 'code-sent', email, purpose: 'signup' };
      }
      throw new AuthError(friendly(error?.message ?? 'Log-in failed.'));
    }
    const user = await loadProfile(data.user.id, data.user.email ?? '', data.user);
    if (user.status === 'suspended') {
      await sb.auth.signOut();
      throw new AuthError('This account is suspended. Contact support.');
    }
    adopt(user);
    log('logged in with password as', user.name);
    return { kind: 'signed-in', user };
  },

  /** Check the 6-digit code from the email and finish logging in or signing up. */
  async verifyCode(email: string, code: string, purpose: CodePurpose): Promise<User> {
    const sb = supabase();
    const token = code.replace(/\s/g, '');
    let { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    if (error && purpose === 'signup') ({ data, error } = await sb.auth.verifyOtp({ email, token, type: 'signup' }));
    if (error || !data.user) throw new AuthError(friendly(error?.message ?? 'That code didn’t work.'));
    awaitingCode = false;
    const user = await loadProfile(data.user.id, data.user.email ?? email, data.user);
    if (user.status === 'suspended') { await sb.auth.signOut(); throw new AuthError('This account is suspended. Contact support.'); }
    adopt(user);
    return user;
  },

  /** Email a fresh sign-up code. Supabase allows one every 60 seconds per address. */
  async resendCode(email: string, _purpose: CodePurpose): Promise<void> {
    const { error } = await supabase().auth.resend({ type: 'signup', email });
    if (error) throw new AuthError(friendly(error.message));
  },

  /**
   * "Continue with Google" (log-in page only). The Google client ID and secret live ONLY in Supabase
   * (Authentication > Sign In / Providers > Google), never in this code.
   * Only people who already have an account can use it: the before-user-created hook in
   * 0009_google_signin_only.sql refuses NEW Google accounts, and init() shows that message.
   */
  async signInWithGoogle(): Promise<void> {
    // Ask Supabase first (public settings, no keys involved) so students never see a raw error page.
    try {
      const r = await fetch(`${config.supabaseUrl}/auth/v1/settings`, { headers: { apikey: config.supabasePublishableKey } });
      const st = await r.json();
      if (st?.external && st.external.google === false) {
        throw new AuthError('Google sign-in isn’t switched on yet. Please use your email for now.');
      }
    } catch (e) { if (e instanceof AuthError) throw e; /* settings check failed: try anyway */ }
    try { localStorage.setItem('mm-google-started', '1'); } catch { /* storage blocked */ }
    const { error } = await supabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw new AuthError(error.message.toLowerCase().includes('not enabled')
      ? 'Google sign-in isn’t switched on yet. An administrator needs to enable it in Supabase.'
      : friendly(error.message));
  },

  /** Sign-up: Supabase emails a 6-digit code; the account works once it is typed in (verifyCode). */
  async register(input: { name: string; email: string; password: string }): Promise<AuthStep> {
    const email = input.email.trim().toLowerCase();
    // Admin > Settings > "Allow new registrations" (the server's sign-up check enforces it too).
    if (!db.read().settings.allowRegistrations) throw new AuthError('New sign-ups are closed for now. Please try again later.');
    const { data, error } = await supabase().auth.signUp({
      email,
      password: input.password,
      // The "Confirm signup" email carries only the 6-digit code ({{ .Token }}), no link.
      options: { data: { full_name: input.name.trim() } },        // read by handle_new_user() in 0002_functions.sql
    });
    if (error) throw new AuthError(friendly(error.message));
    // With "Confirm email" on, an address that is already registered comes back with no identities.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new AuthError('An account with this email already exists. Log in instead.');
    }
    if (data.session && data.user) {                              // "Confirm email" is off
      const user = await loadProfile(data.user.id, data.user.email ?? email, data.user);
      adopt(user);
      return { kind: 'signed-in', user };
    }
    return { kind: 'code-sent', email, purpose: 'signup' };
  },

  /** Forgot password, step 1: email a 6-digit code. */
  async requestPasswordReset(email: string): Promise<void> {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new AuthError('Enter a valid email address.');
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/password`,
    });
    if (error) throw new AuthError(friendly(error.message));
  },

  /** Forgot password, step 2: the code from the email plus the new password. Logs the person in. */
  async resetPasswordWithCode(email: string, code: string, password: string): Promise<User> {
    const sb = supabase();
    awaitingCode = true;                       // keep the recovery session from redirecting the page
    try {
      const { data, error } = await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\s/g, ''), type: 'recovery' });
      if (error || !data.user) throw new AuthError(friendly(error?.message ?? 'That code didn’t work.'));
      const { error: upd } = await sb.auth.updateUser({ password });
      if (upd) throw new AuthError(friendly(upd.message));
      const user = await loadProfile(data.user.id, data.user.email ?? email, data.user);
      adopt(user);
      return user;
    } finally {
      awaitingCode = false;
    }
  },

  /** Called from the /password page if someone opens an older reset link instead of using the code. */
  async updatePassword(password: string): Promise<void> {
    const { error } = await supabase().auth.updateUser({ password });
    if (error) throw new AuthError(friendly(error.message));
  },

  /** Ends this account's log-ins on every other device and browser (this one stays signed in). */
  async signOutOthers(): Promise<void> {
    const { error } = await supabase().auth.signOut({ scope: 'others' });
    if (error) throw new AuthError(friendly(error.message));
  },

  async logout(): Promise<void> {
    await supabase().auth.signOut();
    adopt(null);
  },

  async updateProfile(userId: string, patch: Partial<Pick<User, 'name' | 'city' | 'phone' | 'targetExam'>>): Promise<User> {
    const row: Record<string, string | undefined> = {
      full_name: patch.name, city: patch.city, phone: patch.phone, target_exam: patch.targetExam,
    };
    Object.keys(row).forEach((k) => row[k] === undefined && delete row[k]);
    const { error } = await supabase().from('profiles').update(row).eq('id', userId);
    if (error) throw new AuthError(friendly(error.message));
    const email = supabaseAuthService.currentUser()?.email ?? '';
    const user = await loadProfile(userId, email);
    adopt(user);
    return user;
  },
};
