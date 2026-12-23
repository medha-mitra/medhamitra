import type { User } from '@/types';

/** A message for the person (wrong password, code expired…), shown as it is. */
export class AuthError extends Error {}

/** What a 6-digit emailed code is for: finishing sign-up. */
export type CodePurpose = 'signup';

export type AuthStep =
  | { kind: 'signed-in'; user: User }
  /** A 6-digit code was emailed to this address. */
  | { kind: 'code-sent'; email: string; purpose: CodePurpose };
