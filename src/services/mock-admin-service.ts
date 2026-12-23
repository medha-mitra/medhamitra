/** Admin-only reads and writes: overview, users, analytics, settings, reading uploaded papers. */
import type { ExtractedQuestion, PlatformSettings, QuestionType, User, UserType } from '@/types';
import { finishQuizRow, finishRow, validateRow, type RawUploadRow } from '@/lib/upload-rows';
import { parseAnswer, parsePairs } from '@/lib/question-types';
import { trialActive, userTypeOf } from '@/lib/access';
import { parseCsv } from '@/lib/csv';
import { computeResult } from '@/lib/scoring';
import { parseTextPaper } from '@/lib/file-readers';
import { db, latency } from './mock-db';
import { live } from './live/sync';

export interface UserRow extends User { attempts: number; purchases: number; spent: number; type: UserType; inTrial: boolean }

/** Kept for the review step: checks a row for its type (see lib/upload-rows). */
export function validateExtracted(row: Omit<ExtractedQuestion, 'errors'>, hasSheet = false, quiz = false, teluguOnly = false): string[] {
  return validateRow(row, hasSheet, quiz, teluguOnly);
}

export interface UploadedFile { name: string; size: number; text?: string }

type JsonQuestion = {
  number?: number; type?: string; question?: string; text?: string; passage?: string; assertion?: string; reason?: string;
  list_1?: string[] | string; list_2?: string[] | string; match?: { left: string; right: string }[]; image?: string;
  options?: string[]; answer?: string | string[] | boolean; answer_te?: string; explanation?: string;
  question_te?: string; options_te?: string[]; passage_te?: string; assertion_te?: string; reason_te?: string;
};
const asList = (v: string[] | string | undefined) => (Array.isArray(v) ? v.join(' | ') : v);
const jsonAnswer = (a: JsonQuestion['answer']) => (Array.isArray(a) ? a.join(',') : typeof a === 'boolean' ? (a ? 'True' : 'False') : a ?? '');

/** First non-empty value among a row's columns (templates and hand-made sheets name them differently). */
const col = (r: Record<string, string>, ...names: string[]) => names.map((n) => r[n]).find((v) => v?.trim()) ?? '';

function parsePaper(f: UploadedFile): RawUploadRow[] | null {
  if (!f.text) return null;
  if (/\.json$/i.test(f.name)) {
    const data = JSON.parse(f.text) as JsonQuestion[] | { questions?: JsonQuestion[] };
    const list = Array.isArray(data) ? data : data?.questions;
    if (!Array.isArray(list)) throw new Error('The JSON file must contain an array of questions.');
    return list.map((q, i) => {
      const te = q.question_te || q.options_te || q.passage_te || q.assertion_te
        ? { text: q.question_te ?? '', options: (q.options_te ?? []).slice(0, 6), passage: q.passage_te, assertion: q.assertion_te, reason: q.reason_te }
        : undefined;
      return {
        number: q.number ?? i + 1, type: q.type, text: q.question ?? q.text ?? '', options: (q.options ?? []).slice(0, 6),
        answer: jsonAnswer(q.answer), answerTe: q.answer_te, explanation: q.explanation ?? '',
        passage: q.passage, assertion: q.assertion, reason: q.reason, image: q.image,
        matchPairs: q.match?.length ? q.match : (q.list_1 || q.list_2 ? parsePairs(asList(q.list_1), asList(q.list_2)) : undefined),
        ...(te ? { te } : {}),
      };
    });
  }
  // Word, PDF and text papers: numbered questions with lettered options (and type tags, see the templates).
  if (/\.(pdf|docx|txt)$/i.test(f.name)) return parseTextPaper(f.text);
  // Excel papers arrive as CSV text with the template's columns.
  if (/\.(csv|xlsx)$/i.test(f.name)) {
    const { rows, headers } = parseCsv(f.text);
    const keys = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'option_f'];
    // Bilingual papers put Telugu beside English: question_te, option_a_te, …
    const bilingual = headers.includes('question_te');
    return rows.map((r, i) => {
      const options = keys.map((k) => r[k] ?? '');
      const left = col(r, 'list_1', 'list_i', 'list1', 'match_left', 'left');
      const right = col(r, 'list_2', 'list_ii', 'list2', 'match_right', 'right');
      return {
        number: Number(r.number) || i + 1, type: col(r, 'type', 'question_type'), text: col(r, 'question', 'text'), options,
        answer: col(r, 'answer', 'correct', 'correct_answer'), answerTe: col(r, 'answer_te') || undefined, explanation: r.explanation ?? '',
        passage: col(r, 'passage', 'paragraph') || undefined, assertion: col(r, 'assertion') || undefined, reason: col(r, 'reason') || undefined,
        image: col(r, 'image', 'image_file', 'picture') || undefined,
        matchPairs: left || right ? parsePairs(left, right) : undefined,
        ...(bilingual ? { te: { text: r.question_te ?? '', options: keys.map((k) => r[`${k}_te`] ?? ''), passage: r.passage_te, assertion: r.assertion_te, reason: r.reason_te } } : {}),
      };
    });
  }
  return null;
}



