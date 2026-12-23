/**
 * CSV download and upload ("override") for admin data. Each dataset declares its
 * columns, how to export current records, and how to apply an uploaded file.
 * Upload is an upsert by id: matching ids are overwritten, new ids are created,
 * and optionally records missing from the file are removed.
 * Phase 2: run the same validation server-side and apply it in one transaction.
 */
import { GENERAL, type CategoryIcon, type Difficulty, type Level, type PlatformSettings, type Question, type QuestionType, type QuizPool, type Test } from '@/types';
import { userTypeOf } from '@/lib/access';
import { splitList, toCsv, type CsvRow } from '@/lib/csv';
import { db, latency, uid } from './mock-db';
import { live } from './live/sync';
import { dbOptionId } from './live/ids';

export type DatasetKey = 'categories' | 'tests' | 'questions' | 'users' | 'transactions' | 'prices' | 'settings' | 'performance';

export interface ImportPlan {
  created: number;
  updated: number;
  removed: number;
  errors: string[];
  /** Resolves once the database has saved the file; rejects with the reason if it refuses. */
  apply: (removeMissing: boolean) => Promise<void>;
}

interface Dataset {
  label: string;
  filename: string;
  columns: string[];
  rows: () => (string | number | boolean)[][];
  canUpload: boolean;
  canRemoveMissing?: boolean;
  plan?: (rows: CsvRow[]) => ImportPlan;
}

const icons: CategoryIcon[] = ['globe', 'newspaper', 'trophy', 'music', 'landmark', 'map', 'atom', 'scale', 'vote', 'clapper', 'puzzle', 'sigma', 'target', 'book', 'palette', 'banknote', 'cpu', 'shuffle'];
const levels: Level[] = ['general', 'easy', 'medium', 'hard'];
const qTypes: QuestionType[] = ['single', 'multiple', 'truefalse', 'image', 'passage', 'assertion', 'match'];
const num = (v: string, fallback: number) => (v === '' || Number.isNaN(Number(v)) ? fallback : Number(v));
const bool = (v: string) => ['true', 'yes', '1', 'y'].includes(v.toLowerCase());
/** Ids keep their hyphens: they are UUIDs, and a changed id would create a second copy instead of updating. */
const cleanId = (v: string) => v.replace(/[^a-zA-Z0-9-]/g, '');

function upsert<T extends { id: string }>(existing: T[], incoming: T[], removeMissing: boolean): T[] {
  const ids = new Set(incoming.map((x) => x.id));
  const merged = existing.filter((x) => !removeMissing || ids.has(x.id)).map((x) => incoming.find((y) => y.id === x.id) ?? x);
  return [...merged, ...incoming.filter((x) => !existing.some((e) => e.id === x.id))];
}

function count<T extends { id: string }>(existing: T[], incoming: T[]) {
  const updated = incoming.filter((x) => existing.some((e) => e.id === x.id)).length;
  return { updated, created: incoming.length - updated, removedIfAll: existing.filter((e) => !incoming.some((x) => x.id === e.id)).length };
}

