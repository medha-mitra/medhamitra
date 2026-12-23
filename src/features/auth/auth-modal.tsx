import { lookup } from '@/services';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { navigate } from '@/app/router';
import { Modal, Tabs, useToast } from '@/components/ui';
import type { User } from '@/types';
import { LoginForm, RegisterForm } from './auth-forms';

interface OpenOptions { returnTo?: string; reason?: string; mode?: 'login' | 'register' }
const Ctx = createContext<(o?: OpenOptions) => void>(() => {});
export const useAuthModal = () => useContext(Ctx);

export function homeFor(user: User) {
  return user.role === 'admin' ? '/admin' : '/dashboard';
}

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<OpenOptions | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const toast = useToast();
  const open = useCallback((o: OpenOptions = {}) => { setMode(o.mode ?? 'login'); setOpts(o); }, []);

  const done = (u: User) => {
    const target = opts?.returnTo ?? homeFor(u);
    setOpts(null);
    toast({ tone: 'success', title: `Signed in as ${u.name}` });
    navigate(u.role === 'admin' && target.startsWith('/tests') ? '/admin' : target);
  };

  return (
    <Ctx.Provider value={open}>
      {children}
      <Modal open={!!opts} onClose={() => setOpts(null)} size="lg"
        title={mode === 'login' ? 'Log in to start this test' : 'Create your free account'}
        description={opts?.reason ?? `New accounts get every test free for ${lookup.settings().trialDays} days, and your progress is saved to your dashboard.`}>
        <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
          <div>
            <Tabs value={mode} onChange={setMode} className="mb-5 w-full" items={[{ value: 'login', label: 'Log in' }, { value: 'register', label: 'Sign up' }]} />
            {mode === 'login'
              ? <LoginForm onSuccess={done} onSwitch={() => setMode('register')} />
              : <RegisterForm onSuccess={done} onSwitch={() => setMode('login')} />}
          </div>
          <div className="space-y-4 md:border-l md:border-line md:pl-6">
          </div>
        </div>
      </Modal>
    </Ctx.Provider>
  );
}
