/**
 * A running test, saved in the browser after every change so a refresh, a
 * closed tab or a dropped connection continues where the student stopped.
 * The clock keeps running while they're away. In Phase 2 the server stores
 * this (attempts.status = 'in_progress') and owns the deadline.
 */
import type { Lang } from '@/types';

export interface ExamSession {
  startMs: number;
  answers: Record<string, string[]>;
  marked: string[];
  visited: string[];
  index: number;
  lang: Lang;
  /** The server's copy of this test for this student (test_sittings): the same questions after a refresh. */
  sittingId?: string;
}

const key = (userId: string, testId: string) => `mitramedha-exam:${userId}:${testId}`;

export function loadExamSession(userId: string, testId: string): ExamSession | null {
  try { return JSON.parse(localStorage.getItem(key(userId, testId)) ?? 'null') as ExamSession | null; } catch { return null; }
}
export function saveExamSession(userId: string, testId: string, s: ExamSession) {
  try { localStorage.setItem(key(userId, testId), JSON.stringify(s)); } catch { /* storage unavailable: the test still works, it just can't resume */ }
}
export function clearExamSession(userId: string, testId: string) {
  try { localStorage.removeItem(key(userId, testId)); } catch { /* ignore */ }
}
