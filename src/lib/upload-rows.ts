/**
 * Uploaded questions: finishing a row read from a file, checking it for its type, and turning it into
 * a question for the bank. Shared by the file readers and the Upload papers review step.
 */
import { GENERAL, type ExtractedQuestion, type Question, type QuestionType } from '@/types';
import {
  AR_DEFAULT_TEXT, AR_DEFAULT_TEXT_TE, AR_OPTIONS_TE, MATCH_DEFAULT_TEXT, MATCH_DEFAULT_TEXT_TE, TF_OPTIONS_TE, answerLetters, detectType,
  fixedOptionsFor, isLink, parseAnswer, parseType, shapeOptions, type PaperLang,
} from './question-types';
import { isTeluguScript } from './lang';

/** How a paper is read: its language, and the type for questions that don't name one. */
export interface ReadOptions { lang?: PaperLang; defaultType?: QuestionType | null }

export type RawUploadRow = Omit<ExtractedQuestion, 'errors' | 'answerSource' | 'type'> & { type?: string; answerTe?: string };
const LETTERS = 'ABCDEF';

/** Quizzes show only plain one-answer questions. */
export const QUIZ_TYPES: QuestionType[] = ['single', 'truefalse'];

/** Telugu options that match the English ones (fixed ones translated, others sized to fit). */
function teOptionsFor(type: QuestionType, options: string[], te: string[] | undefined) {
  if (type === 'truefalse') return te?.some((x) => x.trim()) ? [te[0] ?? '', te[1] ?? ''] : [...TF_OPTIONS_TE];
  if (type === 'assertion') return [...AR_OPTIONS_TE];
  // Match options are codes ("A-1, B-2 …"), the same in both languages.
  if (type === 'match' && !te?.some((x) => x.trim())) return [...options];
  return options.map((_, k) => te?.[k] ?? '');
}

/** A row as read from a file → its type, the right options for that type, and a clean answer. */
export function finishRow(raw: RawUploadRow, opts: ReadOptions = {}): Omit<ExtractedQuestion, 'errors' | 'answerSource'> {
  const lang = opts.lang ?? 'en';
  const type = parseType(raw.type) ?? opts.defaultType ?? detectType(raw);
  const options = shapeOptions(type, raw.options, lang);
  const text = raw.text.trim() || (type === 'assertion' ? (lang === 'te' ? AR_DEFAULT_TEXT_TE : AR_DEFAULT_TEXT) : type === 'match' ? (lang === 'te' ? MATCH_DEFAULT_TEXT_TE : MATCH_DEFAULT_TEXT) : '');
  // Telugu-only papers have no separate Telugu version: the question itself is Telugu.
  const te = raw.te && lang !== 'te' ? { ...raw.te, options: teOptionsFor(type, options, raw.te.options) } : undefined;
  return {
    ...raw, type, text, options, te,
    answer: parseAnswer(raw.answer, type),
    passage: type === 'passage' ? raw.passage ?? '' : undefined,
    assertion: type === 'assertion' ? raw.assertion ?? '' : undefined,
    reason: type === 'assertion' ? raw.reason ?? '' : undefined,
    matchPairs: type === 'match' ? (raw.matchPairs?.length ? raw.matchPairs : [{ left: '', right: '' }, { left: '', right: '' }]) : undefined,
    // A picture can go with any type of question (it is required for picture questions).
    image: type === 'image' ? raw.image ?? '' : raw.image?.trim() || undefined,
    imageDataUrl: raw.imageDataUrl ?? (isLink(raw.image) ? raw.image!.trim() : undefined),
  };
}

/**
 * Quiz questions (Today's quiz, the Quiz, the Kids quiz) have no options to choose from: just the
 * question and its answer. The answer is kept as the question's one option, marked correct.
 * Older files with options still work: the answer letter picks the option to keep.
 */
const TF_WORD = /^(t|true|f|false|నిజం|తప్పు|సత్యం|అసత్యం|ఒప్పు)$/i;

/**
 * Quiz questions are one of two kinds: question and answer (one option, the answer), or true or false.
 * True or false comes from the Type column, the paper's type, or (in a mixed paper) an answer of True/False.
 */
