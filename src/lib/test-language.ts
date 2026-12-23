import type { Category, Question, Test, TestLanguage } from '@/types';

/**
 * A test's language. Admins (who have every question) work it out from the questions: all written in Telugu
 * with no English → Telugu only; all with a Telugu version → English + Telugu; otherwise English only.
 * Students use the language saved with the test. The Telugu category is always Telugu only.
 */
export function testLanguage(t: Test, questions: Question[], cats: Category[]): TestLanguage {
  if (cats.find((c) => c.id === t.categoryId && (c.slug === 'telugu' || c.name.trim().toLowerCase() === 'telugu'))) return 'te';
  const qs = t.questionIds.map((id) => questions.find((q) => q.id === id)).filter((q): q is Question => !!q);
  if (qs.length && qs.length === t.questionIds.length) {
    if (qs.every((q) => !q.te?.text?.trim() && TELUGU_RE.test(q.text))) return 'te';
    if (qs.every((q) => !!q.te?.text?.trim())) return 'bi';
    return 'en';
  }
  return t.language ?? 'en';
}
const TELUGU_RE = /[\u0C00-\u0C7F]/;

