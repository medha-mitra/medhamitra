/**
 * Today's quiz: five questions picked by date, open to everyone without signing in.
 * Four are multiple choice from the bank (different categories) and one is a
 * typed short answer. Phase 2: serve the day's quiz from the backend so every
 * visitor gets the same set, and store signed-in users' scores.
 */
import { shortAnswerQuestions } from '@/data/daily-typed-questions';
import { db } from './mock-db';
import type { Question } from '@/types';
import { live } from './live/sync';

export type QuizItem =
  | { id: string; kind: 'choice'; categoryId: string; text: string; options: { id: string; text: string }[]; correct: string; explanation: string; image?: string; imageAlt?: string }
  | { id: string; kind: 'text'; categoryId: string; text: string; accepted: string[]; display: string; explanation: string; image?: string; imageAlt?: string };

export interface QuizOutcome { item: QuizItem; answer: string; correct: boolean; correctText: string }

const STORE = 'mitramedha-todays-quiz';

function readStore(): { date: string; answers: Record<string, string>; itemIds?: string[] } | null {
  try { return JSON.parse(localStorage.getItem(STORE) ?? 'null'); } catch { return null; }
}
const hashString = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const normalise = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9\u0C00-\u0C7F ]+/g, ' ').replace(/\b(the|a|an|dr|shri)\b/g, ' ').replace(/\s+/g, ' ').trim();

function distance(a: string, b: string) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}

/** Typed answers: case, punctuation and small typos (one letter in longer words) are forgiven. */
export function matchesTyped(answer: string, accepted: string[]) {
  const a = normalise(answer);
  if (!a) return false;
  return accepted.some((x) => {
    const n = normalise(x);
    return a === n || a.replace(/ /g, '') === n.replace(/ /g, '') || (n.length >= 5 && distance(a, n) <= 1);
  });
}

export const quizService = {
  today: dayKey,

  /** The same five questions for everyone on a given date. */
  getTodaysQuiz(date = new Date()): { date: string; items: QuizItem[] } {
    const key = dayKey(date);
    const st = db.read();
    const me = st.sessionUserId;
    // Question-and-answer quiz questions (one option, the answer) are typed in; older ones with options are picked.
    const pic = (q: Question) => (q.imageDataUrl ? { image: q.imageDataUrl, imageAlt: q.imageAlt } : {});
    const toItem = (q: Question): QuizItem => (q.options.length === 1
      ? { id: q.id, kind: 'text', categoryId: q.categoryId, text: q.text, accepted: [q.options[0].text, ...(q.te?.options[0] ? [q.te.options[0]] : [])], display: q.options[0].text, explanation: q.explanation, ...pic(q) }
      : { id: q.id, kind: 'choice', categoryId: q.categoryId, text: q.text, options: q.options, correct: q.correct[0], explanation: q.explanation, ...pic(q) });
    const sa = (rand: () => number) => shortAnswerQuestions[Math.floor(rand() * shortAnswerQuestions.length)];
    const typedItem = (x: (typeof shortAnswerQuestions)[number]): QuizItem => ({ id: x.id, kind: 'text', categoryId: x.categoryId, text: x.text, accepted: x.accepted, display: x.display, explanation: x.explanation });

    // Already answered today: show exactly those questions again, with the result.
    const saved = readStore();
    if (saved?.date === key && saved.itemIds?.length) {
      const items = saved.itemIds.map((id) => {
        const q = st.questions.find((x) => x.id === id);
        if (q) return toItem(q);
        const t = shortAnswerQuestions.find((x) => x.id === id);
        return t ? typedItem(t) : null;
      }).filter((x): x is QuizItem => !!x);
      if (items.length === saved.itemIds.length) return { date: key, items };
    }

    // The pool admins fill (upload → Today's quiz). A signed-in student never gets a question twice.
    const answered = new Set(st.quizAnswers.filter((a) => a.userId === me && a.pool === 'today').map((a) => a.questionId));
    const pool = st.questions.filter((q) => q.quizPools?.includes('today') && (q.type === 'single' || q.type === 'truefalse' || q.type === 'image')
      && !q.passage && q.correct.length === 1 && !answered.has(q.id));
    // Random, but the same all day: visitors share one set; each signed-in student gets their own.
    const rand = seeded(Number(key.replace(/-/g, '')) + (me ? hashString(me) : 0));
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
    // Prefer four different categories, then fill up from the rest.
    const picked: Question[] = [];
    for (const q of shuffled) { if (picked.length === 4) break; if (!picked.some((p) => p.categoryId === q.categoryId)) picked.push(q); }
    for (const q of shuffled) { if (picked.length === 4) break; if (!picked.includes(q)) picked.push(q); }
    const choice = picked.map(toItem);
    const typed = typedItem(sa(rand));
    return { date: key, items: [choice[0], choice[1], typed, choice[2], choice[3]].filter(Boolean) };
  },

  grade(items: QuizItem[], answers: Record<string, string>): QuizOutcome[] {
    return items.map((item) => {
      const answer = answers[item.id] ?? '';
      if (item.kind === 'choice') {
        return { item, answer, correct: answer === item.correct, correctText: item.options.find((o) => o.id === item.correct)?.text ?? '' };
      }
      return { item, answer, correct: matchesTyped(answer, item.accepted), correctText: item.display };
    });
  },

  /** This browser's answers for today, so a returning visitor sees their result. */
  saved(date: string): Record<string, string> | null {
    const v = readStore();
    return v?.date === date ? v.answers : null;
  },
  /** Keeps today's answers in this browser and, for a signed-in student, records which questions they answered. */
  save(date: string, answers: Record<string, string>, items: QuizItem[] = []) {
    try { localStorage.setItem(STORE, JSON.stringify({ date, answers, itemIds: items.map((i) => i.id) })); } catch { /* storage unavailable: result still shows */ }
    const me = db.read().sessionUserId;
    if (!me) return;
    const bank = new Set(db.read().questions.map((q) => q.id));
    const rows = quizService.grade(items, answers).filter((o) => bank.has(o.item.id) && o.answer)
      .map((o) => ({ userId: me, questionId: o.item.id, pool: 'today' as const, correct: o.correct, at: new Date().toISOString() }));
    if (!rows.length) return;
    db.write((d) => ({ ...d, quizAnswers: [...d.quizAnswers.filter((a) => !rows.some((r) => r.questionId === a.questionId && a.userId === me && a.pool === 'today')), ...rows] }));
    void live.quizAnswered(me, rows);
  },
  clear() {
    try { localStorage.removeItem(STORE); } catch { /* ignore */ }
  },
};
