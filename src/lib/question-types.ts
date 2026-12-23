/**
 * The seven question types, and how uploaded papers describe them.
 * Used by the file readers, the Upload papers review step and the templates, so all three agree.
 */
import type { MatchPair, QuestionType } from '@/types';

export const QUESTION_TYPES: QuestionType[] = ['single', 'multiple', 'truefalse', 'image', 'passage', 'assertion', 'match'];

/** The word to write in a template's "type" column, per type. */
export const TYPE_CODES: Record<QuestionType, string> = {
  single: 'single', multiple: 'multiple', truefalse: 'truefalse', image: 'image',
  passage: 'passage', assertion: 'assertion', match: 'match',
};

/** Ways people write the type in a file (lower case, spaces and punctuation removed). */
const ALIASES: Record<string, QuestionType> = {
  single: 'single', qa: 'single', questionandanswer: 'single', questionanswer: 'single', singleanswer: 'single', singlecorrect: 'single', mcq: 'single', objective: 'single',
  multiple: 'multiple', multiplecorrect: 'multiple', multipleanswer: 'multiple', multipleanswers: 'multiple', msq: 'multiple', multi: 'multiple',
  truefalse: 'truefalse', trueorfalse: 'truefalse', tf: 'truefalse', truefalsequestion: 'truefalse',
  image: 'image', imagebased: 'image', picture: 'image', picturebased: 'image',
  passage: 'passage', passagebased: 'passage', comprehension: 'passage', paragraph: 'passage',
  assertion: 'assertion', assertionreason: 'assertion', assertionandreason: 'assertion', ar: 'assertion',
  match: 'match', matchthefollowing: 'match', matching: 'match', matchfollowing: 'match',
};

/** Telugu names for the types (spaces and punctuation removed), for Telugu papers. */
const TE_ALIASES: Record<string, QuestionType> = {
  ప్రశ్నసమాధానం: 'single', ప్రశ్నమరియుసమాధానం: 'single', ఒకేసమాధానం: 'single', ఏకసమాధానం: 'single', ఒకసమాధానం: 'single',
  బహుళసమాధానాలు: 'multiple', అనేకసమాధానాలు: 'multiple', బహుళసమాధానం: 'multiple',
  ఒప్పులేదాతప్పు: 'truefalse', ఒప్పుతప్పు: 'truefalse', నిజంలేదాతప్పు: 'truefalse', నిజంతప్పు: 'truefalse', సత్యంఅసత్యం: 'truefalse',
  చిత్రం: 'image', చిత్రఆధారిత: 'image', చిత్రఆధారితం: 'image',
  పాఠ్యాంశం: 'passage', పాఠ్యాంశఆధారిత: 'passage', పేరా: 'passage', గద్యం: 'passage',
  నిశ్చితంమరియుకారణం: 'assertion', నిశ్చితంకారణం: 'assertion', ప్రతిపాదనకారణం: 'assertion',
  జతపరచండి: 'match', జతపరచడం: 'match', జతపరుచుట: 'match',
};

/** Telugu names of the types, as written in Telugu templates. */
export const TYPE_TITLES_TE: Record<QuestionType, string> = {
  single: 'ఒకే సమాధానం', multiple: 'బహుళ సమాధానాలు', truefalse: 'ఒప్పు లేదా తప్పు', image: 'చిత్ర ఆధారిత',
  passage: 'పాఠ్యాంశ ఆధారిత', assertion: 'నిశ్చితం మరియు కారణం', match: 'జతపరచండి',
};

/** "True or false", "Assertion-Reason", "MCQ", "ఒప్పు లేదా తప్పు" … → the type, or null if it isn't a type. */
export function parseType(raw: string | undefined | null): QuestionType | null {
  if (!raw) return null;
  return ALIASES[raw.toLowerCase().replace(/[^a-z]/g, '')] ?? TE_ALIASES[raw.replace(/[\s\-_/.,()|]/g, '')] ?? null;
}

/** The fixed options of True / False and Assertion & reason questions. */
export const TF_OPTIONS = ['True', 'False'];
export const TF_OPTIONS_TE = ['నిజం', 'తప్పు'];
export const AR_OPTIONS = [
  'Both A and R are true, and R is the correct explanation of A',
  'Both A and R are true, but R is not the correct explanation of A',
  'A is true, but R is false',
  'A is false, but R is true',
];
export const AR_OPTIONS_TE = [
  'A మరియు R రెండూ నిజం, R అనేది A కు సరైన వివరణ',
  'A మరియు R రెండూ నిజం, కానీ R అనేది A కు సరైన వివరణ కాదు',
  'A నిజం, కానీ R తప్పు',
  'A తప్పు, కానీ R నిజం',
];
export const AR_DEFAULT_TEXT = 'Read the Assertion (A) and the Reason (R), and choose the correct answer.';
export const MATCH_DEFAULT_TEXT = 'Match List I with List II and choose the correct answer.';
export const AR_DEFAULT_TEXT_TE = 'నిశ్చితం (A) మరియు కారణం (R) చదివి సరైన సమాధానం ఎంచుకోండి.';
export const MATCH_DEFAULT_TEXT_TE = 'జాబితా I ను జాబితా II తో జతపరచి సరైన సమాధానం ఎంచుకోండి.';

