/** Question counts for admin screens. Always counted from the question records, never stored or typed in. */
import { GENERAL, type Category, type Question, type Test } from '@/types';
import { inLanguage } from './lang';

export interface QuestionStats {
  total: number; en: number; te: number;
  /** Students can reach it now: in a published test or in a quiz. */
  available: number;
  premium: number; quiz: number; today: number; kids: number;
}
export const zeroStats = (): QuestionStats => ({ total: 0, en: 0, te: 0, available: 0, premium: 0, quiz: 0, today: 0, kids: 0 });

export const publishedQuestionIds = (tests: Test[]) => new Set(tests.filter((t) => t.status === 'published').flatMap((t) => t.questionIds));

export function questionStats(questions: Question[], published: Set<string>): QuestionStats {
  const s = zeroStats();
  for (const q of questions) {
    s.total += 1;
    if (inLanguage(q, 'en')) s.en += 1;
    if (inLanguage(q, 'te')) s.te += 1;
    if (q.premium) s.premium += 1;
    if (q.quizPools?.includes('quiz')) s.quiz += 1;
    if (q.quizPools?.includes('today')) s.today += 1;
    if (q.quizPools?.includes('kids')) s.kids += 1;
    if (published.has(q.id) || q.quizPools?.length) s.available += 1;
  }
  return s;
}

export interface CategoryBreakdown { category: Category; stats: QuestionStats; subs: { name: string; stats: QuestionStats }[] }

/** Every category with its subcategories. Each question is counted in exactly one subcategory row. */
export function categoryBreakdown(categories: Category[], questions: Question[], tests: Test[]): { rows: CategoryBreakdown[]; total: QuestionStats } {
  const published = publishedQuestionIds(tests);
  const by = new Map<string, Question[]>();
  for (const q of questions) by.set(q.categoryId, [...(by.get(q.categoryId) ?? []), q]);
  const rows = [...categories].sort((a, b) => a.order - b.order).map((category) => {
    const mine = by.get(category.id) ?? [];
    const known = new Set(category.subcategories.map((s) => s.name));
    const names = [...category.subcategories.map((s) => s.name).filter((n) => n !== GENERAL), GENERAL];
    return {
      category, stats: questionStats(mine, published),
      subs: names.map((name) => ({ name, stats: questionStats(mine.filter((q) => (known.has(q.subject) && q.subject !== GENERAL ? q.subject === name : name === GENERAL)), published) })),
    };
  });
  return { rows, total: questionStats(questions, published) };
}

/** The order a category's questions are listed in: its subcategories in order, General last, oldest first. */
export function groupBySubcategory(category: Category | undefined, questions: Question[]): { name: string; questions: Question[] }[] {
  const names = (category?.subcategories ?? []).map((s) => s.name).filter((n) => n !== GENERAL);
  const seen = new Set<string>();
  const unique = questions.filter((q) => !seen.has(q.id) && seen.add(q.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return [...names, GENERAL].map((name) => ({ name, questions: unique.filter((q) => (names.includes(q.subject) ? q.subject === name : name === GENERAL)) })).filter((g) => g.questions.length);
}