const datasets: Record<DatasetKey, Dataset> = {
  categories: {
    label: 'Categories', filename: 'medha-mitra-categories.csv', canUpload: true, canRemoveMissing: true,
    columns: ['id', 'name', 'description', 'icon', 'order', 'subcategories'],
    rows: () => [...db.read().categories].sort((a, b) => a.order - b.order).map((c) => [c.id, c.name, c.description, c.icon, c.order, c.subcategories.map((s) => s.name).join(' | ')]),
    plan: (rows) => {
      const s = db.read();
      const errors: string[] = [];
      const incoming = rows.flatMap((r, i) => {
        if (!r.name) { errors.push(`Row ${i + 2}: name is required.`); return []; }
        const id = cleanId(r.id) || uid('c');
        const prev = s.categories.find((c) => c.id === id);
        const icon = (icons.includes(r.icon as CategoryIcon) ? r.icon : prev?.icon ?? 'book') as CategoryIcon;
        const subs = splitList(r.subcategories).map((name, k) => prev?.subcategories.find((x) => x.name === name) ?? { id: `${id}s${k}${Date.now().toString(36)}`, name });
        return [{ ...prev, id, name: r.name, description: r.description || prev?.description || '', icon, order: num(r.order, prev?.order ?? i + 1), subcategories: subs }];
      });
      const c = count(s.categories, incoming);
      const inUse = s.categories.filter((cat) => !incoming.some((x) => x.id === cat.id) && s.tests.some((t) => t.categoryId === cat.id));
      return {
        created: c.created, updated: c.updated, removed: c.removedIfAll - inUse.length, errors,
        apply: (rm) => live.save((d) => ({ ...d, categories: upsert(d.categories, incoming, false).filter((cat) => !rm || incoming.some((x) => x.id === cat.id) || inUse.some((u) => u.id === cat.id)) })),
      };
    },
  },
  tests: {
    label: 'Tests', filename: 'medha-mitra-tests.csv', canUpload: true, canRemoveMissing: true,
    columns: ['id', 'title', 'category_id', 'kind', 'description', 'marks_per_question', 'price', 'status', 'featured', 'question_ids'],
    rows: () => db.read().tests.map((t) => [t.id, t.title, t.categoryId, t.kind ?? 'standard', t.description, t.marksPerQuestion, t.price, t.status, t.featured, t.questionIds.join(' | ')]),
    plan: (rows) => {
      const s = db.read();
      const errors: string[] = [];
      const incoming = rows.flatMap((r, i): Test[] => {
        const line = `Row ${i + 2}`;
        if (!r.title) { errors.push(`${line}: title is required.`); return []; }
        if (!s.categories.some((c) => c.id === r.category_id)) { errors.push(`${line}: category_id “${r.category_id}” doesn’t exist.`); return []; }
        const id = cleanId(r.id) || uid('t');
        const prev = s.tests.find((t) => t.id === id);
        const qids = splitList(r.question_ids).filter((q) => s.questions.some((x) => x.id === q));
        if (splitList(r.question_ids).length !== qids.length) errors.push(`${line}: unknown question ids were skipped.`);
        return [{
          ...(prev ?? { attempts: 0, rating: 0, createdAt: new Date().toISOString(), instructions: [] }),
          id, title: r.title, categoryId: r.category_id, subject: prev?.subject ?? GENERAL, description: r.description || prev?.description || '',
          kind: r.kind === 'premium' ? 'premium' : 'standard',
          difficulty: (prev?.difficulty ?? 'medium') as Difficulty,
          marksPerQuestion: num(r.marks_per_question, prev?.marksPerQuestion ?? 1),
          price: num(r.price, prev?.price ?? 0) > 0 ? (r.kind === 'premium' ? s.settings.premiumMockPrice : s.settings.paidTestPrice) : 0, status: r.status === 'published' && qids.length ? 'published' : 'draft', featured: bool(r.featured), questionIds: qids,
        } as Test];
      });
      const c = count(s.tests, incoming);
      return { created: c.created, updated: c.updated, removed: c.removedIfAll, errors, apply: (rm) => live.save((d) => ({ ...d, tests: upsert(d.tests, incoming, rm) })) };
    },
  },
  questions: {
    label: 'Question bank', filename: 'medha-mitra-question-bank.csv', canUpload: true, canRemoveMissing: false,
    // subject / difficulty are the draft tags; uploading them saves drafts, which go live when an admin presses Publish.
    columns: ['id', 'type', 'category_id', 'subject', 'difficulty', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'correct', 'explanation', 'passage', 'assertion', 'reason',
      'question_te', 'option_a_te', 'option_b_te', 'option_c_te', 'option_d_te', 'option_e_te', 'premium', 'quizzes'],
    rows: () => db.read().questions.map((q) => [q.id, q.type, q.categoryId, q.subject, q.difficulty, q.text, ...[0, 1, 2, 3, 4].map((i) => q.options[i]?.text ?? ''),
      q.correct.map((c) => 'ABCDEF'[q.options.findIndex((o) => o.id === c)] ?? '').join(' | '), q.explanation, q.passage ?? '', q.assertion ?? '', q.reason ?? '',
      q.te?.text ?? '', ...[0, 1, 2, 3, 4].map((i) => q.te?.options[i] ?? ''), q.premium ? 'yes' : 'no', (q.quizPools ?? []).join(' | ')]),
    plan: (rows) => {
      const s = db.read();
      const errors: string[] = [];
      const incoming = rows.flatMap((r, i): Question[] => {
        const line = `Row ${i + 2}`;
        const opts = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e'].map((k) => r[k]).filter(Boolean);
        const correct = splitList(r.correct.replace(/,/g, '|')).map((c) => c.toLowerCase()).filter((c) => 'abcde'.indexOf(c) >= 0 && 'abcde'.indexOf(c) < opts.length);
        if (!r.question) { errors.push(`${line}: question text is required.`); return []; }
        const existing = s.questions.find((x) => x.id === cleanId(r.id));
        if (opts.length < (existing?.options.length === 1 ? 1 : 2)) { errors.push(`${line}: at least two options are required.`); return []; }
        if (!correct.length) { errors.push(`${line}: “correct” must name an existing option, e.g. B.`); return []; }
        if (!s.categories.some((c) => c.id === r.category_id)) { errors.push(`${line}: category_id “${r.category_id}” doesn’t exist.`); return []; }
        const id = cleanId(r.id) || uid('q');
        const prev = s.questions.find((q) => q.id === id);
        const optId = (k: number) => prev?.options[k]?.id ?? dbOptionId(id, 'abcde'[k]);
        if (r.subject && r.subject !== GENERAL && !s.categories.find((c) => c.id === r.category_id)?.subcategories.some((x) => x.name === r.subject)) {
          errors.push(`${line}: subcategory “${r.subject}” isn’t in that category.`); return [];
        }
        return [{
          ...(prev ?? { createdAt: new Date().toISOString() }),
          premium: r.premium === undefined ? prev?.premium : bool(r.premium),
          quizPools: r.quizzes === undefined ? prev?.quizPools : splitList(r.quizzes).map((x) => x.toLowerCase()).filter((x): x is QuizPool => ['today', 'quiz', 'kids'].includes(x)),
          id, type: (qTypes.includes(r.type as QuestionType) ? r.type : correct.length > 1 ? 'multiple' : 'single') as QuestionType,
          categoryId: r.category_id, subject: r.subject || GENERAL, difficulty: levels.includes(r.difficulty as Level) ? (r.difficulty as Level) : 'general',
          published: prev && prev.categoryId === r.category_id ? prev.published : { subject: GENERAL, difficulty: 'general' },
          text: r.question, options: opts.map((t, k) => ({ id: optId(k), text: t })), correct: correct.map((c) => optId('abcde'.indexOf(c))), explanation: r.explanation || '',
          passage: r.passage || undefined, assertion: r.assertion || undefined, reason: r.reason || undefined,
          te: r.question_te ? { ...prev?.te, text: r.question_te, options: opts.map((_, k) => r[`option_${'abcde'[k]}_te`] ?? '') } : prev?.te,
        } as Question];
      });
      const c = count(s.questions, incoming);
      return { created: c.created, updated: c.updated, removed: 0, errors, apply: () => live.save((d) => ({ ...d, questions: upsert(d.questions, incoming, false) })) };
    },
  },
  users: {
    label: 'Users', filename: 'medha-mitra-users.csv', canUpload: true,
    // user_type is derived (privileged / paid / registered) and ignored on upload; trial_ends can be changed.
    columns: ['id', 'name', 'email', 'city', 'target_exam', 'user_type', 'trial_ends', 'status', 'joined'],
    rows: () => { const s = db.read(); return s.users.filter((u) => u.role === 'student').map((u) => [u.id, u.name, u.loginId ?? u.email, u.city, u.targetExam ?? '', userTypeOf(u, s.purchases), u.trialEndsAt.slice(0, 10), u.status, u.joinedAt]); },
    plan: (rows) => {
      const s = db.read();
      const errors: string[] = [];
      const updates = rows.flatMap((r, i) => {
        const u = s.users.find((x) => x.id === r.id || x.email.toLowerCase() === r.email?.toLowerCase() || x.loginId?.toLowerCase() === r.email?.toLowerCase());
        if (!u) { errors.push(`Row ${i + 2}: no student with id “${r.id}” or that email. New accounts must sign up themselves.`); return []; }
        if (u.role !== 'student') { errors.push(`Row ${i + 2}: administrator accounts can’t be changed by upload.`); return []; }
        return [{ ...u, name: r.name || u.name, city: r.city || u.city, targetExam: r.target_exam || u.targetExam,
          trialEndsAt: /^\d{4}-\d{2}-\d{2}$/.test(r.trial_ends ?? '') ? `${r.trial_ends}T23:59:00.000Z` : u.trialEndsAt,
          status: (r.status === 'suspended' ? 'suspended' : r.status === 'active' ? 'active' : u.status) as 'active' | 'suspended' }];
      });
      return { created: 0, updated: updates.length, removed: 0, errors, apply: () => live.save((d) => ({ ...d, users: d.users.map((u) => updates.find((x) => x.id === u.id) ?? u) })) };
    },
  },
  transactions: {
    label: 'Transactions', filename: 'medha-mitra-transactions.csv', canUpload: false,
    columns: ['id', 'date', 'student', 'email', 'test', 'amount', 'method', 'status', 'reference'],
    rows: () => {
      const s = db.read();
      return s.transactions.map((t) => {
        const u = s.users.find((x) => x.id === t.userId);
        return [t.id, t.createdAt, u?.name ?? '', u?.email ?? '', s.tests.find((x) => x.id === t.testId)?.title ?? '', t.amount, t.method, t.status, t.reference];
      });
    },
  },
  prices: {
    label: 'Test prices', filename: 'medha-mitra-test-prices.csv', canUpload: true,
    columns: ['test_id', 'title', 'price'],
    rows: () => db.read().tests.map((t) => [t.id, t.title, t.price]),
    plan: (rows) => {
      const s = db.read();
      const errors: string[] = [];
      const changes = rows.flatMap((r, i) => {
        const t = s.tests.find((x) => x.id === r.test_id);
        if (!t) { errors.push(`Row ${i + 2}: test_id “${r.test_id}” doesn’t exist.`); return []; }
        const price = Number(r.price);
        // Only two prices exist: free, or the paid price (₹10 for standard tests, the premium price for premium mocks).
        const paid = t.kind === 'premium' ? s.settings.premiumMockPrice : s.settings.paidTestPrice;
        if (price !== 0 && price !== paid) { errors.push(`Row ${i + 2}: price must be 0 (free) or ${paid}.`); return []; }
        return price === t.price ? [] : [{ id: t.id, price }];
      });
      return { created: 0, updated: changes.length, removed: 0, errors, apply: () => live.save((d) => ({ ...d, tests: d.tests.map((t) => ({ ...t, price: changes.find((c) => c.id === t.id)?.price ?? t.price })) })) };
    },
  },
  settings: {
    label: 'Settings', filename: 'medha-mitra-settings.csv', canUpload: true,
    columns: ['setting', 'value'],
    rows: () => Object.entries(db.read().settings).map(([k, v]) => [k, Array.isArray(v) ? v.join(' | ') : String(v)]),
    plan: (rows) => {
      const cur = db.read().settings;
      const errors: string[] = [];
      const patch: Partial<PlatformSettings> = {};
      rows.forEach((r, i) => {
        const k = r.setting as keyof PlatformSettings;
        if (!(k in cur)) { errors.push(`Row ${i + 2}: unknown setting “${r.setting}”.`); return; }
        const before = cur[k];
        let v: unknown = r.value;
        if (typeof before === 'number') v = Number(r.value);
        if (typeof before === 'boolean') v = bool(r.value);
        if (Array.isArray(before)) v = splitList(r.value).map(Number).filter((n) => n > 0);
        if (typeof before === 'number' && Number.isNaN(v as number)) { errors.push(`Row ${i + 2}: “${r.setting}” must be a number.`); return; }
        if (JSON.stringify(v) !== JSON.stringify(before)) (patch as Record<string, unknown>)[k] = v;
      });
      return { created: 0, updated: Object.keys(patch).length, removed: 0, errors, apply: () => live.save((d) => ({ ...d, settings: { ...d.settings, ...patch } })) };
    },
  },
  performance: {
    label: 'Test performance', filename: 'medha-mitra-test-performance.csv', canUpload: false,
    columns: ['test_id', 'title', 'category', 'attempts', 'price', 'status'],
    rows: () => { const s = db.read(); return s.tests.map((t) => [t.id, t.title, s.categories.find((c) => c.id === t.categoryId)?.name ?? '', t.attempts, t.price, t.status]); },
  },
};

