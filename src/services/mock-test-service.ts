/** Tests, categories and the question bank. Swap bodies for API calls in Phase 2. */
import { GENERAL, type Category, type Level, type Question, type QuestionType, type Test, type TestFilters } from '@/types';
import { hasDraftTags, sectionOf } from '@/lib/sections';
import { db, latency, uid } from './mock-db';
import { KIDS_CATEGORY_ID } from '@/data/defaults';
import { live } from './live/sync';
import { testLanguage } from '@/lib/test-language';
export { testLanguage };

export interface CategoryWithCount extends Category { testCount: number; attemptCount: number }

export const defaultFilters: TestFilters = { query: '', categories: [], difficulty: 'all', access: 'all', sort: 'popular', language: 'all' };

/** subject / difficulty: 'all' or a value (General included). status: draft = has unpublished tag changes. */
export interface QuestionFilters { query: string; categoryId: string; subject: string; difficulty: Level | 'all'; type: QuestionType | 'all'; status: 'all' | 'draft' | 'published';
  /** Which quiz a question is in: 'none' = in no quiz. */
  pool?: 'all' | 'today' | 'quiz' | 'kids' | 'none' }

/** "Mixed Bag", where premium mocks are filed (same rule as lookup.mixedCategoryId). */
function lookupMixedCategoryId() {
  const cats = db.read().categories.filter((c) => c.id !== KIDS_CATEGORY_ID);
  return (cats.find((c) => /mixed/i.test(c.name)) ?? cats.at(-1))?.id ?? '';
}

/** The rules every new test starts with (uploaded papers and single questions alike). */
export const DEFAULT_INSTRUCTIONS = ['You get 10 minutes, the same for every student.', 'Each question has one correct answer. Wrong answers don’t cost marks.', 'You can move between questions and change answers until you submit.', 'The test submits automatically when the timer reaches zero.'];

type NewQuestion = Omit<Question, 'id' | 'createdAt' | 'published' | 'subject' | 'difficulty'> & Partial<Pick<Question, 'published' | 'subject' | 'difficulty'>>;

/** New questions start in General / General; anything else the admin chose stays a draft until published. */
const withDefaults = (q: NewQuestion, id: string, createdAt: string): Question => ({
  ...q, id, createdAt, subject: q.subject || GENERAL, difficulty: q.difficulty ?? 'general',
  published: q.published ?? { subject: GENERAL, difficulty: 'general' },
});

function filterTests(tests: Test[], f: TestFilters) {
  const q = f.query.trim().toLowerCase();
  const { categories: cats, questions } = db.read();
  const out = tests.filter((t) => {
    const section = sectionOf(t, questions);
    if (q) {
      const catName = cats.find((c) => c.id === t.categoryId)?.name ?? '';
      if (![t.title, t.description, section.subject, catName].some((s) => s.toLowerCase().includes(q))) return false;
    }
    if (f.categories.length && !f.categories.includes(t.categoryId)) return false;
    if (f.language && f.language !== 'all' && testLanguage(t, questions, cats) !== f.language) return false;
    if (f.difficulty !== 'all' && section.difficulty !== f.difficulty) return false;
    if (f.access === 'free' && t.price > 0) return false;
    if (f.access === 'paid' && t.price === 0) return false;
    return true;
  });
  const sorters: Record<TestFilters['sort'], (a: Test, b: Test) => number> = {
    popular: (a, b) => b.attempts - a.attempts,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    rating: (a, b) => b.rating - a.rating,
    'price-low': (a, b) => a.price - b.price || b.attempts - a.attempts,
    'price-high': (a, b) => b.price - a.price || b.attempts - a.attempts,
  };
  return out.sort(sorters[f.sort]);
}

export type { NewQuestion };