/** The language a question is written in: English (with an optional Telugu version) or Telugu only. */
export type PaperLang = 'en' | 'te';

/** Types whose options are fixed (admins can't type them). Telugu-only questions get them in Telugu. */
export const fixedOptionsFor = (t: QuestionType, lang: PaperLang = 'en'): string[] | null =>
  t === 'truefalse' ? (lang === 'te' ? TF_OPTIONS_TE : TF_OPTIONS) : t === 'assertion' ? (lang === 'te' ? AR_OPTIONS_TE : AR_OPTIONS) : null;

export const LETTERS = 'ABCDEF';

/**
 * Normalises an answer as written in a file: "B", "(b)", "Option B", "A, C", "A & C", "AC",
 * and for true/false also "True", "F", "నిజం". Returns letters joined by commas ("A,C"), or ''.
 */
export function parseAnswer(raw: string | undefined | null, type: QuestionType = 'single'): string {
  const s = (raw ?? '').trim();
  if (!s) return '';
  if (type === 'truefalse') {
    if (/^(t|true|yes|correct|నిజం|సత్యం|ఒప్పు)$/i.test(s)) return 'A';
    if (/^(f|false|no|incorrect|wrong|తప్పు|అసత్యం)$/i.test(s)) return 'B';
  }
  const cleaned = s.toUpperCase().replace(/\bOPTIONS?\b|\bAND\b|\bANS(WER)?\b|[():.]/g, ' ');
  const letters = cleaned.split(/[\s,&/+;]+/).flatMap((part) => (/^[A-F]+$/.test(part) ? part.split('') : []));
  const unique = [...new Set(letters)].sort((a, b) => LETTERS.indexOf(a) - LETTERS.indexOf(b));
  return unique.join(',');
}

/** "A,C" → ['A','C'] */
export const answerLetters = (answer: string): string[] => (answer ? answer.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean) : []);

/** "A. Panipat | B. Plassey" + "1. 1526 | 2. 1757" → pairs. Also accepts new lines between items. */
export function parsePairs(left: string | undefined, right: string | undefined): MatchPair[] {
  const split = (s: string | undefined) => (s ?? '').split(/\s*(?:\||\n|;)\s*/).map((x) => x.trim()).filter(Boolean);
  const l = split(left);
  const r = split(right);
  return Array.from({ length: Math.max(l.length, r.length) }, (_, i) => ({ left: l[i] ?? '', right: r[i] ?? '' }));
}
export const joinPairs = (pairs: MatchPair[] | undefined, side: 'left' | 'right') => (pairs ?? []).map((p) => p[side]).join(' | ');

/** A web address (image links in a paper can be used as they are). */
export const isLink = (s: string | undefined) => !!s && /^(https?:\/\/|data:image\/)/i.test(s.trim());

/**
 * Works out the type when a file doesn't say: True/False options, an assertion and reason, match
 * lists, a passage, an image, or more than one answer letter. Otherwise Single answer.
 */
export function detectType(row: { options: string[]; answer: string; passage?: string; assertion?: string; reason?: string; matchPairs?: MatchPair[]; image?: string }): QuestionType {
  const filled = row.options.map((o) => o.trim().toLowerCase()).filter(Boolean);
  if (filled.length === 2 && ((filled[0] === 'true' && filled[1] === 'false') || (/^(నిజం|ఒప్పు|సత్యం)$/.test(filled[0]) && /^(తప్పు|అసత్యం)$/.test(filled[1])))) return 'truefalse';
  if (!filled.length && /^(t|f|true|false|నిజం|ఒప్పు|సత్యం|తప్పు|అసత్యం)$/i.test(row.answer.trim())) return 'truefalse';
  if (row.assertion?.trim() && row.reason?.trim()) return 'assertion';
  if (row.matchPairs?.some((p) => p.left.trim() || p.right.trim())) return 'match';
  if (row.passage?.trim()) return 'passage';
  if (row.image?.trim()) return 'image';
  if (answerLetters(parseAnswer(row.answer)).length > 1) return 'multiple';
  return 'single';
}

/** Options for a type: fixed ones filled in; otherwise trailing empty options dropped (at least two kept). */
export function shapeOptions(type: QuestionType, options: string[], lang: PaperLang = 'en'): string[] {
  const fixed = fixedOptionsFor(type, lang);
  if (fixed) return [...fixed];
  const out = [...options];
  while (out.length > 2 && !out[out.length - 1]?.trim()) out.pop();
  while (out.length < 2) out.push('');
  return out.slice(0, 6);
}
