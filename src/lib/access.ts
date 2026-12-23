/**
 * Access rules, in one place. The backend must enforce the same rules.
 *
 * - Guests ("free users") can only take the home-page quiz.
 * - Free tests: unlimited attempts for every signed-in student.
 * - Registered students: every test is open, unlimited, for the trial (7 days from sign-up).
 * - Paid tests after the trial: buy once, then unlimited attempts.
 * - Privileged logins and admins: everything, always.
 */
import type { Purchase, Test, User, UserType } from '@/types';
import { ownsTest } from './scoring';

const DAY = 86_400_000;

export function trialActive(user: User, now = Date.now()) {
  return new Date(user.trialEndsAt).getTime() > now;
}

/** Whole days left in the trial, 0 once it has ended. */
export function trialDaysLeft(user: User, now = Date.now()) {
  return Math.max(0, Math.ceil((new Date(user.trialEndsAt).getTime() - now) / DAY));
}

export function userTypeOf(user: User, purchases: Purchase[]): UserType {
  if (user.privileged) return 'privileged';
  if (purchases.some((p) => p.userId === user.id && p.kind === 'test')) return 'paid';
  return 'registered';
}

/**
 * Premium quiz questions follow the same rule as paid tests: open during the trial, to paid students,
 * lifetime logins and admins. The server enforces it (has_premium_access).
 */
export const hasPremiumAccess = (user: User | null, purchases: Purchase[]) =>
  !!user && (user.role === 'admin' || userTypeOf(user, purchases) !== 'registered' || trialActive(user));

export const userTypeLabel: Record<UserType, string> = {
  registered: 'Registered',
  paid: 'Paid',
  privileged: 'Privileged',
};

export type AttemptAccess =
  | { ok: true; via: 'admin' | 'privileged' | 'free-test' | 'purchased' | 'trial' }
  | { ok: false; reason: 'login' | 'needs-purchase' };

export function attemptAccess(user: User | null, test: Test, purchases: Purchase[], now = Date.now()): AttemptAccess {
  if (!user) return { ok: false, reason: 'login' };
  if (user.role === 'admin') return { ok: true, via: 'admin' };
  if (user.privileged) return { ok: true, via: 'privileged' };
  if (test.price === 0) return { ok: true, via: 'free-test' };
  if (ownsTest(user.id, test.id, purchases)) return { ok: true, via: 'purchased' };
  if (trialActive(user, now)) return { ok: true, via: 'trial' };
  return { ok: false, reason: 'needs-purchase' };
}

/** Short line explaining why a student can take a test. */
export const accessNote: Record<Extract<AttemptAccess, { ok: true }>['via'], string> = {
  admin: 'Admin preview',
  privileged: 'Lifetime access',
  'free-test': 'Free test · unlimited attempts',
  purchased: 'You own this test · unlimited attempts',
  trial: 'Open during your free trial',
};