/** Every figure on the admin overview, counted from the database data. */
/** The analytics charts, counted from the data. */
export function liveAnalytics() { return liveOverview().analytics; }

function liveOverview() {
  const s = db.read();
  const students = s.users.filter((u) => u.role === 'student');
  const paidTest = new Set(s.tests.filter((t) => t.price > 0).map((t) => t.id));
  const ok = s.transactions.filter((t) => t.status === 'success');
  const now = new Date();
  const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
  const last12 = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1));
  const label = (d: Date) => d.toLocaleString('en-IN', { month: 'short' });
  const userGrowth = last12.map((m) => {
    const end = new Date(m.getFullYear(), m.getMonth() + 1, 1).toISOString().slice(0, 10);
    return { month: label(m), value: students.filter((u) => u.joinedAt < end).length };
  });
  const revenue = last12.map((m) => ({ month: label(m), value: ok.filter((t) => monthKey(new Date(t.createdAt)) === monthKey(m)).reduce((n, t) => n + t.amount, 0) }));
  const attemptsDaily = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(now.getTime() - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    const that = s.attempts.filter((a) => a.submittedAt.slice(0, 10) === day);
    return { day, free: that.filter((a) => !paidTest.has(a.testId)).length, paid: that.filter((a) => paidTest.has(a.testId)).length };
  });
  const monthAgo = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const analytics = { userGrowth, revenue, attemptsDaily, activeUsers: students.filter((u) => u.lastActiveAt >= monthAgo).length };
  const name = (id: string) => s.users.find((u) => u.id === id)?.name ?? 'A student';
  const title = (id: string) => s.tests.find((t) => t.id === id)?.title ?? 'a test';
  const activity = [
    ...students.map((u) => ({ id: `su${u.id}`, kind: 'signup' as const, text: `${u.name} registered`, at: `${u.joinedAt}T00:00:00.000Z` })),
    ...s.attempts.map((a) => ({ id: `at${a.id}`, kind: 'attempt' as const, text: `${name(a.userId)} finished ${title(a.testId)}`, at: a.submittedAt })),
    ...ok.map((t) => ({ id: `pu${t.id}`, kind: 'purchase' as const, text: `${name(t.userId)} bought ${title(t.testId)} for ₹${t.amount}`, at: t.createdAt })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const totalAttempts = s.attempts.length;
  const paidAttempts = s.attempts.filter((a) => paidTest.has(a.testId)).length;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  return {
    totalUsers: students.length,
    newUsersThisMonth: students.filter((u) => u.joinedAt >= monthStart).length,
    activeUsers: analytics.activeUsers,
    totalTests: s.tests.length,
    publishedTests: s.tests.filter((t) => t.status === 'published').length,
    totalAttempts,
    freeAttempts: totalAttempts - paidAttempts,
    paidAttempts,
    revenue: ok.reduce((n, t) => n + t.amount, 0),
    revenueThisMonth: revenue.at(-1)!.value,
    byCategory: s.categories
      .map((c) => ({ id: c.id, name: c.name, attempts: s.attempts.filter((a) => s.tests.find((t) => t.id === a.testId)?.categoryId === c.id).length }))
      .sort((a, b) => b.attempts - a.attempts),
    analytics,
    activity,
  };
}

export const adminService = {
  async overview() {
    await live.ready();
    return liveOverview();
  },

  async listUsers(): Promise<UserRow[]> {
    await latency();
    const s = db.read();
    return s.users.map((u) => {
      const purchases = s.purchases.filter((p) => p.userId === u.id);
      return {
        ...u,
        attempts: s.attempts.filter((a) => a.userId === u.id).length,
        type: userTypeOf(u, s.purchases),
        inTrial: trialActive(u),
        purchases: purchases.length,
        spent: s.transactions.filter((t) => t.userId === u.id && t.status === 'success').reduce((n, t) => n + t.amount, 0),
      };
    });
  },

  async getUserDetail(userId: string) {
    await latency();
    const s = db.read();
    const user = s.users.find((u) => u.id === userId);
    if (!user) return null;
    const attempts = s.attempts.filter((a) => a.userId === userId).map((a) => {
      const test = s.tests.find((t) => t.id === a.testId)!;
      return computeResult(a, test, s.questions);
    });
    const transactions = s.transactions.filter((t) => t.userId === userId);
    return { user, attempts, transactions };
  },

  async updateUser(userId: string, patch: Partial<Pick<User, 'status' | 'trialEndsAt'>>) {
    await latency(300, 500);
    await live.save((d) => ({ ...d, users: d.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)) }));
  },

  async getSettings(): Promise<PlatformSettings> {
    await latency();
    return db.read().settings;
  },

  async updateSettings(patch: Partial<PlatformSettings>): Promise<PlatformSettings> {
    await latency(400, 700);
    await live.save((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    return db.read().settings;
  },

  /** Signed-in student counts by type; trial = registered students still inside their trial. */
  typeCounts(): Record<UserType, number> & { trial: number } {
    const s = db.read();
    const students = s.users.filter((u) => u.role === 'student');
    const types = students.map((u) => userTypeOf(u, s.purchases));
    return {
      registered: types.filter((t) => t === 'registered').length,
      paid: types.filter((t) => t === 'paid').length,
      privileged: types.filter((t) => t === 'privileged').length,
      trial: students.filter((u, i) => types[i] === 'registered' && trialActive(u)).length,
    };
  },

  /**
   * Reads a question paper (answers come from the paper itself). CSV and JSON files are
   * parsed for real (use the templates). Excel, PDF and Word extraction is
   * SIMULATED and returns sample questions. Phase 2: send the files to a
   * parsing / OCR service that returns the same ExtractedQuestion shape.
   */
  /**
   * lang: 'en' English only, 'bilingual' English + Telugu, 'te' Telugu only (no separate Telugu version).
   * defaultType: the type chosen on the upload page, for questions whose file doesn't name one.
   */
  async extractPaper(paper: UploadedFile, opts: { bilingual?: boolean; quiz?: boolean; lang?: 'en' | 'bilingual' | 'te'; defaultType?: QuestionType | null } = {}): Promise<{ rows: ExtractedQuestion[]; simulated: boolean }> {
    const teluguOnly = opts.lang === 'te';
    const bilingual = opts.lang ? opts.lang === 'bilingual' : !!opts.bilingual;
    await latency(300, 400);
    const parsed = parsePaper(paper);
    // The live site never invents questions: a file that can't be read is an error, not sample data.
    if (!parsed) throw new Error('This file couldn’t be read. Check that it follows the template, or upload the CSV or Excel version.');
    // Quizzes: each question has just its answer (one option, shown when time is up).
    if (opts.quiz) {
      const rows = parsed.map((raw) => {
        const r = finishQuizRow(raw, { bilingual, lang: teluguOnly ? 'te' : 'en', defaultType: opts.defaultType });
        const answerSource: ExtractedQuestion['answerSource'] = !r.answer ? 'missing' : 'paper';
        const row = { ...r, answerSource };
        return { ...row, errors: validateRow(row, false, true, opts.lang === 'te') };
      });
      if (!rows.length) throw new Error('No questions were found in the file. Check it against the template.');
      return { rows, simulated: false };
    }
    const rows = parsed.map((raw) => {
      const r = finishRow(raw, { lang: teluguOnly ? 'te' : 'en', defaultType: opts.defaultType });
      const answer = r.answer;
      const answerSource: ExtractedQuestion['answerSource'] = r.answer ? 'paper' : 'missing';
      // Bilingual uploads always carry a Telugu slot, filled or not, so admins can complete it in the review.
      const te = bilingual ? { ...r.te, text: r.te?.text ?? '', options: r.options.map((_, k) => r.te?.options[k] ?? '') } : r.te;
      const row = { ...r, te, answer, answerSource };
      return { ...row, errors: validateRow(row, false, opts.quiz, teluguOnly) };
    });
    if (!rows.length) throw new Error('No questions were found in the file. Check it against the template.');
    return { rows, simulated: false };
  },
};
