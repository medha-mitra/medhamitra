/** Attempts, scoring and access rules for results. */
import type { Attempt, Lang, Result, Test } from '@/types';
import { computeResult } from '@/lib/scoring';
import { attemptAccess, type AttemptAccess } from '@/lib/access';
import { db, latency, uid } from './mock-db';
import { live } from './live/sync';

export type StartCheck = AttemptAccess | { ok: false; reason: 'not-found' };

export interface AttemptSummary { count: number; last: { attemptId: string; percentage: number; score: number; maxScore: number; at: string } | null }

export const resultService = {
  /** Can the current user start this test now? Mirrors the rule the backend must enforce. */
  checkStart(userId: string | null, testId: string): StartCheck {
    const s = db.read();
    const test = s.tests.find((t) => t.id === testId);
    if (!test) return { ok: false, reason: 'not-found' };
    const user = userId ? s.users.find((u) => u.id === userId) ?? null : null;
    return attemptAccess(user, test, s.purchases);
  },

  /** How many times a student has taken a test, and their latest result. */
  attemptSummary(userId: string | null | undefined, testId: string): AttemptSummary {
    if (!userId) return { count: 0, last: null };
    const s = db.read();
    const mine = s.attempts.filter((a) => a.userId === userId && a.testId === testId).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    const test = s.tests.find((t) => t.id === testId);
    if (!mine.length || !test) return { count: mine.length, last: null };
    const r = computeResult(mine[0], test, s.questions);
    return { count: mine.length, last: { attemptId: mine[0].id, percentage: r.percentage, score: r.score, maxScore: r.maxScore, at: mine[0].submittedAt } };
  },

  /** Start a test: the server fixes its questions for this sitting, in the chosen language only. */
  startTest: (testId: string, lang: Lang) => live.startPaper(testId, lang),
  /** The questions of a sitting already under way; null when it was submitted meanwhile. */
  resumeTest: (sittingId: string) => live.resumePaper(sittingId),

  async submitAttempt(input: Omit<Attempt, 'id' | 'submittedAt'>): Promise<Attempt> {
    // The server saves and marks the test (the answer key never reaches the browser first).
    return live.recordAttempt(input);
  },

  async getResult(attemptId: string, viewerId: string): Promise<{ result: Result; attemptNumber: number; totalAttempts: number } | null> {
    await live.ready();
    await live.loadAttemptPaper(attemptId);   // the questions as they were when the test was taken
    const s = db.read();
    const attempt = s.attempts.find((a) => a.id === attemptId);
    const viewer = s.users.find((u) => u.id === viewerId);
    if (!attempt || !viewer || (attempt.userId !== viewerId && viewer.role !== 'admin')) return null;
    const test = s.tests.find((t) => t.id === attempt.testId);
    if (!test) return null;
    const all = s.attempts.filter((a) => a.userId === attempt.userId && a.testId === attempt.testId).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    return { result: computeResult(attempt, test, s.questions), attemptNumber: all.findIndex((a) => a.id === attempt.id) + 1, totalAttempts: all.length };
  },

  async listUserResults(userId: string): Promise<{ result: Result }[]> {
    await latency();
    const s = db.read();
    return s.attempts
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .flatMap((a) => {
        const test = s.tests.find((t) => t.id === a.testId);
        return test ? [{ result: computeResult(a, test, s.questions) }] : [];
      });
  },

  /** Per-test performance for admin analytics. */
  async testPerformance(): Promise<{ test: Test; attempts: number; avg: number }[]> {
    await latency();
    const s = db.read();
    return s.tests
      .map((test) => {
        const rs = s.attempts.filter((a) => a.testId === test.id).map((a) => computeResult(a, test, s.questions).percentage);
        return { test, attempts: test.attempts, avg: rs.length ? rs.reduce((x, y) => x + y, 0) / rs.length : 0 };
      })
      .filter((x) => x.attempts > 0)
      .sort((a, b) => b.attempts - a.attempts);
  },
};
