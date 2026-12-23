/**
 * Revision tools: bookmarks, wrong-answer practice, leaderboards, streaks and
 * question reports. In Phase 2 each maps to a table or server function
 * (see docs/database.md).
 */
import type { Bookmark, LeaderboardRow, Question, QuestionReport, ReportReason } from '@/types';
import { computeResult } from '@/lib/scoring';
import { db, latency, uid } from './mock-db';
import { live } from './live/sync';

const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA');

/** Live site: the server ranks every student's best attempt (other students' attempts aren't readable). */
const boards = new Map<string, { rows: LeaderboardRow[]; total: number; me: LeaderboardRow | null; at: number }>();
function liveBoard(testId: string) {
  // Re-ask the server after a minute, or at once when this student has finished the test again.
  const st = db.read();
  const mine = st.attempts.filter((a) => a.testId === testId && a.userId === st.sessionUserId).length;
  const key = `${testId}:${mine}`;
  const cached = boards.get(key);
  if (!cached || Date.now() - cached.at > 60_000) {
    boards.set(key, cached ? { ...cached, at: Date.now() } : { rows: [], total: 0, me: null, at: Date.now() });
    void live.leaderboard(testId).then((list) => {
      const rows: LeaderboardRow[] = list.map((r) => ({
        rank: Number(r.rank), userId: r.user_id, name: r.full_name, city: r.city ?? '', score: Number(r.score),
        percentage: Number(r.max_score) ? Math.round((Number(r.score) / Number(r.max_score)) * 100) : 0, timeTakenSec: r.time_taken_sec ?? 0, you: r.is_me,
      }));
      boards.set(key, { rows: rows.filter((r) => r.rank <= 10), total: rows.length, me: rows.find((r) => r.you) ?? null, at: Date.now() });
      live.refresh();
    });
  }
  const b = boards.get(key)!;
  return { rows: b.rows, total: b.total, me: b.me };
}

export const studyService = {
  /* ---------- Bookmarks ---------- */
  isBookmarked(userId: string | undefined, questionId: string) {
    return !!userId && db.read().bookmarks.some((b) => b.userId === userId && b.questionId === questionId);
  },
  toggleBookmark(userId: string, questionId: string): boolean {
    const on = this.isBookmarked(userId, questionId);
    db.write((d) => ({
      ...d,
      bookmarks: on
        ? d.bookmarks.filter((b) => !(b.userId === userId && b.questionId === questionId))
        : [{ userId, questionId, createdAt: new Date().toISOString() } satisfies Bookmark, ...d.bookmarks],
    }));
    return !on;
  },
  async bookmarked(userId: string): Promise<Question[]> {
    await latency(150, 300);
    const s = db.read();
    return s.bookmarks.filter((b) => b.userId === userId).flatMap((b) => s.questions.find((q) => q.id === b.questionId) ?? []);
  },

  /** Questions whose most recent answer was wrong. Getting one right in a later attempt removes it. */
  async wrongAnswers(userId: string): Promise<Question[]> {
    await latency(150, 300);
    const s = db.read();
    const latest = new Map<string, { wrong: boolean; q: Question }>();
    s.attempts.filter((a) => a.userId === userId).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)).forEach((a) => {
      const test = s.tests.find((t) => t.id === a.testId);
      if (!test) return;
      computeResult(a, test, s.questions).perQuestion.forEach((p) => {
        if (p.outcome !== 'unattempted') latest.set(p.question.id, { wrong: p.outcome === 'incorrect', q: p.question });
      });
    });
    return [...latest.values()].filter((x) => x.wrong).map((x) => x.q);
  },

  /* ---------- Leaderboard ---------- */
  /** Best attempt per student, ranked by score and then by time (counted by the database). */
  leaderboard(testId: string, _viewerId?: string): { rows: LeaderboardRow[]; total: number; me: LeaderboardRow | null } {
    return liveBoard(testId);
  },

  /* ---------- Streak ---------- */
  /** Days in a row with at least one submitted test, counting today or yesterday as the latest day. */
  streak(userId: string): { days: number; doneToday: boolean; week: { day: string; done: boolean }[] } {
    const days = new Set(db.read().attempts.filter((a) => a.userId === userId).map((a) => dayKey(a.submittedAt)));
    const at = (offset: number) => dayKey(new Date(Date.now() - offset * 86_400_000).toISOString());
    const doneToday = days.has(at(0));
    let n = 0;
    for (let i = doneToday ? 0 : 1; days.has(at(i)); i++) n++;
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86_400_000);
      return { day: d.toLocaleDateString('en-IN', { weekday: 'narrow' }), done: days.has(dayKey(d.toISOString())) };
    });
    return { days: n, doneToday, week };
  },

  /* ---------- Question reports ---------- */
  async report(input: { userId: string; questionId: string; testId?: string; reason: ReportReason; note: string }): Promise<void> {
    await latency(300, 500);
    const r: QuestionReport = { ...input, note: input.note.trim(), id: uid('r'), status: 'open', createdAt: new Date().toISOString() };
    await live.save((d) => ({ ...d, reports: [r, ...d.reports] }));
  },
  async listReports(): Promise<(QuestionReport & { question?: Question; reporter: string })[]> {
    await latency();
    const s = db.read();
    return s.reports.map((r) => ({ ...r, question: s.questions.find((q) => q.id === r.questionId), reporter: s.users.find((u) => u.id === r.userId)?.name ?? 'Student' }));
  },
  openReportCount: () => db.read().reports.filter((r) => r.status === 'open').length,
  async resolveReport(id: string): Promise<void> {
    await latency(150, 300);
    await live.save((d) => ({ ...d, reports: d.reports.map((r) => (r.id === id ? { ...r, status: 'resolved' } : r)) }));
  },
};

export const reportReasons: Record<ReportReason, string> = {
  'wrong-answer': 'The marked answer is wrong',
  typo: 'Spelling or typing mistake',
  translation: 'Telugu and English don’t match',
  unclear: 'The question is unclear',
  other: 'Something else',
};
