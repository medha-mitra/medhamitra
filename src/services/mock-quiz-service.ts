/**
 * Today's quiz, open to everyone without signing in. Questions an admin put into it today come first, then
 * the set is filled to four from the rest of the pool (different categories, picked by date) plus one typed
 * short answer in the English quiz. Every question is in the chosen language and category, never mixed.
 */
import { shortAnswerQuestions } from '@/data/daily-typed-questions';
import { inLanguage, localize } from '@/lib/lang';
import { db } from './mock-db';
import type { Lang, Question } from '@/types';
import { live } from './live/sync';

interface ItemBase { id: string; categoryId: string; text: string; explanation: string; image?: string; imageAlt?: string; /** The bank question, in the quiz's language. */ question?: Question }
export type QuizItem =
  | (ItemBase & { kind: 'choice'; options: { id: string; text: string }[]; correct: string[]; multi: boolean })
  | (ItemBase & { kind: 'text'; accepted: string[]; display: string });

export interface QuizOutcome { item: QuizItem; answer: string; correct: boolean; correctText: string; answerText: string }
export interface QuizFilter { lang: Lang; categoryId: string }

const STORE = 'mitramedha-todays-quiz-2';
/** Questions in a normal daily set, and the most new ones shown at once. */
const DAILY = 4;
const MAX_NEW = 20;

type Done = { answers: Record<string, string>; items: QuizItem[] };
type Store = { date: string; done: Record<string, Done> };
const readStore = (): Store | null => { try { return JSON.parse(localStorage.getItem(STORE) ?? 'null'); } catch { return null; } };
const slot = (f: QuizFilter) => `${f.lang}:${f.categoryId}`;
/** Several chosen options are kept as "id|id". */
export const splitAnswer = (a: string | undefined) => (a ? a.split('|').filter(Boolean) : []);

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

function toItem(original: Question, lang: Lang): QuizItem {
  const q = localize(original, lang);
  const base = { id: q.id, categoryId: q.categoryId, text: q.text, explanation: q.explanation, image: q.imageDataUrl, imageAlt: q.imageAlt, question: q };
  // Question-and-answer questions (one option, the answer) are typed in; the others are picked.
  return q.options.length === 1
    ? { ...base, kind: 'text', accepted: [original.options[0].text, original.te?.options[0] ?? ''].filter(Boolean), display: q.options[0].text }
    : { ...base, kind: 'choice', options: q.options, correct: q.correct, multi: q.type === 'multiple' };
}
const isNewToday = (q: Question) => !!q.todaySince && dayKey(new Date(q.todaySince)) === dayKey();

/** Questions in Today's quiz for this language and category that this visitor hasn't answered. */
function openPool(f: QuizFilter): Question[] {
  const st = db.read();
  const me = st.sessionUserId;
  const answered = new Set(st.quizAnswers.filter((a) => a.userId === me && a.pool === 'today').map((a) => a.questionId));
  return st.questions.filter((q) => q.quizPools?.includes('today') && q.correct.length > 0 && inLanguage(q, f.lang)
    && (f.categoryId === 'all' || q.categoryId === f.categoryId) && !answered.has(q.id));
}
const newestFirst = (a: Question, b: Question) => (b.todaySince ?? '').localeCompare(a.todaySince ?? '') || a.id.localeCompare(b.id);

