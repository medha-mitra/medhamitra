import type { Lang, Question, Test, TestLanguage } from '@/types';
import { inLanguage, langCounts } from './lang';

/** The test's questions, when this browser has all of them (admins always do). */
function known(t: Test, questions: Question[]): Question[] | null {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const qs = t.questionIds.map((id) => byId.get(id)).filter((q): q is Question => !!q);
  return qs.length && qs.length === t.questionIds.length ? qs : null;
}

/** How many of a test's questions exist in each language. Students get the numbers from the database. */
export function testLangCounts(t: Test, questions: Question[]): Record<Lang, number> {
  const qs = known(t, questions);
  if (qs) return langCounts(qs);
  return t.langCounts ?? { en: t.language === 'te' ? 0 : t.questionIds.length, te: t.language === 'te' || t.language === 'bi' ? t.questionIds.length : 0 };
}

/** A test's language label, from the languages it can be taken in. Always worked out from the questions themselves. */
export function testLanguage(t: Test, questions: Question[]): TestLanguage {
  const n = testLangCounts(t, questions);
  return n.te ? (n.en ? 'bi' : 'te') : 'en';
}
/** Can the test be taken in what the language filter asks for? "Telugu" includes English + Telugu tests. */
export const offeredIn = (t: Test, questions: Question[], want: TestLanguage) => {
  const n = testLangCounts(t, questions);
  return want === 'bi' ? !!n.en && !!n.te : n[want] > 0;
};