export const transferService = {
  info: (key: DatasetKey) => ({ label: datasets[key].label, filename: datasets[key].filename, columns: datasets[key].columns, canUpload: datasets[key].canUpload, canRemoveMissing: !!datasets[key].canRemoveMissing }),
  exportCsv: (key: DatasetKey) => { const d = datasets[key]; const rows = d.rows(); return { csv: toCsv(d.columns, rows), count: rows.length }; },
  /** Validates an uploaded file and returns a plan to review before overriding. */
  async planImport(key: DatasetKey, rows: CsvRow[], headers: string[]): Promise<ImportPlan> {
    await latency(300, 500);
    const d = datasets[key];
    const missing = d.columns.filter((c) => ['id', 'test_id', 'setting', 'name', 'title', 'question', 'price', 'value'].includes(c) && !headers.includes(c));
    if (!d.plan) throw new Error(`${d.label} can only be downloaded.`);
    if (missing.length && key !== 'users') throw new Error(`The file is missing the column${missing.length > 1 ? 's' : ''} ${missing.join(', ')}. Download the current file to see the expected columns.`);
    return d.plan(rows);
  },
};

/** Templates for the bulk upload screen. */
export const templates = {
  questionPaper: () => toCsv(['number', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'answer', 'explanation'], [
    [1, 'Which river is known as the “Sorrow of Bihar”?', 'Ganga', 'Kosi', 'Gandak', 'Son', 'B', 'The Kosi frequently changes course and floods north Bihar.'],
    [2, 'Which vitamin is produced in the skin on exposure to sunlight?', 'Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K', '', 'Leave the answer blank if it comes from a separate answer sheet.'],
  ]),
  answerSheet: () => toCsv(['number', 'answer'], [[1, 'B'], [2, 'C']]),
  /** Provisional bilingual format: each Telugu column sits beside its English one. */
  bilingualPaper: () => toCsv(['number', 'question', 'question_te', 'option_a', 'option_a_te', 'option_b', 'option_b_te', 'option_c', 'option_c_te', 'option_d', 'option_d_te', 'answer', 'explanation'], [
    [1, 'Which river is known as the “Sorrow of Bihar”?', 'బీహార్ దుఃఖదాయినిగా పిలువబడే నది ఏది?', 'Ganga', 'గంగా', 'Kosi', 'కోసి', 'Gandak', 'గండక్', 'Son', 'సోన్', 'B', ''],
    [2, 'Which vitamin is produced in the skin on exposure to sunlight?', '', 'Vitamin A', '', 'Vitamin C', '', 'Vitamin D', '', 'Vitamin K', '', 'C', 'Telugu cells can be left blank and added later in the question bank.'],
  ]),
};
