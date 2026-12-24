import { GENERAL, type ExtractedQuestion, type Question } from '@/types';
import { LETTERS, answerLetters } from './question-types';

/**
 * Duplicate questions: the same question text, the same options and the same answer (case, spacing and
 * option order ignored), with the same passage, statements or match lists. Telugu versions are not compared.
 */
type Extra = Pick<Question, 'passage' | 'assertion' | 'reason' | 'matchPairs'>;
const norm = (s: string | undefined) => (s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const key = (text: string, options: string[], answers: string[], x: Extra) =>
  [norm(text), options.map(norm).filter(Boolean).sort().join('\u0002'), answers.map(norm).sort().join('\u0002'),
    norm(x.passage), norm(x.assertion), norm(x.reason), (x.matchPairs ?? []).map((m) => `${norm(m.left)}\u0003${norm(m.right)}`).join('\u0002')].join('\u0001');

export const questionKey = (q: Pick<Question, 'text' | 'options' | 'correct'> & Extra) =>
  key(q.text, q.options.map((o) => o.text), q.options.filter((o) => q.correct.includes(o.id)).map((o) => o.text), q);

export const rowKey = (r: Pick<ExtractedQuestion, 'text' | 'options' | 'answer'> & Extra) =>
  key(r.text, r.options, answerLetters(r.answer).map((l) => r.options[LETTERS.indexOf(l)] ?? ''), r);

/** Where a saved question is filed: "History", or "History › Ancient India". */
export const savedWhere = (q: Pick<Question, 'categoryId' | 'subject'>, categoryName: (id: string) => string | undefined) => {
  const category = categoryName(q.categoryId) ?? 'another category';
  return { category, where: q.subject && q.subject !== GENERAL ? `${category} › ${q.subject}` : category };
};

const PICTURE = 'The same words are already in the question bank, with a picture: ';
const isDupMessage = (m: string) => m.startsWith(PICTURE) || m.startsWith('Same question, options and answer as question ');

/**
 * Compares uploaded rows with the question bank and with earlier rows in the same paper.
 * A question that is already saved isn't a mistake: the row remembers it (`saved`), so the paper uses that one
 * question instead of storing a second copy. Repeats inside the paper are errors. So are saved questions with a
 * picture, because the pictures can't be compared.
 */
export function markDuplicates(rows: ExtractedQuestion[], bank: Question[], categoryName: (id: string) => string | undefined, categoryId?: string): ExtractedQuestion[] {
  const existing = new Map<string, Question>();
  for (const q of bank) {
    const k = questionKey(q);
    // When the bank already holds it twice, use the one in the paper's own category.
    if (!existing.has(k) || (q.categoryId === categoryId && existing.get(k)!.categoryId !== categoryId)) existing.set(k, q);
  }
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const errors = r.errors.filter((m) => !isDupMessage(m));
    let saved: ExtractedQuestion['saved'];
    if (r.text.trim()) {
      const k = rowKey(r);
      const old = existing.get(k);
      if (seen.has(k)) errors.push(`Same question, options and answer as question ${seen.get(k)} in this paper.`);
      else if (old) {
        const at = savedWhere(old, categoryName);
        if (old.imageDataUrl || r.image?.trim() || r.imageDataUrl) errors.push(`${PICTURE}${at.where}.`);
        else saved = { id: old.id, ...at };
      }
      if (!seen.has(k)) seen.set(k, r.number);
    }
    return { ...r, errors, saved };
  });
}
