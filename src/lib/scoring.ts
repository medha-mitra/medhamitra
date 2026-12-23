import type { Attempt, Purchase, Question, QuestionOutcome, Result, Test } from '@/types';
import { round } from './utils';

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Pure scoring function. The backend should run the same rules server-side. */
export function computeResult(attempt: Attempt, test: Test, questions: Question[]): Result {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const perQuestion = test.questionIds
    .map((id) => byId.get(id))
    .filter((q): q is Question => !!q)
    .map((question) => {
      const selected = attempt.answers[question.id] ?? [];
      const outcome: QuestionOutcome = selected.length === 0 ? 'unattempted' : sameSet(selected, question.correct) ? 'correct' : 'incorrect';
      // No negative marking: a wrong answer scores zero, like a skipped one.
      const marks = outcome === 'correct' ? test.marksPerQuestion : 0;
      return { question, selected, outcome, marks };
    });

  const correct = perQuestion.filter((p) => p.outcome === 'correct').length;
  const incorrect = perQuestion.filter((p) => p.outcome === 'incorrect').length;
  const unattempted = perQuestion.length - correct - incorrect;
  const maxScore = perQuestion.length * test.marksPerQuestion;
  const score = round(perQuestion.reduce((s, p) => s + p.marks, 0));
  const percentage = maxScore ? Math.max(0, round((score / maxScore) * 100, 1)) : 0;
  const accuracy = correct + incorrect ? round((correct / (correct + incorrect)) * 100, 1) : 0;
  // Simulated percentile: a smooth curve on percentage. Real percentiles need all attempts server-side.
  const percentile = round(Math.min(99.4, Math.max(4, 100 / (1 + Math.exp(-(percentage - 55) / 11)))), 1);

  return { attempt, test, score, maxScore, correct, incorrect, unattempted, accuracy, percentage, percentile, perQuestion };
}

export function ownsTest(userId: string, testId: string, purchases: Purchase[]) {
  return purchases.some((p) => p.userId === userId && p.kind === 'test' && p.testId === testId);
}
