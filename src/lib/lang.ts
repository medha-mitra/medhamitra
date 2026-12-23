/** English / Telugu helpers. Telugu text is entered by admins per question. */
import type { Lang, Question } from '@/types';

export const langName: Record<Lang, string> = { en: 'English', te: 'తెలుగు' };
export const langNameEn: Record<Lang, string> = { en: 'English', te: 'Telugu' };
export const otherLang = (l: Lang): Lang => (l === 'en' ? 'te' : 'en');

/** Every language questions can be written in (the database's content_lang type). */
export const LANGS: Lang[] = ['en', 'te'];

/** A Telugu version has been started (it may still be incomplete: see inLanguage). */
export const hasTelugu = (q: Question) => !!q.te?.text?.trim();

/**
 * True when the text itself is written in Telugu: more Telugu letters than Latin ones, so a Telugu question
 * may mention "DNA" and an English one may quote a Telugu word. (Same rule as is_telugu_text in the database.)
 */
export const isTeluguScript = (text: string | undefined) =>
  !!text && (text.match(/[\u0C00-\u0C7F]/g)?.length ?? 0) > (text.match(/[A-Za-z]/g)?.length ?? 0);

/** Text with Latin letters needs a Telugu version; "1947" doesn't. */
const needsTelugu = (s: string | undefined) => !!s && /[A-Za-z]/.test(s);

/**
 * Does this question exist, complete, in `lang`? The one rule behind every language button, filter, count
 * and quiz. The database applies the same rule when a test starts (question_in_lang).
 */
export function inLanguage(q: Pick<Question, 'text' | 'options' | 'te' | 'passage' | 'assertion' | 'reason' | 'matchPairs'>, lang: Lang): boolean {
  if (isTeluguScript(q.text)) return lang === 'te';
  if (lang === 'en') return true;
  const te = q.te;
  if (!te?.text?.trim()) return false;
  const ok = (en: string | undefined, t: string | undefined) => !needsTelugu(en) || !!t?.trim();
  return q.options.every((o, i) => ok(o.text, te.options[i])) && ok(q.passage, te.passage) && ok(q.assertion, te.assertion) && ok(q.reason, te.reason)
    && (q.matchPairs ?? []).every((m, i) => ok(m.left, te.matchPairs?.[i]?.left) && ok(m.right, te.matchPairs?.[i]?.right));
}

export const langCounts = (qs: Question[]): Record<Lang, number> => ({ en: qs.filter((q) => inLanguage(q, 'en')).length, te: qs.filter((q) => inLanguage(q, 'te')).length });

/** The question as it reads in `lang`. Show it only where inLanguage(q, lang) is true. */
export function localize(q: Question, lang: Lang): Question {
  if (lang === 'en' || !q.te || !hasTelugu(q)) return q;
  const te = q.te;
  return {
    ...q,
    text: te.text,
    // An explanation only written in English is left out rather than shown under Telugu.
    explanation: te.explanation?.trim() || (isTeluguScript(q.explanation) ? q.explanation : ''),
    passage: q.passage && te.passage ? te.passage : q.passage,
    assertion: q.assertion && te.assertion ? te.assertion : q.assertion,
    reason: q.reason && te.reason ? te.reason : q.reason,
    matchPairs: q.matchPairs?.map((m, i) => ({ left: te.matchPairs?.[i]?.left?.trim() || m.left, right: te.matchPairs?.[i]?.right?.trim() || m.right })),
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
