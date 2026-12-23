import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowLeft, LuMail } from 'react-icons/lu';
import { cn } from '@/lib/utils';
import { Link, navigate, takeReturnTo } from '@/app/router';
import { authService, AuthError, lookup } from '@/services';
import { useSession } from '@/hooks';
import type { User } from '@/types';
import { Button, Field, Input, useToast } from '@/components/ui';
import { Logo } from '@/components/brand';
import { CodeStep, LoginForm, RegisterForm } from './auth-forms';
import { homeFor } from './auth-modal';

function AuthShell({ title, description, children, aside = true }: { title: string; description: ReactNode; children: ReactNode; aside?: boolean }) {
  return (
    <div className="art-page grid min-h-screen lg:grid-cols-[1fr_minmax(460px,0.95fr)]">
      <div className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="relative flex items-center justify-between">
          <Logo />
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-3 hover:bg-surface hover:text-ink"><LuArrowLeft className="h-4 w-4" />Back to site</Link>
        </div>
        <div className="relative mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-lift sm:p-8">
            <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] sm:text-[32px]">{title}</h1>
            <p className="mt-2 text-[15px] text-ink-3">{description}</p>
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </div>
      {aside && (
        <div className="bg-hero relative hidden flex-col justify-between p-12 text-white lg:flex xl:p-16">
          <div>
            <h2 className="max-w-md font-display text-[38px] font-semibold leading-[1.1] xl:text-[44px]">{dayWord(lookup.settings().trialDays)} days. Every test. Your language.</h2>
            <ul className="mt-8 space-y-3.5 text-[16px] text-white/80">
              {[`Every test open for your first ${lookup.settings().trialDays} days`, 'Free tests stay unlimited after that', 'English or Telugu, 10 minutes per test, no negative marking'].map((t) => (
                <li key={t} className="flex items-start gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-marker" />{t}</li>
              ))}
            </ul>
          </div>
          {/* A filled answer sheet, the most familiar object in Indian exam halls */}
          <div className="mx-auto w-full max-w-[380px] -rotate-[1.5deg] light-scope rounded-md bg-[#fbfbf8] p-5 text-ink shadow-pop" aria-hidden>
            <div className="flex items-baseline justify-between border-b border-ink/15 pb-2">
              <span className="font-display text-[15px] font-semibold">Answer sheet</span>
              <span className="text-[11px] text-ink-3">Medha Mitra, Set 14</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2">
              {[1, 3, 0, 2, 1, 1, 3, 2, 0, 1].map((ans, q) => (
                <div key={q} className="flex items-center gap-2">
                  <span className="w-5 text-right text-[11px] font-semibold tabular text-ink-3">{q + 1}</span>
                  {['A', 'B', 'C', 'D'].map((l, k) => (
                    <span key={l} className={cn('flex h-[18px] w-[18px] items-center justify-center rounded-full border text-[8.5px] font-semibold',
                      k === ans ? 'border-ink bg-ink text-paper' : 'border-ink/35 text-ink/50')}>{l}</span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <p className="text-[13px] text-white/50">Practice for SSC, Banking, Railways, UPSC, State PSC and Defence exams.</p>
        </div>
      )}
    </div>
  );
}

function useAfterLogin() {
  const toast = useToast();
  return (u: User) => {
    toast({ tone: 'success', title: `Signed in as ${u.name}` });
    navigate(takeReturnTo() ?? homeFor(u), { replace: true });
  };
}

function useRedirectIfSignedIn() {
  const { user } = useSession();
  useEffect(() => { if (user) navigate(homeFor(user), { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

export function LoginPage() {
  useRedirectIfSignedIn();
  const after = useAfterLogin();
  // A message left by an email link or Google that didn't work (set in supabase-auth-service init()).
  const [notice] = useState(() => { try { const n = sessionStorage.getItem('mm-auth-notice'); sessionStorage.removeItem('mm-auth-notice'); return n; } catch { return null; } });
  return (
    <AuthShell title="Welcome back" description="Log in to continue your practice.">
      {notice && <p role="alert" className="mb-5 rounded-lg border border-marker/40 bg-marker-50 px-3 py-2.5 text-sm text-marker-ink">{notice}</p>}
      <LoginForm onSuccess={after} onSwitch={() => navigate('/register')} />
    </AuthShell>
  );
}

export function RegisterPage() {
  useRedirectIfSignedIn();
  const after = useAfterLogin();
  return (
    <AuthShell title="Create your account" description={`Free to join. Every test is open for your first ${lookup.settings().trialDays} days.`}>
      <RegisterForm onSuccess={after} onSwitch={() => navigate('/login')} />
    </AuthShell>
  );
}

/** Forgot password: 1) email → 2) code from the email + new password → logged in. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(0);
  const after = useAfterLogin();
  const toast = useToast();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      await authService.requestPasswordReset(email);
      setStep('code'); setError(null); setWait(60);
      if (!e) toast({ tone: 'success', title: 'New code sent', description: `Check ${email}` });
    }
    catch (err) { setError(err instanceof AuthError ? err.message : 'Something went wrong. Try again.'); }
    finally { setLoading(false); }
  };
  const reset = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6,10}$/.test(code.trim())) { setError('Enter the 6-digit code from the email.'); return; }
    if (password.length < 8) { setError('Choose a longer password (at least 8 characters).'); return; }
    if (password !== confirm) { setError('The two passwords don’t match.'); return; }
    setLoading(true);
    try {
      const u = await authService.resetPasswordWithCode(email, code, password);
      toast({ tone: 'success', title: 'Password changed' });
      after(u);
    }
    catch (err) { setError(err instanceof AuthError ? err.message : 'That didn’t work. Ask for a new code.'); }
    finally { setLoading(false); }
  };

  if (step === 'code') {
    return (
      <AuthShell title="Enter your code" description={<>If an account exists for <span className="font-medium text-ink">{email}</span>, we’ve emailed it a 6-digit code.</>}>
        <form onSubmit={reset} noValidate className="space-y-4">
          {error && <p role="alert" className="rounded-lg border border-wrong/25 bg-wrong-50 px-3 py-2.5 text-sm text-wrong">{error}</p>}
          <Field label="Verification code">
            {(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="6-digit code" autoFocus
              className="text-center text-[20px] font-semibold tracking-[0.4em] tabular placeholder:text-[15px] placeholder:font-normal placeholder:tracking-normal" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />}
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
          <Field label="Type it again">
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
          </Field>
          <Button type="submit" block size="lg" variant="brand" loading={loading}>Save password and log in</Button>
          <div className="flex items-center justify-between text-[13px]">
            <button type="button" onClick={() => { setStep('email'); setCode(''); setError(null); }} className="inline-flex items-center gap-1 font-semibold text-ink-3 hover:text-ink"><LuArrowLeft className="h-3.5 w-3.5" />Different email</button>
            <button type="button" onClick={() => send()} disabled={wait > 0} className="font-bold text-pen hover:underline disabled:cursor-default disabled:font-medium disabled:text-ink-4 disabled:no-underline">
              {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
            </button>
          </div>
        </form>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Reset your password" description="Enter the email you signed up with. We’ll send you a 6-digit code to choose a new password.">
      <form onSubmit={send} noValidate className="space-y-4">
        <Field label="Email" error={error}>
          {(p) => <Input {...p} type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} leading={<LuMail className="h-4 w-4" />} />}
        </Field>
        <Button type="submit" block size="lg" variant="brand" loading={loading}>Send code</Button>
        <p className="text-center text-sm text-ink-3">Remembered it? <Link to="/login" className="font-medium text-pen hover:underline">Log in</Link></p>
      </form>
    </AuthShell>
  );
}

/** Opened from the password-reset email (Supabase redirects to /password). */
export function NewPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError('Choose a longer password (at least 8 characters).'); return; }
    if (password !== confirm) { setError('The two passwords don’t match.'); return; }
    setLoading(true);
    try {
      await authService.updatePassword(password);
      toast({ tone: 'success', title: 'Password changed' });
      navigate('/login');
    } catch (err) { setError(err instanceof AuthError ? err.message : 'Something went wrong. Open the link in the email again.'); }
    finally { setLoading(false); }
  };
  return (
    <AuthShell title="Choose a new password" description="Use at least 8 characters. You’ll log in with it from now on.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="New password" error={error}>
          {(p) => <Input {...p} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Field label="Type it again">
          {(p) => <Input {...p} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
        </Field>
        <Button type="submit" block size="lg" variant="brand" loading={loading}>Save new password</Button>
      </form>
    </AuthShell>
  );
}

/** "Seven", "Fourteen"… for the headline; numbers beyond the list stay as digits. */
function dayWord(n: number) {
  const w = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];
  return w[n] ?? (n === 30 ? 'Thirty' : String(n));
}
