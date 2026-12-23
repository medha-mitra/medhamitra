import type { Attempt, Purchase, Question, QuestionOutcome, Result, Test } from '@/types';
import { round } from './utils';

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Pure scoring function. The backend should run the same rules server-side. */
export function computeResult(attempt: Attempt, test: Test, questions: Question[]): Result {
  const byId = new Map((attempt.paper ?? questions).map((q) => [q.id, q]));
  // The paper as it was taken: the test's order first, then questions since removed from the test.
  const inPaper = attempt.paper?.map((q) => q.id) ?? attempt.questionIds;
  const ids = attempt.paper ? inPaper! : inPaper ? [...test.questionIds.filter((id) => inPaper.includes(id)), ...inPaper.filter((id) => !test.questionIds.includes(id))] : test.questionIds;
  const perQuestion = ids
    .map((id) => byId.get(id))
    .filter((q): q is Question => !!q)
    .map((question) => {
      const selected = attempt.answers[question.id] ?? [];
      const outcome: QuestionOutcome = selected.length === 0 ? 'unattempted' : sameSet(selected, question.correct) ? 'correct' : 'incorrect';
      // No negative marking: a wrong answer scores zero, like a skipped one.
      const marks = outcome === 'correct' ? test.marksPerQuestion : 0;
      return { question, selected, outcome, marks };
    });

  // The server's marks stand, whatever happened to the questions since.
  const m = attempt.marks;
  const correct = m?.correct ?? perQuestion.filter((p) => p.outcome === 'correct').length;
  const incorrect = m?.incorrect ?? perQuestion.filter((p) => p.outcome === 'incorrect').length;
  const unattempted = Math.max(0, (m ? (attempt.questionIds?.length ?? perQuestion.length) : perQuestion.length) - correct - incorrect);
  const maxScore = m?.maxScore ?? perQuestion.length * test.marksPerQuestion;
  const score = m?.score ?? round(perQuestion.reduce((s, p) => s + p.marks, 0));
  const percentage = maxScore ? Math.max(0, round((score / maxScore) * 100, 1)) : 0;
  const accuracy = correct + incorrect ? round((correct / (correct + incorrect)) * 100, 1) : 0;
  // Simulated percentile: a smooth curve on percentage. Real percentiles need all attempts server-side.
  const percentile = round(Math.min(99.4, Math.max(4, 100 / (1 + Math.exp(-(percentage - 55) / 11)))), 1);

  return { attempt, test, score, maxScore, correct, incorrect, unattempted, accuracy, percentage, percentile, perQuestion };
}

export function ownsTest(userId: string, testId: string, purchases: Purchase[]) {
  return purchases.some((p) => p.userId === userId && p.kind === 'test' && p.testId === testId);
}