export function finishQuizRow(raw: RawUploadRow, opts: { bilingual?: boolean; lang?: PaperLang; defaultType?: QuestionType | null } = {}): Omit<ExtractedQuestion, 'errors' | 'answerSource'> {
  const written = (raw.answer ?? '').trim();
  const named = parseType(raw.type);
  const tf = named ? named === 'truefalse' : opts.defaultType ? opts.defaultType === 'truefalse' : TF_WORD.test(written) && !(raw.options ?? []).some((o) => o.trim() && !TF_WORD.test(o.trim()));
  if (tf) {
    const lang: PaperLang = opts.lang ?? 'en';
    return {
      number: raw.number, type: 'truefalse', text: raw.text.trim(), options: fixedOptionsFor('truefalse', lang)!, answer: parseAnswer(written, 'truefalse').slice(0, 1),
      explanation: raw.explanation ?? '',
      te: opts.bilingual ? { text: raw.te?.text?.trim() ?? '', options: fixedOptionsFor('truefalse', 'te')! } : undefined,
      subject: raw.subject, difficulty: raw.difficulty,
      image: raw.image?.trim() || undefined,
      imageDataUrl: raw.imageDataUrl ?? (isLink(raw.image) ? raw.image!.trim() : undefined),
    };
  }
  const options = (raw.options ?? []).map((o) => o.trim());
  let en = written;
  let te = raw.answerTe?.trim() ?? '';
  if (options.some(Boolean)) {
    const type = parseType(raw.type) ?? 'single';
    const letter = answerLetters(parseAnswer(written, type === 'truefalse' ? 'truefalse' : 'single'))[0];
    const k = letter ? LETTERS.indexOf(letter) : -1;
    if (k >= 0 && options[k]) { en = options[k]; te ||= raw.te?.options[k]?.trim() ?? ''; }
  }
  // "New Delhi / న్యూఢిల్లీ" in one cell: English, then Telugu.
  if (!te && opts.bilingual) {
    const parts = en.split(/\s+\/\s+/);
    if (parts.length === 2 && isTeluguScript(parts[1]) && !isTeluguScript(parts[0])) { en = parts[0]; te = parts[1]; }
  }
  return {
    number: raw.number, type: 'single', text: raw.text.trim(), options: [en], answer: en ? 'A' : '', explanation: raw.explanation ?? '',
    te: opts.bilingual ? { text: raw.te?.text?.trim() ?? '', options: [te] } : undefined,
    subject: raw.subject, difficulty: raw.difficulty,
    image: raw.image?.trim() || undefined,
    imageDataUrl: raw.imageDataUrl ?? (isLink(raw.image) ? raw.image!.trim() : undefined),
  };
}

/** A quiz row switched between question-and-answer and true-or-false in the review. */
export function retypeQuizRow(r: ExtractedQuestion, tf: boolean, lang: PaperLang = 'en'): Partial<ExtractedQuestion> {
  if (tf) {
    const was = (isQuizRow(r) ? r.options[0] : r.options[LETTERS.indexOf(answerLetters(r.answer)[0] ?? '')] ?? '').trim();
    return { type: 'truefalse', options: fixedOptionsFor('truefalse', lang)!, answer: parseAnswer(was, 'truefalse').slice(0, 1),
      te: r.te ? { ...r.te, options: fixedOptionsFor('truefalse', 'te')! } : r.te };
  }
  const k = LETTERS.indexOf(answerLetters(r.answer)[0] ?? '');
  const text = k >= 0 ? r.options[k] ?? '' : '';
  return { type: 'single', options: [text], answer: text ? 'A' : '', te: r.te ? { ...r.te, options: [k >= 0 ? r.te.options[k] ?? '' : ''] } : r.te };
}

/** A quiz row with its answer typed in the review. */
export const setQuizAnswer = (answer: string) => ({ options: [answer], answer: answer.trim() ? 'A' : '' });

/** True when a row is an answer-only quiz question. */
export const isQuizRow = (r: Pick<ExtractedQuestion, 'options'>) => r.options.length === 1;

/** The same row after an admin changes its type in the review: options and answer reshaped to fit. */
export function retypeRow(r: ExtractedQuestion, type: QuestionType, lang: PaperLang = 'en'): Omit<ExtractedQuestion, 'errors'> {
  const wasFixed = !!fixedOptionsFor(r.type);
  const options = fixedOptionsFor(type, lang) ?? (wasFixed ? ['', '', '', ''] : shapeOptions(type, r.options, lang));
  const keep = answerLetters(r.answer).filter((l) => LETTERS.indexOf(l) < options.length);
  const answer = (type === 'multiple' ? keep : keep.slice(0, 1)).join(',');
  const finished = finishRow({ ...r, type, options, answer, text: r.text }, { lang });
  // Keep the options chosen above (four empty boxes after True/False or Assertion), not the
  // trimmed set finishRow makes for files.
  const te = finished.te ? { ...finished.te, options: fixedOptionsFor(type) ? finished.te.options : options.map((_, k) => (wasFixed ? '' : r.te?.options[k] ?? '')) } : undefined;
  return { ...finished, options, te, answerSource: answer ? r.answerSource : 'missing' };
}

