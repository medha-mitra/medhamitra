import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { navigate } from '@/app/router';
import { lookup, resultService } from '@/services';
import { useSession } from '@/hooks';
import { useAuthModal } from '@/features/auth/auth-modal';

const Ctx = createContext<(testId: string) => void>(() => {});
/** One entry point for every "Start test" button: handles login and purchase. */
export const useStartTest = () => useContext(Ctx);

export function StartTestProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const openAuth = useAuthModal();

  const start = useCallback((testId: string) => {
    if (user?.role === 'admin') return navigate(`/admin/tests/${testId}/preview`);
    const check = resultService.checkStart(user?.id ?? null, testId);
    if (check.ok) return navigate(`/exam/${testId}`);
    if (check.reason === 'login') return openAuth({ returnTo: `/tests/${testId}`, reason: `Sign up or log in to attempt this test. New accounts get ${lookup.settings().trialDays} days with every test open.` });
    if (check.reason === 'needs-purchase') return navigate(`/checkout/${testId}`);
  }, [user, openAuth]);

  return <Ctx.Provider value={start}>{children}</Ctx.Provider>;
}
