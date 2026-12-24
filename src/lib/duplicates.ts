import { GENERAL, type ExtractedQuestion, type Question, type QuizPool, type Test } from '@/types';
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

/** Where a paper is going. A question may be in each kind of place once: category tests, Premium mocks, and each quiz. */
export interface PaperPlaces { category: boolean; premium: boolean; pools: QuizPool[] }
export interface SavedQuestions { questions: Question[]; tests: Pick<Test, 'title' | 'kind' | 'questionIds'>[]; quizName: (p: QuizPool) => string }

const TWICE = 'Already in ';
const isDupMessage = (m: string) => m.startsWith(TWICE) || m.startsWith('Same question, options and answer as question ');
/** The row's only problem is that it is a repeat. */
export const onlyRepeated = (r: Pick<ExtractedQuestion, 'errors'>) => r.errors.length > 0 && r.errors.every(isDupMessage);

/**
 * Stops the same question going into the same kind of place twice: a category test question can't go into another
 * category test, but it can go into a Premium mock, and the other way round. A question allowed in that is already
 * saved is remembered (`saved`), so the paper uses that one record instead of storing a second copy.
 * Repeats inside the paper are errors too.
 */
export function markDuplicates(rows: ExtractedQuestion[], bank: SavedQuestions, to: PaperPlaces): ExtractedQuestion[] {
  const existing = new Map<string, Question[]>();
  for (const q of bank.questions) { const k = questionKey(q); const same = existing.get(k); if (same) same.push(q); else existing.set(k, [q]); }
  /** Question → the first test of each kind it is in. */
  const inTest = { category: new Map<string, string>(), premium: new Map<string, string>() };
  for (const t of bank.tests) {
    const m = inTest[t.kind === 'premium' ? 'premium' : 'category'];
    for (const id of t.questionIds) if (!m.has(id)) m.set(id, t.title);
  }
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const errors = r.errors.filter((m) => !isDupMessage(m));
    let saved: ExtractedQuestion['saved'];
    let repeatOf: string | undefined;
    if (r.text.trim()) {
      const k = rowKey(r);
      const same = existing.get(k) ?? [];
      const title = (kind: 'category' | 'premium') => same.map((q) => inTest[kind].get(q.id)).find(Boolean);
      const category = to.category ? title('category') : undefined;
      const premium = to.premium ? title('premium') : undefined;
      const quizOnly = !to.category && !to.premium && to.pools.length > 0;
      if (seen.has(k)) errors.push(`Same question, options and answer as question ${seen.get(k)} in this paper.`);
      else if (category) { repeatOf = category; errors.push(`${TWICE}a category test: ${category}.`); }
      else if (premium) { repeatOf = premium; errors.push(`${TWICE}a Premium mock: ${premium}.`); }
      else if (quizOnly && same.some((q) => to.pools.every((p) => q.quizPools?.includes(p)))) {
        repeatOf = to.pools.map(bank.quizName).join(', ');
        errors.push(`${TWICE}${repeatOf}.`);
      } else {
        // Pictures can't be compared, so a question with one is saved as its own question.
        const old = same.find((q) => !q.imageDataUrl);
        if (old && !r.image?.trim() && !r.imageDataUrl) saved = { id: old.id };
      }
      if (!seen.has(k)) seen.set(k, r.number);
    }
    return { ...r, errors, saved, repeatOf };
  });
}