/** Everything that stops a row being saved, in plain words. `quiz` = uploading into a quiz. */
export function validateRow(row: Omit<ExtractedQuestion, 'errors'>, hasSheet = false, quiz = false, teluguOnly = false): string[] {
  const errors: string[] = [];
  const t = row.type;
  if (quiz && isQuizRow(row)) {
    if (row.text.trim().length < 3) errors.push('Question text is missing or too short.');
    if (!row.options[0]?.trim()) errors.push(hasSheet ? 'No answer in the paper or the answer sheet. Type the answer.' : 'No answer found. Type the answer shown after the question.');
    if (row.te && row.te.text.trim() && !row.te.options[0]?.trim()) errors.push('Add the answer in Telugu too, or clear the Telugu question.');
    if (row.image?.trim() && !row.imageDataUrl) errors.push(`Attach the picture “${row.image.trim()}”, or clear it.`);
    if (teluguOnly && row.text.trim() && !isTeluguScript(row.text)) errors.push('Telugu only: write this question in Telugu.');
    if (teluguOnly && row.options[0]?.trim() && !isTeluguScript(row.options[0]) && !/^[\d\s.,:/%-]+$/.test(row.options[0])) errors.push('Telugu only: write the answer in Telugu.');
    return errors;
  }
  if (quiz && !QUIZ_TYPES.includes(t)) errors.push('Quizzes use single-answer and true-or-false questions only. Change the type, or upload this question to a test instead.');
  if (row.text.trim().length < 8) errors.push('Question text is missing or too short.');
  else if (teluguOnly && !isTeluguScript(row.text)) errors.push('This is a Telugu-only paper: write the question in Telugu.');
  if (t === 'passage' && (row.passage ?? '').trim().length < 40) errors.push('Add the passage students will read (at least 40 characters).');
  if (t === 'assertion' && (!(row.assertion ?? '').trim() || !(row.reason ?? '').trim())) errors.push('Fill in both the Assertion (A) and the Reason (R).');
  if (t === 'match' && (row.matchPairs ?? []).filter((p) => p.left.trim() && p.right.trim()).length < 2) errors.push('Add at least two rows to List I and List II.');
  if (t !== 'image' && row.image?.trim() && !row.imageDataUrl) errors.push(`Attach the picture “${row.image.trim()}”, or clear it.`);
  if (t === 'image' && !row.imageDataUrl) errors.push(row.image?.trim() ? `Attach the picture “${row.image.trim()}”.` : 'Attach the picture for this question.');
  if (!fixedOptionsFor(t)) {
    if (row.options.filter((o) => o.trim()).length < 2) errors.push('At least two options are required.');
    if (row.options.some((o) => !o.trim())) errors.push('One or more options are empty.');
  }
  const letters = answerLetters(row.answer);
  if (!letters.length) errors.push(hasSheet ? 'No answer in the paper or the answer sheet. Choose one.' : 'No answer found. Choose one, or attach an answer sheet.');
  else if (letters.some((l) => LETTERS.indexOf(l) < 0 || LETTERS.indexOf(l) >= row.options.length || !row.options[LETTERS.indexOf(l)]?.trim())) errors.push(`Answer “${row.answer}” does not match an option.`);
  else if (t !== 'multiple' && letters.length > 1) errors.push(`This type has one correct answer, but “${row.answer}” gives ${letters.length}. Pick one, or change the type to Multiple correct.`);
  return errors;
}

/** A checked row → a question for the bank (draft tags; students see General until published). */
export function rowToQuestion(r: ExtractedQuestion, categoryId: string): Omit<Question, 'id' | 'createdAt' | 'published'> {
  const teText = r.te?.text.trim();
  const te = teText ? {
    text: teText, options: r.options.map((_, k) => r.te!.options[k]?.trim() ?? ''),
    ...(r.type === 'passage' && r.te!.passage?.trim() ? { passage: r.te!.passage.trim() } : {}),
    ...(r.type === 'assertion' && r.te!.assertion?.trim() ? { assertion: r.te!.assertion.trim(), reason: r.te!.reason?.trim() ?? '' } : {}),
  } : undefined;
  return {
    type: r.type, categoryId, subject: r.subject || GENERAL, difficulty: r.difficulty ?? 'general', text: r.text.trim(),
    options: r.options.map((t, k) => ({ id: 'abcdef'[k], text: t.trim() })),
    correct: answerLetters(r.answer).map((l) => 'abcdef'[LETTERS.indexOf(l)]),
    explanation: r.explanation.trim(), te,
    ...(r.type === 'passage' ? { passage: r.passage?.trim() } : {}),
    ...(r.type === 'assertion' ? { assertion: r.assertion?.trim(), reason: r.reason?.trim() } : {}),
    ...(r.type === 'match' ? { matchPairs: (r.matchPairs ?? []).filter((p) => p.left.trim() || p.right.trim()).map((p) => ({ left: p.left.trim(), right: p.right.trim() })) } : {}),
    ...(r.imageDataUrl ? { imageDataUrl: r.imageDataUrl, imageAlt: (isLink(r.image) ? '' : r.image?.trim()) || 'Question picture' } : {}),
  };
}
