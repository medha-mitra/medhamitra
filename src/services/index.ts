/**
 * Single import point for data access. Every service reads the store that live/sync.ts fills from
 * the database, and every change is saved back to the database.
 */
import { supabaseAuthService } from './supabase-auth-service';
export { AuthError, type AuthStep, type CodePurpose } from './auth-types';
export const authService = supabaseAuthService;
export { testService, defaultFilters, type CategoryWithCount, type QuestionFilters, type NewQuestion } from './mock-test-service';
export { resultService, type StartCheck, type AttemptSummary } from './mock-result-service';
export { paymentService, type Order } from './mock-payment-service';
export { adminService, validateExtracted, type UserRow } from './mock-admin-service';
import { liveAnalytics } from './mock-admin-service';
export { transferService, templates, type DatasetKey, type ImportPlan } from './mock-transfer-service';
export { studyService, reportReasons } from './mock-study-service';
export { quizService, matchesTyped, type QuizItem, type QuizOutcome } from './mock-quiz-service';
export { db as mockDb } from './mock-db';

import { db } from './mock-db';
import type { Question, Test, TestLanguage } from '@/types';
import { inLanguage } from '@/lib/lang';
import { offeredIn, testLangCounts, testLanguage } from '@/lib/test-language';
import { sectionOf } from '@/lib/sections';
/** Synchronous lookups for small reference data (categories, settings, ownership), loaded at start. */
import { KIDS_CATEGORY_ID } from '@/data/defaults';

export const lookup = {
  /** The free daily paper: the published test called "Daily Mix" (else the first free test). */
  dailyTest: (): Test | undefined => {
    const ts = db.read().tests.filter((t) => t.status === 'published');
    return ts.find((t) => /daily mix/i.test(t.title)) ?? ts.find((t) => t.price === 0 && t.featured) ?? ts.find((t) => t.price === 0);
  },
  /** "Mixed Bag", where premium mocks are filed. */
  mixedCategoryId: (): string => {
    const cats = db.read().categories.filter((c) => c.id !== KIDS_CATEGORY_ID);
    return (cats.find((c) => /mixed/i.test(c.name)) ?? cats.at(-1))?.id ?? '';
  },
  /** The first Premium Preparation Mock. */
  premiumMock: (): Test | undefined => {
    const ts = db.read().tests.filter((t) => t.status === 'published');
    return ts.find((t) => t.kind === 'premium');
  },
  /** A few tests to link to in menus and the footer: featured first, then the most taken. */
  popularTests: (n = 4): Test[] => db.read().tests.filter((t) => t.status === 'published' && t.kind !== 'premium' && !/daily mix/i.test(t.title))
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.attempts - a.attempts).slice(0, n),
  /** False until the first load from the database is done. */
  ready: () => db.read().loaded !== false,
  /** Exam categories shown to students. The Kids category only feeds the Kids quiz. */
  categories: () => [...db.read().categories].filter((c) => c.id !== KIDS_CATEGORY_ID).sort((a, b) => a.order - b.order),
  /** Every category, Kids included (admin screens). */
  allCategories: () => [...db.read().categories].sort((a, b) => a.order - b.order),
  category: (id: string) => db.read().categories.find((c) => c.id === id),
  settings: () => db.read().settings,
  question: (id: string) => db.read().questions.find((q) => q.id === id),
  test: (id: string) => db.read().tests.find((t) => t.id === id),
  publishedTests: () => db.read().tests.filter((t) => t.status === 'published'),
  /**
   * The Telugu category (0016_telugu_category.sql): its tests are Telugu only. Questions are written in
   * Telugu, and students get no language choice and no English quick view.
   */
  teluguOnly: (categoryId: string | undefined): boolean => {
    const c = categoryId ? db.read().categories.find((x) => x.id === categoryId) : undefined;
    return !!c && (c.slug === 'telugu' || c.name.trim().toLowerCase() === 'telugu');
  },
  /** English only, English + Telugu or Telugu only (see lib/test-language). */
  testLanguage: (t: Test) => testLanguage(t, db.read().questions),
  offeredIn: (t: Test, want: TestLanguage) => offeredIn(t, db.read().questions, want),
  /** How many of a test's questions exist in each language. */
  langCounts: (t: Test) => testLangCounts(t, db.read().questions),
  /** A test taken in Telugu only: no question exists in English. */
  teluguOnlyTest: (questions: Question[] | undefined): boolean =>
    !!questions?.length && !questions.some((q) => inLanguage(q, 'en')) && questions.some((q) => inLanguage(q, 'te')),
  /** Every test, drafts included (admin screens). */
  allTests: () => db.read().tests,
  user: (id: string) => db.read().users.find((u) => u.id === id),
  ownedTestIds: (userId?: string | null) =>
    new Set(userId ? db.read().purchases.filter((p) => p.userId === userId && p.kind === 'test').map((p) => p.testId) : []),
  /** Counted from the database: all of it for admins, public counts for everyone else. */
  analytics: () => {
    const s = db.read();
    const me = s.users.find((u) => u.id === s.sessionUserId);
    if (me?.role === 'admin') return liveAnalytics();
    return { userGrowth: s.analytics.userGrowth.length ? s.analytics.userGrowth : [{ month: '', value: 0 }], revenue: [{ month: '', value: 0 }], attemptsDaily: [], activeUsers: 0 };
  },
  purchases: () => db.read().purchases,
  premiumCount: () => db.read().tests.filter((t) => t.kind === 'premium').length,
  questions: () => db.read().questions,
  /** Every test the signed-in person may see (all of them, for an admin). */
  tests: () => db.read().tests,
  /** The section (subcategory + level) students see a test in, from published question tags. */
  section: (test: Test) => sectionOf(test, db.read().questions),
};
