/** English / Telugu helpers. Telugu text is entered by admins per question. */
import type { Lang, Question } from '@/types';

export const langName: Record<Lang, string> = { en: 'English', te: 'తెలుగు' };
export const langNameEn: Record<Lang, string> = { en: 'English', te: 'Telugu' };
export const otherLang = (l: Lang): Lang => (l === 'en' ? 'te' : 'en');

export const hasTelugu = (q: Question) => !!q.te?.text?.trim();

/** True when the text itself is written in Telugu script (Telugu-only category questions). */
export const isTeluguScript = (text: string | undefined) => !!text && /[\u0C00-\u0C7F]/.test(text);

/** The question as it reads in `lang`. Falls back to English where Telugu is missing. */
export function localize(q: Question, lang: Lang): Question {
  if (lang === 'en' || !q.te || !hasTelugu(q)) return q;
  const te = q.te;
  return {
    ...q,
    text: te.text,
    passage: q.passage && te.passage ? te.passage : q.passage,
    assertion: q.assertion && te.assertion ? te.assertion : q.assertion,
    reason: q.reason && te.reason ? te.reason : q.reason,
    options: q.options.map((o, i) => ({ ...o, text: te.options[i]?.trim() || o.text })),
  };
}

const KEY = 'mitramedha-test-language';
type Store = Record<string, Lang>;
const read = (): Store => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Store; } catch { return {}; } };

/** The language a student last chose for a test (defaults to English). */
export function lastLanguage(userId: string, testId: string): Lang {
  return read()[`${userId}:${testId}`] ?? 'en';
}
export function rememberLanguage(userId: string, testId: string, lang: Lang) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [`${userId}:${testId}`]: lang })); } catch { /* storage unavailable */ }
}
