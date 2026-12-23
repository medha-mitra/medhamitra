import { useEffect, useState, type FormEvent } from 'react';
import { LuEye, LuEyeOff, LuMail, LuLock, LuUser, LuShieldAlert, LuMailCheck, LuArrowLeft } from 'react-icons/lu';
import { AuthError, authService, type AuthStep, type CodePurpose } from '@/services';
import { Link } from '@/app/router';
import { Button, Checkbox, Field, Input, Avatar, useToast } from '@/components/ui';
import type { User } from '@/types';
import { cn } from '@/lib/utils';

const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? 'text' : 'password'} leading={<LuLock className="h-4 w-4" />} className="pr-10" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-4 hover:text-ink"
        aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
      </button>
    </div>
  );
}

/** "Continue with Google": Supabase handles Google; no Google keys in this code. */
export function GoogleButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await authService.signInWithGoogle(); }           // the page leaves for Google here
    catch (err) {
      setBusy(false);
      toast({ tone: 'info', title: 'Google sign-in', description: err instanceof AuthError ? err.message : 'Couldn’t reach Google. Try again.' });
    }
  };
  return (
    <Button variant="secondary" block size="lg" onClick={go} loading={busy}
      icon={<svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.1-4.5H2.2v2.8A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.9 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.2a11 11 0 0 0 0 9.8l3.7-2.8Z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.2 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4Z"/></svg>}>
      Continue with Google
    </Button>
  );
}

function OrRule() {
  return (
    <div className="my-5 flex items-center gap-3 text-[12.5px] text-ink-4">
      <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
    </div>
  );
}

/**
 * Type the 6-digit code that was emailed to finish sign-up.
 */
export function CodeStep({ email, purpose, onDone, onBack }: {
  email: string; purpose: CodePurpose; onDone: (u: User) => void; onBack: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(60);
  const toast = useToast();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6,10}$/.test(code.trim())) { setError('Enter the 6-digit code from the email.'); return; }
    setLoading(true);
    try { onDone(await authService.verifyCode(email, code, purpose)); }
    catch (err) { setError(err instanceof AuthError ? err.message : 'That code didn’t work. Try again.'); }
    finally { setLoading(false); }
  };
  const resend = async () => {
    setError(null);
    try {
      await authService.resendCode(email, purpose);
      setWait(60); setCode('');
      toast({ tone: 'success', title: 'New code sent', description: `Check ${email}` });
    } catch (err) { setError(err instanceof AuthError ? err.message : 'Couldn’t send a new code. Try again in a minute.'); }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-line bg-pen-50/50 p-3.5 text-[14px] text-ink-2">
        <LuMailCheck className="mt-0.5 h-5 w-5 shrink-0 text-pen" />
        <p>We sent a 6-digit code to <span className="font-semibold text-ink">{email}</span>. Enter it to finish creating your account. Check spam if it hasn’t arrived in a minute.</p>
      </div>
      <Field label="Verification code" error={error}>
        {(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="6-digit code" autoFocus
          className="text-center text-[20px] font-semibold tracking-[0.4em] tabular placeholder:text-[15px] placeholder:font-normal placeholder:tracking-normal" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />}
      </Field>
      <Button type="submit" block size="lg" variant="brand" loading={loading}>Verify and create account</Button>
      <div className="flex items-center justify-between text-[13px]">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 font-semibold text-ink-3 hover:text-ink"><LuArrowLeft className="h-3.5 w-3.5" />Use a different email</button>
        <button type="button" onClick={resend} disabled={wait > 0} className="font-bold text-pen hover:underline disabled:cursor-default disabled:font-medium disabled:text-ink-4 disabled:no-underline">
          {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        </button>
      </div>
    </form>
  );
}

export function LoginForm({ onSuccess, onSwitch }: { onSuccess: (u: User) => void; onSwitch?: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);
  const [step, setStep] = useState<Extract<AuthStep, { kind: 'code-sent' }> | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    // Privileged members sign in with a login ID (GKVIP01…) instead of an email.
    const isLoginId = /^gkvip\d{2}$/i.test(email.trim());
    if (!isLoginId && !emailOk(email)) next.email = 'Enter your email address, or a privileged login ID like GKVIP01.';
    if (password.length < 6) next.password = 'Password must be at least 6 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const r = await authService.login(email, password);
      if (r.kind === 'signed-in') onSuccess(r.user); else setStep(r);
    }
    catch (err) { setErrors({ form: err instanceof AuthError ? err.message : 'Sign-in failed. Try again.' }); }
    finally { setLoading(false); }
  };

  if (step) return <CodeStep email={step.email} purpose={step.purpose} onDone={onSuccess} onBack={() => setStep(null)} />;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {errors.form && <p role="alert" className="rounded-lg border border-wrong/25 bg-wrong-50 px-3 py-2.5 text-sm text-wrong">{errors.form}</p>}
      <Field label="Email or login ID" error={errors.email}>
        {(p) => <Input {...p} type="text" inputMode="email" autoCapitalize="none" autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} leading={<LuMail className="h-4 w-4" />} />}
      </Field>
      <div>
        <Field label="Password" error={errors.password}>
          {(p) => <PasswordInput {...p} autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <div className="mt-3 flex items-center justify-between">
          <Checkbox checked={remember} onChange={setRemember} label={<span className="text-[13px] font-medium">Keep me signed in</span>} />
          <Link to="/forgot" className="text-[13px] font-bold text-pen hover:underline">Forgot password?</Link>
        </div>
      </div>
      <Button type="submit" block size="lg" variant="brand" loading={loading}>Log in</Button>
      <OrRule />
      <GoogleButton />
      {onSwitch && (
        <p className="pt-1 text-center text-sm text-ink-3">New to Medha Mitra? <button type="button" onClick={onSwitch} className="font-medium text-pen hover:underline">Create an account</button></p>
      )}
    </form>
  );
}

