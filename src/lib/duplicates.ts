import type { ExtractedQuestion, Question } from '@/types';
import { LETTERS, answerLetters } from './question-types';

/**
 * Duplicate questions: the same question text, the same options and the same answer
 * (case, spacing and option order ignored). Telugu versions are not compared.
 */
const norm = (s: string | undefined) => (s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const key = (text: string, options: string[], answers: string[]) =>
  `${norm(text)}\u0001${options.map(norm).filter(Boolean).sort().join('\u0002')}\u0001${answers.map(norm).sort().join('\u0002')}`;

export const questionKey = (q: Pick<Question, 'text' | 'options' | 'correct'>) =>
  key(q.text, q.options.map((o) => o.text), q.options.filter((o) => q.correct.includes(o.id)).map((o) => o.text));

export const rowKey = (r: Pick<ExtractedQuestion, 'text' | 'options' | 'answer'>) =>
  key(r.text, r.options, answerLetters(r.answer).map((l) => r.options[LETTERS.indexOf(l)] ?? ''));

export const DUPLICATE_IN_BANK = 'Already in the question bank: the same question, options and answer.';
const isDupMessage = (m: string) => m === DUPLICATE_IN_BANK || m.startsWith('Same question, options and answer as question ');

/** Adds (or clears) duplicate errors on uploaded rows: against the question bank and earlier rows in the same paper. */
export function markDuplicates(rows: ExtractedQuestion[], bank: Pick<Question, 'text' | 'options' | 'correct'>[]): ExtractedQuestion[] {
  const existing = new Set(bank.map(questionKey));
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const errors = r.errors.filter((m) => !isDupMessage(m));
    if (r.text.trim()) {
      const k = rowKey(r);
      if (existing.has(k)) errors.push(DUPLICATE_IN_BANK);
      else if (seen.has(k)) errors.push(`Same question, options and answer as question ${seen.get(k)} in this paper.`);
      if (!seen.has(k)) seen.set(k, r.number);
    }
    return errors.length === r.errors.length && errors.every((m, i) => m === r.errors[i]) ? r : { ...r, errors };
  });
}