export const quizService = {
  today: dayKey,

  /** The day's questions for a language and category, or the ones already answered today with their answers. */
  getTodaysQuiz(f: QuizFilter, date = new Date()): { date: string; items: QuizItem[]; answers: Record<string, string> | null } {
    const key = dayKey(date);
    const st = db.read();
    const me = st.sessionUserId;
    // Already answered today: show exactly those questions again, with the result.
    const saved = quizService.done(f);
    if (saved) return { date: key, ...saved };

    const pool = openPool(f);
    const fresh = pool.filter(isNewToday).sort(newestFirst).slice(0, MAX_NEW);
    const typedDay = f.lang === 'en' && f.categoryId === 'all';
    // Random, but the same all day: visitors share one set; each signed-in student gets their own.
    const rand = seeded(Number(key.replace(/-/g, '')) + (me ? hashString(me) : 0));
    const shuffled = pool.filter((q) => !fresh.includes(q)).sort((a, b) => a.id.localeCompare(b.id));
    for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
    // Prefer different categories, then fill up from the rest.
    const picked: Question[] = [...fresh];
    for (const q of shuffled) { if (picked.length >= DAILY) break; if (!picked.some((p) => p.categoryId === q.categoryId)) picked.push(q); }
    for (const q of shuffled) { if (picked.length >= DAILY) break; if (!picked.includes(q)) picked.push(q); }
    const items = picked.map((q) => toItem(q, f.lang));
    if (typedDay) {
      const t = shortAnswerQuestions[Math.floor(rand() * shortAnswerQuestions.length)];
      items.splice(Math.min(2, items.length), 0, { id: t.id, kind: 'text', categoryId: t.categoryId, text: t.text, accepted: t.accepted, display: t.display, explanation: t.explanation });
    }
    return { date: key, items, answers: null };
  },

  /** Questions put into today's quiz since this visitor finished it. */
  added(f: QuizFilter): QuizItem[] {
    const had = new Set(quizService.done(f)?.items.map((i) => i.id));
    return openPool(f).filter((q) => isNewToday(q) && !had.has(q.id)).sort(newestFirst).slice(0, MAX_NEW).map((q) => toItem(q, f.lang));
  },

  /** Categories with questions in today's quiz, in this language. */
  categoryCounts(lang: Lang): Map<string, number> {
    const m = new Map<string, number>();
    for (const q of openPool({ lang, categoryId: 'all' })) m.set(q.categoryId, (m.get(q.categoryId) ?? 0) + 1);
    return m;
  },
  /** How many questions each language offers today; 0 switches the language button off. */
  languageCounts(categoryId = 'all'): Record<Lang, number> {
    const n = (lang: Lang) => openPool({ lang, categoryId }).length + (quizService.done({ lang, categoryId })?.items.length ?? 0);
    return { en: n('en') + (categoryId === 'all' ? 1 : 0), te: n('te') };
  },

  grade(items: QuizItem[], answers: Record<string, string>): QuizOutcome[] {
    return items.map((item) => {
      const answer = answers[item.id] ?? '';
      if (item.kind === 'choice') {
        const sel = splitAnswer(answer);
        const names = (ids: string[]) => item.options.filter((o) => ids.includes(o.id)).map((o) => o.text).join(', ');
        return { item, answer, correct: sel.length === item.correct.length && sel.every((x) => item.correct.includes(x)), correctText: names(item.correct), answerText: names(sel) };
      }
      return { item, answer, correct: matchesTyped(answer, item.accepted), correctText: item.display, answerText: answer };
    });
  },

  /** This browser's finished quiz for today, so a returning visitor sees their result. */
  done(f: QuizFilter): Done | null {
    const v = readStore();
    return v?.date === dayKey() ? v.done[slot(f)] ?? null : null;
  },
  /** Keeps today's answers in this browser and, for a signed-in student, records which questions they answered. */
  save(f: QuizFilter, answers: Record<string, string>, items: QuizItem[]) {
    const old = readStore();
    const before = quizService.done(f);
    const ids = new Set(items.map((i) => i.id));
    const mine: Done = { answers: { ...before?.answers, ...answers }, items: [...(before?.items ?? []).filter((i) => !ids.has(i.id)), ...items] };
    const next: Store = { date: dayKey(), done: { ...(old?.date === dayKey() ? old.done : {}), [slot(f)]: mine } };
    const write = (v: Store) => localStorage.setItem(STORE, JSON.stringify(v));
    try { write(next); } catch {
      // Pictures can be too big for the browser's storage: keep the result without them.
      try { write({ ...next, done: { [slot(f)]: { ...mine, items: mine.items.map((i) => ({ ...i, image: undefined, question: i.question && { ...i.question, imageDataUrl: undefined } })) } } }); } catch { /* the result still shows */ }
    }
    const me = db.read().sessionUserId;
    if (!me) return;
    const bank = new Set(db.read().questions.map((q) => q.id));
    const rows = quizService.grade(items, answers).filter((o) => bank.has(o.item.id) && o.answer)
      .map((o) => ({ userId: me, questionId: o.item.id, pool: 'today' as const, correct: o.correct, at: new Date().toISOString() }));
    if (!rows.length) return;
    db.write((d) => ({ ...d, quizAnswers: [...d.quizAnswers.filter((a) => !rows.some((r) => r.questionId === a.questionId && a.userId === me && a.pool === 'today')), ...rows] }));
    void live.quizAnswered(me, rows);
  },
};