export const testService = {
  async listTests(filters: Partial<TestFilters> = {}, opts: { includeDrafts?: boolean } = {}): Promise<Test[]> {
    await latency();
    const all = db.read().tests.filter((t) => opts.includeDrafts || t.status === 'published');
    return filterTests(all, { ...defaultFilters, ...filters });
  },

  async getTest(id: string): Promise<{ test: Test; category: Category | undefined; questions: Question[] } | null> {
    await latency();
    await live.ready();
    {
      // A student gets a test's questions from the server only when allowed to take it.
      const st = db.read();
      const t = st.tests.find((x) => x.id === id);
      const have = new Set(st.questions.map((q) => q.id));
      if (t && st.sessionUserId && t.questionIds.some((qid) => !have.has(qid))) await live.loadPaper(id);
    }
    const s = db.read();
    const test = s.tests.find((t) => t.id === id);
    if (!test) return null;
    return {
      test,
      category: s.categories.find((c) => c.id === test.categoryId),
      questions: test.questionIds.map((qid) => s.questions.find((q) => q.id === qid)).filter((q): q is Question => !!q),
    };
  },

  /** Exam categories (the Kids category only feeds the Kids quiz; admins pass includeKids). */
  async listCategories(opts: { includeKids?: boolean } = {}): Promise<CategoryWithCount[]> {
    await latency();
    await live.ready();
    const s = db.read();
    return [...s.categories].filter((c) => opts.includeKids || c.id !== KIDS_CATEGORY_ID)
      .sort((a, b) => a.order - b.order)
      .map((c) => {
        const tests = s.tests.filter((t) => t.categoryId === c.id && t.status === 'published');
        return { ...c, testCount: tests.length, attemptCount: tests.reduce((n, t) => n + t.attempts, 0) };
      });
  },

  // ---------- Admin: categories ----------
  async saveCategory(input: Omit<Category, 'id' | 'order'> & { id?: string }): Promise<Category> {
    await latency(350, 600);
    const s = db.read();
    if (input.id) {
      db.write((d) => ({ ...d, categories: d.categories.map((c) => (c.id === input.id ? { ...c, ...input, id: c.id } : c)) }));
      return db.read().categories.find((c) => c.id === input.id)!;
    }
    const cat: Category = { ...input, id: uid('c'), order: Math.max(0, ...s.categories.map((c) => c.order)) + 1 };
    db.write((d) => ({ ...d, categories: [...d.categories, cat] }));
    return cat;
  },

  async deleteCategory(id: string): Promise<void> {
    await latency(300, 500);
    const inUse = db.read().tests.some((t) => t.categoryId === id);
    if (inUse) throw new Error('Move or delete this category’s tests before deleting it.');
    db.write((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== id) }));
  },

  moveCategory(id: string, direction: -1 | 1) {
    const sorted = [...db.read().categories].sort((a, b) => a.order - b.order);
    const i = sorted.findIndex((c) => c.id === id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= sorted.length) return;
    [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
    db.write((d) => ({ ...d, categories: sorted.map((c, k) => ({ ...c, order: k + 1 })) }));
  },

  // ---------- Admin: tests ----------
  async saveTest(raw: Omit<Test, 'id' | 'attempts' | 'rating' | 'createdAt'> & { id?: string }): Promise<Test> {
    await latency(400, 700);
    const st = db.read().settings;
    // Only two prices exist: free, or the single paid price for the test's type.
    const input = { ...raw, price: raw.price > 0 ? (raw.kind === 'premium' ? st.premiumMockPrice : st.paidTestPrice) : 0 };
    if (input.id) {
      db.write((d) => ({ ...d, tests: d.tests.map((t) => (t.id === input.id ? { ...t, ...input, id: t.id } : t)) }));
      return db.read().tests.find((t) => t.id === input.id)!;
    }
    const test: Test = { ...input, id: uid('t'), attempts: 0, rating: 0, createdAt: new Date().toISOString() };
    db.write((d) => ({ ...d, tests: [test, ...d.tests] }));
    return test;
  },

  /** Moves every paid test onto the current single price (after the price changes in Settings). */
  async repriceAll(): Promise<void> {
    const st = db.read().settings;
    db.write((d) => ({ ...d, tests: d.tests.map((t) => (t.price > 0 ? { ...t, price: t.kind === 'premium' ? st.premiumMockPrice : st.paidTestPrice } : t)) }));
  },

  /** Rename a test (used by inline rename on the tests list). */
  async renameTest(id: string, title: string): Promise<void> {
    await latency(150, 300);
    const t = title.trim();
    if (t.length < 3) throw new Error('Use at least 3 characters for the test name.');
    db.write((d) => ({ ...d, tests: d.tests.map((x) => (x.id === id ? { ...x, title: t } : x)) }));
  },

  async setTestStatus(id: string, status: Test['status']): Promise<void> {
    await latency(250, 450);
    const t = db.read().tests.find((x) => x.id === id);
    if (status === 'published' && t && t.questionIds.length === 0) throw new Error('Add at least one question before publishing.');
    db.write((d) => ({
      ...d,
      tests: d.tests.map((x) => (x.id === id ? { ...x, status } : x)),
      activity: status === 'published' && t
        ? [{ id: uid('ac'), kind: 'publish', text: `${t.title} was published`, at: new Date().toISOString() }, ...d.activity]
        : d.activity,
    }));
  },

  async deleteTest(id: string): Promise<void> {
    await latency(300, 500);
    db.write((d) => ({ ...d, tests: d.tests.filter((t) => t.id !== id) }));
  },

  // ---------- Admin: question bank ----------
  async listQuestions(f: Partial<QuestionFilters> = {}): Promise<Question[]> {
    await latency();
    const q = (f.query ?? '').trim().toLowerCase();
    return db.read().questions
      .filter((x) => (!q || x.text.toLowerCase().includes(q) || x.subject.toLowerCase().includes(q) || (x.te?.text ?? '').includes(q))
        && (!f.categoryId || f.categoryId === 'all' || x.categoryId === f.categoryId)
        && (!f.subject || f.subject === 'all' || x.subject === f.subject)
        && (!f.difficulty || f.difficulty === 'all' || x.difficulty === f.difficulty)
        && (!f.type || f.type === 'all' || x.type === f.type)
        && (!f.status || f.status === 'all' || (f.status === 'draft') === hasDraftTags(x))
        && (!f.pool || f.pool === 'all' || (f.pool === 'none' ? !x.quizPools?.length : !!x.quizPools?.includes(f.pool))))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** Saves content. Subcategory and level are saved as drafts; students see them after Publish. */
  async saveQuestion(input: NewQuestion & { id?: string }): Promise<Question> {
    await latency(350, 600);
    if (input.id) {
      db.write((d) => ({ ...d, questions: d.questions.map((q) => (q.id === input.id ? { ...q, ...input, id: q.id, published: q.published } : q)) }));
      return db.read().questions.find((q) => q.id === input.id)!;
    }
    const question = withDefaults(input, uid('q'), new Date().toISOString());
    db.write((d) => ({ ...d, questions: [question, ...d.questions] }));
    return question;
  },

  /**
   * Quick edit from the question bank. Saves the draft subcategory / level only;
   * students keep seeing the published tags until publishDrafts runs.
   */
  async setQuestionTags(ids: string | string[], tags: { subject?: string; difficulty?: Level }): Promise<void> {
    await latency(120, 220);
    const set = new Set(Array.isArray(ids) ? ids : [ids]);
    db.write((d) => ({
      ...d,
      questions: d.questions.map((q) => (set.has(q.id)
        ? { ...q, subject: tags.subject ?? q.subject, difficulty: tags.difficulty ?? q.difficulty }
        : q)),
    }));
  },

  /** Questions whose subcategory or level has unpublished changes. */
  draftTagCount() {
    return db.read().questions.filter(hasDraftTags).length;
  },

  /** Publish: students now see every draft subcategory / level, and tests move into their sections. */
  async publishDrafts(): Promise<number> {
    await latency(400, 700);
    const n = db.read().questions.filter(hasDraftTags).length;
    db.write((d) => ({
      ...d,
      questions: d.questions.map((q) => (hasDraftTags(q) ? { ...q, published: { subject: q.subject, difficulty: q.difficulty } } : q)),
      activity: n ? [{ id: uid('ac'), kind: 'publish', text: `Sorting published for ${n} question${n > 1 ? 's' : ''}`, at: new Date().toISOString() }, ...d.activity] : d.activity,
    }));
    return n;
  },

  /** Undo unpublished tag changes. */
  discardDrafts() {
    db.write((d) => ({ ...d, questions: d.questions.map((q) => ({ ...q, subject: q.published.subject, difficulty: q.published.difficulty })) }));
  },

  async duplicateQuestion(id: string): Promise<Question> {
    await latency(250, 400);
    const src = db.read().questions.find((q) => q.id === id);
    if (!src) throw new Error('Question not found.');
    const copy: Question = { ...structuredClone(src), id: uid('q'), text: `${src.text} (copy)`, createdAt: new Date().toISOString() };
    db.write((d) => ({ ...d, questions: [copy, ...d.questions] }));
    return copy;
  },

  async deleteQuestion(id: string): Promise<void> {
    await latency(250, 400);
    db.write((d) => ({
      ...d,
      questions: d.questions.filter((q) => q.id !== id),
      tests: d.tests.map((t) => ({ ...t, questionIds: t.questionIds.filter((x) => x !== id) })),
    }));
  },

  /** Number of tests already filed under a category; used to suggest names like “History Test 3”. */
  testCountIn(categoryId: string) {
    return db.read().tests.filter((t) => t.categoryId === categoryId).length;
  },

  /**
   * Imports an uploaded paper: adds every question to the bank and, unless
   * bankOnly, creates one draft test per group under the chosen category.
   */
  async importPaper(input: {
    categoryId: string; bankOnly: boolean; premium?: boolean;
    groups: { name: string; questions: NewQuestion[] }[];
    /** Quiz uploads: the questions go into Today's quiz, the Quiz or the Kids quiz (no tests). */
    quizPool?: 'today' | 'quiz' | 'kids';
    /** Publish the new tests now, so students see them straight away (otherwise they are drafts). */
    publish?: boolean;
  }): Promise<{ tests: Test[]; questionCount: number }> {
    await latency(700, 1100);
    const now = new Date().toISOString();
    const s = db.read();
    const created = input.groups.map((g) => ({ name: g.name.trim(), questions: g.questions.map((q) => withDefaults(q, uid('q'), now)) }));
    const tests: Test[] = input.bankOnly ? [] : created.map((g) => ({
      id: uid('t'), title: g.name, categoryId: input.categoryId, subject: GENERAL,
      kind: input.premium ? 'premium' : 'standard',
      description: input.premium
        ? `Premium Preparation Mock: ${g.questions.length} questions, timed and marked like the real exam.`
        : `${g.questions.length} questions imported from an uploaded paper.`,
      questionIds: g.questions.map((q) => q.id), difficulty: 'medium',
      marksPerQuestion: 1, price: input.premium ? s.settings.premiumMockPrice : 0,
      status: input.publish ? 'published' : 'draft', featured: !!input.premium, attempts: 0, rating: 0, createdAt: now,
      instructions: DEFAULT_INSTRUCTIONS,
    }));
    const count = created.reduce((n, g) => n + g.questions.length, 0);
    db.write((d) => ({
      ...d,
      questions: [...created.flatMap((g) => g.questions), ...d.questions],
      tests: [...tests, ...d.tests],
      activity: [{ id: uid('ac'), kind: 'upload', text: `${count} questions ${input.quizPool ? `added to ${({ today: 'Today’s quiz', quiz: 'the Quiz', kids: 'the Kids quiz' })[input.quizPool]}` : 'imported'}${tests.length ? ` into ${tests.length} ${input.publish ? 'published' : 'draft'} test${tests.length > 1 ? 's' : ''}` : ''}`, at: now }, ...d.activity],
    }));
    return { tests, questionCount: count };
  },

  /** Appends one question to the end of a test (single question → a category test or a Premium mock). */
  async addQuestionToTest(testId: string, questionId: string): Promise<Test> {
    await latency(150, 300);
    if (!db.read().tests.some((t) => t.id === testId)) throw new Error('That test no longer exists.');
    db.write((d) => ({ ...d, tests: d.tests.map((t) => (t.id === testId && !t.questionIds.includes(questionId) ? { ...t, questionIds: [...t.questionIds, questionId] } : t)) }));
    return db.read().tests.find((t) => t.id === testId)!;
  },

  /** A new Premium Preparation Mock started from one question (a draft, like an uploaded premium paper). */
  async createPremiumMock(title: string, questionId: string): Promise<Test> {
    await latency(250, 400);
    const now = new Date().toISOString();
    const test: Test = {
      id: uid('t'), title: title.trim(), categoryId: lookupMixedCategoryId(), subject: GENERAL, kind: 'premium',
      description: 'Premium Preparation Mock: timed and marked like the real exam.',
      questionIds: [questionId], difficulty: 'medium', marksPerQuestion: 1, price: db.read().settings.premiumMockPrice,
      status: 'draft', featured: true, attempts: 0, rating: 0, createdAt: now, instructions: DEFAULT_INSTRUCTIONS,
    };
    db.write((d) => ({ ...d, tests: [test, ...d.tests] }));
    return test;
  },

  /** Adds imported questions to the bank and, optionally, appends them to a test. */
  async importQuestions(questions: NewQuestion[], testId?: string): Promise<Question[]> {
    await latency(700, 1100);
    const now = new Date().toISOString();
    const created = questions.map((q) => withDefaults(q, uid('q'), now));
    db.write((d) => ({
      ...d,
      questions: [...created, ...d.questions],
      tests: testId ? d.tests.map((t) => (t.id === testId ? { ...t, questionIds: [...t.questionIds, ...created.map((c) => c.id)] } : t)) : d.tests,
      activity: [{ id: uid('ac'), kind: 'upload', text: `${created.length} questions imported to the question bank`, at: now }, ...d.activity],
    }));
    return created;
  },
};