export function RegisterForm({ onSuccess, onSwitch }: { onSuccess: (u: User) => void; onSwitch?: () => void }) {
  const [v, setV] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof v | 'form', string>>>({});
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const [step, setStep] = useState<Extract<AuthStep, { kind: 'code-sent' }> | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (v.name.trim().length < 2) next.name = 'Enter your full name.';
    if (!emailOk(v.email)) next.email = 'Enter a valid email address, like name@example.com.';
    if (v.password.length < 8) next.password = 'Use at least 8 characters.';
    else if (!/\d/.test(v.password)) next.password = 'Include at least one number.';
    if (v.confirm !== v.password) next.confirm = 'Passwords don’t match.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const r = await authService.register(v);
      if (r.kind === 'signed-in') onSuccess(r.user); else setStep(r);
    }
    catch (err) { setErrors({ form: err instanceof AuthError ? err.message : 'Registration failed. Try again.' }); }
    finally { setLoading(false); }
  };

  if (step) return <CodeStep email={step.email} purpose={step.purpose} onDone={onSuccess} onBack={() => setStep(null)} />;

  const strength = Math.min(4, [v.password.length >= 8, /\d/.test(v.password), /[A-Z]/.test(v.password), /[^A-Za-z0-9]/.test(v.password)].filter(Boolean).length);

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {errors.form && <p role="alert" className="rounded-lg border border-wrong/25 bg-wrong-50 px-3 py-2.5 text-sm text-wrong">{errors.form}</p>}
      <Field label="Full name" error={errors.name}>
        {(p) => <Input {...p} autoComplete="name" placeholder="Ananya Gupta" value={v.name} onChange={set('name')} leading={<LuUser className="h-4 w-4" />} />}
      </Field>
      <Field label="Email" error={errors.email}>
        {(p) => <Input {...p} type="email" autoComplete="email" placeholder="you@example.com" value={v.email} onChange={set('email')} leading={<LuMail className="h-4 w-4" />} />}
      </Field>
      <Field label="Password" error={errors.password} hint="At least 8 characters, including a number.">
        {(p) => <PasswordInput {...p} autoComplete="new-password" placeholder="Create a password" value={v.password} onChange={set('password')} />}
      </Field>
      {v.password && (
        <div className="-mt-2 flex gap-1" aria-label={`Password strength ${strength} of 4`}>
          {[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-1 flex-1 rounded-full', i < strength ? (strength > 2 ? 'bg-ok' : 'bg-marker') : 'bg-sunken')} />)}
        </div>
      )}
      <Field label="Confirm password" error={errors.confirm}>
        {(p) => <PasswordInput {...p} autoComplete="new-password" placeholder="Type it again" value={v.confirm} onChange={set('confirm')} />}
      </Field>
      <Button type="submit" block size="lg" variant="brand" loading={loading}>Create account</Button>
      <p className="text-center text-[12px] leading-relaxed text-ink-3">By creating an account you agree to Medha Mitra’s terms of use and privacy policy.</p>
      {onSwitch && (
        <p className="pt-1 text-center text-sm text-ink-3">Already have an account? <button type="button" onClick={onSwitch} className="font-medium text-pen hover:underline">Log in</button></p>
      )}
    </form>
  );
}
