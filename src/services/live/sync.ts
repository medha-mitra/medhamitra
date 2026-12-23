/**
 * Live data: when the site runs on Supabase, this keeps the in-browser store and the database in step.
 *
 * Reading: the store starts empty. start() loads what everyone may see (settings, categories,
 * published tests, the three quizzes). When someone signs in, their own data is added: a student's
 * attempts, bookmarks, reports, purchases and the papers of tests they finished; an admin's whole
 * catalogue with answer keys, every user, attempt, payment and report.
 *
 * Writing: every change goes through db.write(). After each write we compare the store before and
 * after, and send the differences to the database (only what that person is allowed to change;
 * Row Level Security on the server has the final say). Finished tests go through record_attempt()
 * so the server marks them. If a save fails, the person sees a message.
 */
import { supabase } from '@/lib/supabase';
import { db, type DbState } from '../mock-db';
import { KIDS_CATEGORY_ID } from '@/data/defaults';
import { dbId, dbOptionId, isUuid } from './ids';
import type {
  Attempt, Bookmark, Category, CategoryIcon, Lang, Level, PlatformSettings, Purchase, Question, QuestionReport, QuestionType, QuizPool, Test, Transaction, User,
} from '@/types';
import { GENERAL } from '@/types';
import { testLanguage } from '@/lib/test-language';
import { inLanguage } from '@/lib/lang';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const log = (...a: unknown[]) => console.info('[data]', ...a);

/** Tell the person a save didn't reach the database (shown by the toast provider). */
function notify(title: string, description?: string) {
  try { window.dispatchEvent(new CustomEvent('mm-toast', { detail: { title, description, tone: 'error' } })); } catch { /* no window */ }
}

function check<T>(r: { data: T; error: { message: string; code?: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}

/** The database's words → words an admin can act on. */
function friendly(e: unknown): Error {
  const m = (e as Error)?.message ?? String(e);
  if (/admin_only|row-level security|permission denied/i.test(m)) return new Error('Only an administrator can save this. Log in again with an administrator account.');
  if (/Could not find the function|PGRST202|is_premium|today_since/i.test(m)) return new Error('The database needs an update first: run supabase/migrations/0019_question_management.sql in the Supabase SQL Editor.');
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return new Error('No connection to the database. Check the internet connection and try again.');
  if (/violates foreign key/i.test(m)) return new Error('This is still used somewhere else (a test, a finished attempt or a question), so it can’t be deleted.');
  if (/duplicate key/i.test(m)) return new Error('Something with the same name already exists.');
  // "save questions: Write the question text first." → keep the readable part.
  return new Error(m.replace(/^(save|delete|update|remove|read) [a-zA-Z ]+: /, ''));
}

/** Reads every row of a table, 1000 at a time (the API's page size). */
async function all(table: string, columns = '*', filter?: (q: any) => any): Promise<Row[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase().from(table).select(columns);
    if (filter) q = filter(q);
    const page = check(await q.range(from, from + 999), `read ${table}`) as Row[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

// ------------------------------------------------------------------ ids that need remembering
/** The Kids category is "kids" in the app and a UUID in the database. */
let kidsUuid: string | null = null;
const slugs = new Map<string, string>();
const catDb = (id: string) => (id === KIDS_CATEGORY_ID ? (kidsUuid ?? dbId('cat', id)) : dbId('cat', id));
const catApp = (uuid: string, slug: string) => (slug === 'kids' ? KIDS_CATEGORY_ID : uuid);
const subDb = (catId: string, subId: string) => (isUuid(subId) ? subId : dbId('sub', `${catId}:${subId}`));
const qDb = (id: string) => dbId('q', id);
const tDb = (id: string) => dbId('t', id);

const ICONS = new Set(['globe', 'newspaper', 'trophy', 'music', 'landmark', 'map', 'atom', 'scale', 'vote', 'clapper', 'puzzle', 'sigma', 'target', 'book', 'palette', 'banknote', 'cpu', 'shuffle']);
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'category';

// ------------------------------------------------------------------ database rows → app records
function toSettings(r: Row, base: PlatformSettings): PlatformSettings {
  return {
    ...base,
    platformName: r.platform_name ?? 'Medha Mitra', supportEmail: r.support_email ?? '', trialDays: r.trial_days,
    paidTestPrice: r.paid_test_price, premiumMockPrice: r.premium_mock_price, showExplanations: r.show_explanations,
    allowRegistrations: r.registrations_open, maintenanceMode: !!r.maintenance_mode, showLeaderboards: r.show_leaderboards !== false,
    instagramUrl: r.instagram_url ?? '', whatsappUrl: r.whatsapp_url ?? '', facebookUrl: r.facebook_url ?? '',
  };
}

function toCategories(cats: Row[], subs: Row[]): Category[] {
  return cats.map((c) => {
    slugs.set(c.id, c.slug);
    if (c.slug === 'kids') kidsUuid = c.id;
    return {
      id: catApp(c.id, c.slug), name: c.name, description: c.description ?? '', icon: (ICONS.has(c.icon) ? c.icon : 'book') as CategoryIcon,
      order: c.sort_order ?? 0, imageDataUrl: c.image_url ?? undefined, slug: c.slug,
      subcategories: subs.filter((s) => s.category_id === c.id).sort((a, b) => a.sort_order - b.sort_order).map((s) => ({ id: s.id, name: s.name })),
    };
  });
}
const catIdOf = (uuid: string) => (uuid === kidsUuid ? KIDS_CATEGORY_ID : uuid);

/** Questions per language of each test (test_language_counts). */
const langBy = new Map<string, Record<Lang, number>>();

function toTest(t: Row, questionIds: string[], attemptCount = 0): Test {
  return {
    id: t.id, title: t.title, categoryId: catIdOf(t.category_id), subject: t.subject ?? GENERAL, description: t.description ?? '',
    questionIds, difficulty: t.difficulty ?? 'medium', marksPerQuestion: Number(t.marks_per_question), price: t.price_inr,
    kind: t.kind, status: t.status === 'published' ? 'published' : 'draft', featured: !!t.featured,
    language: t.language === 'te' || t.language === 'bi' || t.language === 'en' ? t.language : undefined,
    langCounts: langBy.get(t.id),
    attempts: attemptCount, rating: Number(t.rating ?? 0), createdAt: t.created_at, instructions: t.instructions ?? [],
  };
}

/** From question_json() (quiz_pool, test_paper, my_papers). */
function fromJson(j: Row): Question {
  const x = j.extras ?? {};
  const te = j.te ? {
    text: j.te.text, options: j.te.options ?? [], passage: j.te.extras?.passage, assertion: j.te.extras?.assertion, reason: j.te.extras?.reason, matchPairs: j.te.extras?.pairs, explanation: j.explanation_te || undefined,
  } : undefined;
  return {
    id: j.id, type: j.type as QuestionType, categoryId: catIdOf(j.category_id),
    subject: j.draft_subcategory ?? GENERAL, difficulty: j.draft_level as Level,
    published: { subject: j.pub_subcategory ?? GENERAL, difficulty: j.pub_level as Level },
    te, text: j.text, passage: x.passage, imageDataUrl: x.image_url, imageAlt: x.image_alt, assertion: x.assertion, reason: x.reason,
    matchPairs: x.pairs, options: j.options ?? [], correct: j.correct ?? [], explanation: j.explanation ?? '',
    createdAt: j.created_at, quizPools: j.quiz_pools ?? [], premium: !!j.is_premium, todaySince: j.today_since ?? undefined,
  };
}

function toUser(u: Row): User {
  return {
    id: u.id, name: u.full_name, email: u.email ?? '', role: u.role, status: u.status, trialEndsAt: u.trial_ends_at,
    privileged: u.is_privileged || undefined, loginId: u.login_id ?? undefined, city: u.city ?? '—',
    phone: u.phone ?? undefined, targetExam: u.target_exam ?? undefined,
    joinedAt: (u.created_at ?? '').slice(0, 10), lastActiveAt: u.last_active_at ?? u.created_at,
  };
}

function toAttempts(rows: Row[], answers: Row[]): Attempt[] {
  const byAttempt = new Map<string, Row[]>();
  for (const a of answers) byAttempt.set(a.attempt_id, [...(byAttempt.get(a.attempt_id) ?? []), a]);
  return rows.filter((a) => a.status !== 'in_progress').map((a) => {
    const mine = byAttempt.get(a.id) ?? [];
    return {
      id: a.id, userId: a.user_id, testId: a.test_id, startedAt: a.started_at, submittedAt: a.submitted_at ?? a.started_at,
      answers: Object.fromEntries(mine.filter((x) => x.selected_option_ids?.length).map((x) => [x.question_id, x.selected_option_ids])),
      marked: mine.filter((x) => x.marked_for_review).map((x) => x.question_id),
      timeTakenSec: a.time_taken_sec ?? 0, autoSubmitted: a.status === 'auto_submitted', language: a.language,
      questionIds: mine.length ? mine.map((x) => x.question_id) : undefined,
      marks: a.max_score === null || a.max_score === undefined ? undefined
        : { score: Number(a.score), maxScore: Number(a.max_score), correct: a.correct_count ?? 0, incorrect: a.incorrect_count ?? 0 },
    };
  });
}

const toTransaction = (p: Row): Transaction => ({
  id: p.id, userId: p.user_id, testId: p.test_id, amount: p.amount_inr, method: (p.method ?? 'upi') as Transaction['method'],
  status: p.status, createdAt: p.created_at, reference: p.provider_payment_id ?? p.provider_order_id ?? p.id.slice(0, 8),
});
const toPurchase = (p: Row, payments: Row[]): Purchase => ({
  id: `${p.user_id}:${p.test_id}`, userId: p.user_id, testId: p.test_id, kind: 'test',
  amount: payments.find((x) => x.id === p.payment_id)?.amount_inr ?? 0, createdAt: p.created_at, transactionId: p.payment_id ?? '',
});
const toReport = (r: Row): QuestionReport => ({
  id: r.id, userId: r.user_id, questionId: r.question_id, testId: r.test_id ?? undefined, reason: r.reason, note: r.note, status: r.status, createdAt: r.created_at,
});
const toBookmark = (b: Row): Bookmark => ({ userId: b.user_id, questionId: b.question_id, createdAt: b.created_at });

/** Merge questions into the store, keeping answers we already have (quiz pools, reviews). */
function mergeQuestions(have: Question[], incoming: Question[]): Question[] {
  const map = new Map(have.map((q) => [q.id, q]));
  for (const q of incoming) {
    const old = map.get(q.id);
    map.set(q.id, old ? {
      ...old, ...q,
      correct: q.correct.length ? q.correct : old.correct,
      explanation: q.explanation || old.explanation,
      quizPools: q.quizPools?.length ? q.quizPools : old.quizPools,
    } : q);
  }
  return [...map.values()];
}

// ------------------------------------------------------------------ loading
let applying = false;
/** Put database data into the store without sending it back. */
function apply(fn: (d: DbState) => DbState) {
  applying = true;
  try { db.write(fn); } finally { applying = false; }
}

async function loadPublic() {
  const sb = supabase();
  const [settings, cats, subs, tests, links, stats, langs] = await Promise.all([
    sb.from('settings').select('*').maybeSingle(),
    all('categories', '*', (q) => q.order('sort_order')),
    all('subcategories'),
    all('tests', '*', (q) => q.order('created_at', { ascending: false })),
    all('test_questions', 'test_id, question_id, position'),
    sb.rpc('site_stats'),
    sb.rpc('test_language_counts'),
  ]);
  langBy.clear();
  // Without migration 0019 the counts are missing: the language saved with the test is used instead.
  for (const l of (langs.error ? [] : langs.data ?? []) as Row[]) langBy.set(l.test_id, { en: l.en, te: l.te });
  const categories = toCategories(cats, subs);
  const qidsOf = (tid: string) => links.filter((l) => l.test_id === tid).sort((a, b) => a.position - b.position).map((l) => l.question_id);
  apply((d) => ({
    ...d,
    settings: settings.data ? toSettings(settings.data, d.settings) : d.settings,
    categories,
    tests: tests.map((t) => toTest(t, qidsOf(t.id), d.tests.find((x) => x.id === t.id)?.attempts ?? 0)),
    // Public counts (home and About pages). Admin screens count from the full data instead.
    analytics: { ...d.analytics, userGrowth: [{ month: '', value: Number((stats.data as Row | null)?.students ?? 0) }] },
  }));
  await loadQuizPools();
}

/** Whether each quiz's questions have loaded, and the database's own message if loading failed. */
export interface QuizPoolState { loaded: boolean; error: string | null }
const poolState: Record<QuizPool, QuizPoolState> = {
  today: { loaded: false, error: null }, quiz: { loaded: false, error: null }, kids: { loaded: false, error: null },
};

/** Premium questions each quiz is holding back from this visitor. */
let locked: Record<QuizPool, number> = { today: 0, quiz: 0, kids: 0 };

async function loadQuizPools() {
  const sb = supabase();
  const lockedNow = sb.rpc('quiz_locked');
  const pools = await Promise.all((['today', 'quiz', 'kids'] as QuizPool[]).map(async (p) => {
    try {
      const r = await sb.rpc('quiz_pool', { p_pool: p });
      if (r.error) throw new Error(r.error.message);
      poolState[p] = { loaded: true, error: null };
      return ((r.data ?? []) as Row[]).map(fromJson);
    } catch (e) {
      const message = (e as Error).message || 'unknown error';
      console.error(`[data] quiz_pool('${p}') failed:`, message);
      poolState[p] = { loaded: true, error: message };
      return [] as Question[];
    }
  }));
  const lk = await lockedNow;
  locked = lk.error ? { today: 0, quiz: 0, kids: 0 } : (lk.data as Record<QuizPool, number>);
  // A question answered in Today's quiz drops out of the 'today' pool for this student.
  const today = new Set(pools[0].map((q) => q.id));
  apply((d) => ({
    ...d,
    questions: mergeQuestions(d.questions, pools.flat()).map((q) => (q.quizPools?.includes('today') && !today.has(q.id) && !poolState.today.error
      ? { ...q, quizPools: q.quizPools.filter((p) => p !== 'today') } : q)),
  }));
}

async function loadStudent(userId: string) {
  const sb = supabase();
  const [attempts, answers, bookmarks, reports, purchases, payments, papers, quizAnswers] = await Promise.all([
    all('attempts', '*', (q) => q.eq('user_id', userId)),
    all('attempt_answers', 'attempt_id, question_id, selected_option_ids, marked_for_review'),
    all('bookmarks', '*', (q) => q.eq('user_id', userId)),
    all('question_reports', '*', (q) => q.eq('user_id', userId)),
    all('purchases', '*', (q) => q.eq('user_id', userId)),
    all('payments', '*', (q) => q.eq('user_id', userId)),
    sb.rpc('my_papers'),
    all('quiz_answers', '*', (q) => q.eq('user_id', userId)),
  ]);
  const paperQs = ((papers.data ?? []) as Row[]).map(fromJson);
  apply((d) => ({
    ...d,
    attempts: toAttempts(attempts, answers),
    bookmarks: bookmarks.map(toBookmark),
    reports: reports.map(toReport),
    purchases: purchases.map((p) => toPurchase(p, payments)),
    transactions: payments.map(toTransaction),
    questions: mergeQuestions(d.questions, paperQs),
    quizAnswers: quizAnswers.map((a) => ({ userId: a.user_id, questionId: a.question_id, pool: a.pool, correct: a.is_correct, at: a.answered_at })),
  }));
  await loadQuizPools();
}

async function loadAdmin() {
  const sb = supabase();
  const [qs, opts, keys, qtr, otr, users, attempts, answers, payments, purchases, reports] = await Promise.all([
    all('questions', '*', (q) => q.order('created_at')),
    all('question_options', 'id, question_id, position, text'),
    all('question_keys'),
    all('question_translations'),
    all('option_translations'),
    sb.rpc('admin_users'),
    all('attempts'),
    all('attempt_answers', 'attempt_id, question_id, selected_option_ids, marked_for_review'),
    all('payments'),
    all('purchases'),
    all('question_reports', '*', (q) => q.order('created_at', { ascending: false })),
  ]);
  const subName = new Map<string, string>();
  for (const c of db.read().categories) for (const s of c.subcategories) subName.set(s.id, s.name);
  const optsBy = new Map<string, Row[]>();
  for (const o of opts) optsBy.set(o.question_id, [...(optsBy.get(o.question_id) ?? []), o]);
  const keyBy = new Map(keys.map((k) => [k.question_id, k]));
  const trBy = new Map(qtr.filter((t) => t.lang === 'te').map((t) => [t.question_id, t]));
  const otrBy = new Map(otr.filter((t) => t.lang === 'te').map((t) => [t.option_id, t.text]));
  const questions: Question[] = qs.map((q) => {
    const o = (optsBy.get(q.id) ?? []).sort((a, b) => a.position - b.position);
    const t = trBy.get(q.id);
    return fromJson({
      ...q,
      draft_subcategory: q.draft_subcategory_id ? subName.get(q.draft_subcategory_id) : null,
      pub_subcategory: q.pub_subcategory_id ? subName.get(q.pub_subcategory_id) : null,
      options: o.map((x) => ({ id: x.id, text: x.text })),
      te: t ? { text: t.text, extras: t.extras, options: o.map((x) => otrBy.get(x.id) ?? '') } : null,
      correct: keyBy.get(q.id)?.correct_option_ids ?? [], explanation: keyBy.get(q.id)?.explanation ?? '', explanation_te: keyBy.get(q.id)?.explanation_te ?? '',
    });
  });
  const allAttempts = toAttempts(attempts, answers);
  const counts = new Map<string, number>();
  for (const a of allAttempts) counts.set(a.testId, (counts.get(a.testId) ?? 0) + 1);
  apply((d) => ({
    ...d,
    questions,
    // If the list can't be read, keep at least the signed-in admin (never sign them out by accident).
    users: users.error ? d.users : ((users.data ?? []) as Row[]).map(toUser),
    attempts: allAttempts,
    transactions: payments.map(toTransaction),
    purchases: purchases.map((p) => toPurchase(p, payments)),
    reports: reports.map(toReport),
    tests: d.tests.map((t) => ({ ...t, attempts: counts.get(t.id) ?? 0 })),
  }));
  if (users.error) notify('Couldn’t load the user list', users.error.message);
}

/** Read everything again from the database (after a refused save, or on request). */
async function reload() {
  const me = db.read().users.find((u) => u.id === db.read().sessionUserId) ?? null;
  await loadPublic();
  if (me?.role === 'admin') await loadAdmin();
  else if (me) await loadStudent(me.id);
  loadedAt = Date.now();
}

let loadedAt = 0;
let loadedFor: string | null | undefined;
let loading: Promise<void> | null = null;

async function loadFor(user: User | null) {
  if (user?.status === 'suspended') user = null;   // refused at log-in anyway; load nothing personal
  const key = user ? `${user.id}:${user.role}` : null;
  if (key === loadedFor) return;
  loadedFor = key;
  try {
    await loadPublic();
    if (user?.role === 'admin') await loadAdmin();
    else if (user) await loadStudent(user.id);
    else apply((d) => ({ ...d, attempts: [], bookmarks: [], reports: [], purchases: [], transactions: [], quizAnswers: [] }));
    loadedAt = Date.now();
    log('loaded for', user ? `${user.name} (${user.role})` : 'visitor');
  } catch (e) {
    console.error('[data] load failed', e);
    loadedFor = undefined;
    // A quiz that never got its turn to load shows this error instead of waiting forever.
    for (const p of Object.keys(poolState) as QuizPool[]) if (!poolState[p].loaded) poolState[p] = { loaded: true, error: (e as Error).message };
    notify('Couldn’t load the latest data', (e as Error).message);
  } finally {
    apply((d) => ({ ...d, loaded: true }));
  }
}

// ------------------------------------------------------------------ pushing changes
const changed = <T>(a: T, b: T) => a !== b && JSON.stringify(a) !== JSON.stringify(b);
function diff<T>(prev: T[], next: T[], key: (x: T) => string) {
  const before = new Map(prev.map((x) => [key(x), x]));
  const after = new Map(next.map((x) => [key(x), x]));
  return {
    upserts: next.filter((x) => { const o = before.get(key(x)); return !o || changed(o, x); }),
    removed: prev.filter((x) => !after.has(key(x))),
  };
}

function settingsRow(s: PlatformSettings) {
  return {
    id: true, platform_name: s.platformName, support_email: s.supportEmail || null, trial_days: s.trialDays,
    paid_test_price: s.paidTestPrice, premium_mock_price: s.premiumMockPrice, show_explanations: s.showExplanations,
    registrations_open: s.allowRegistrations, maintenance_mode: s.maintenanceMode, show_leaderboards: s.showLeaderboards,
    instagram_url: s.instagramUrl || null, whatsapp_url: s.whatsappUrl || null, facebook_url: s.facebookUrl || null,
    updated_at: new Date().toISOString(),
  };
}

function categoryRow(c: Category) {
  const id = catDb(c.id);
  if (!slugs.has(id)) slugs.set(id, c.id === KIDS_CATEGORY_ID ? 'kids' : `${slugify(c.name)}-${id.slice(0, 6)}`);
  return { id, slug: slugs.get(id)!, name: c.name, description: c.description ?? '', icon: c.icon, sort_order: c.order, image_url: c.imageDataUrl ?? null };
}

/** The subcategory id a question's subject name points at ("General" = none). */
function subjectToSubId(state: DbState, categoryId: string, subject: string) {
  if (!subject || subject === GENERAL) return null;
  const sub = state.categories.find((c) => c.id === categoryId)?.subcategories.find((s) => s.name === subject);
  return sub ? subDb(categoryId, sub.id) : null;
}

function questionRows(state: DbState, q: Question) {
  const id = qDb(q.id);
  const extras: Row = {};
  if (q.passage) extras.passage = q.passage;
  if (q.imageDataUrl) extras.image_url = q.imageDataUrl;
  if (q.imageAlt) extras.image_alt = q.imageAlt;
  if (q.assertion) extras.assertion = q.assertion;
  if (q.reason) extras.reason = q.reason;
  if (q.matchPairs?.length) extras.pairs = q.matchPairs;
  const options = q.options.map((o, i) => ({ id: dbOptionId(q.id, o.id), question_id: id, position: i, text: o.text }));
  return {
    question: {
      id, category_id: catDb(q.categoryId), type: q.type, text: q.text, extras,
      draft_subcategory_id: subjectToSubId(state, q.categoryId, q.subject), draft_level: q.difficulty,
      pub_subcategory_id: subjectToSubId(state, q.categoryId, q.published.subject), pub_level: q.published.difficulty,
      quiz_pools: q.quizPools ?? [], is_premium: !!q.premium, created_at: q.createdAt,
    },
    options,
    key: { question_id: id, correct_option_ids: q.correct.map((c) => dbOptionId(q.id, c)), explanation: q.explanation ?? '', explanation_te: q.te?.text ? q.te.explanation ?? '' : '' },
    te: q.te?.text ? {
      question: { question_id: id, lang: 'te', text: q.te.text, extras: { ...(q.te.passage ? { passage: q.te.passage } : {}), ...(q.te.assertion ? { assertion: q.te.assertion } : {}), ...(q.te.reason ? { reason: q.te.reason } : {}), ...(q.te.matchPairs?.length ? { pairs: q.te.matchPairs } : {}) } },
      options: options.map((o, i) => ({ option_id: o.id, lang: 'te', text: q.te!.options[i] ?? '' })).filter((o) => o.text),
    } : null,
  };
}

/** Whether tests.language exists (0018_test_language.sql). Without it, tests save exactly as before. */
let testLanguageColumn: boolean | null = null;
async function hasTestLanguage() {
  if (testLanguageColumn === null) testLanguageColumn = !(await supabase().from('tests').select('language').limit(1)).error;
  return testLanguageColumn;
}
function testRow(t: Test, language?: string) {
  return {
    ...(language ? { language } : {}),
    id: tDb(t.id), category_id: catDb(t.categoryId), kind: t.kind ?? 'standard', title: t.title, description: t.description ?? '',
    marks_per_question: t.marksPerQuestion, price_inr: t.price, status: t.status, featured: t.featured, instructions: t.instructions ?? [],
    subject: t.subject || GENERAL, difficulty: t.difficulty, rating: t.rating ?? 0, created_at: t.createdAt,
  };
}

async function pushAdmin(prev: DbState, next: DbState) {
  const sb = supabase();
  if (changed(prev.settings, next.settings)) check(await sb.from('settings').update(settingsRow(next.settings)).eq('id', true), 'save settings');

  const cats = diff(prev.categories, next.categories, (c) => c.id);
  if (cats.upserts.length) {
    check(await sb.from('categories').upsert(cats.upserts.map(categoryRow)), 'save categories');
    for (const c of cats.upserts) {
      const old = prev.categories.find((x) => x.id === c.id);
      const subs = diff(old?.subcategories ?? [], c.subcategories, (s) => s.id);
      if (subs.removed.length) check(await sb.from('subcategories').delete().in('id', subs.removed.map((s) => subDb(c.id, s.id))), 'delete subcategories');
      if (subs.upserts.length || old?.subcategories.map((s) => s.id).join() !== c.subcategories.map((s) => s.id).join()) {
        check(await sb.from('subcategories').upsert(c.subcategories.map((s, i) => ({ id: subDb(c.id, s.id), category_id: catDb(c.id), name: s.name, sort_order: i + 1 }))), 'save subcategories');
      }
    }
  }

  const qs = diff(prev.questions, next.questions, (q) => q.id);
  if (qs.upserts.length) {
    // Each batch is one transaction: question, options, answer key and Telugu together, checked by the server.
    // A whole paper normally fits in one; only papers with many pictures are split.
    let batch: Row[] = []; let size = 0;
    const send = async () => { if (batch.length) check(await sb.rpc('admin_save_questions', { p_rows: batch }), 'save questions'); batch = []; size = 0; };
    for (const q of qs.upserts) {
      const row = questionRows(next, q); const n = JSON.stringify(row).length;
      if (size + n > 3_000_000) await send();
      batch.push(row); size += n;
    }
    await send();
  }

  const ts = diff(prev.tests, next.tests, (t) => t.id);
  if (ts.upserts.length) {
    const langOn = await hasTestLanguage();
    check(await sb.from('tests').upsert(ts.upserts.map((t) => testRow(t, langOn ? testLanguage(t, next.questions) : undefined))), 'save tests');
    for (const t of ts.upserts) {
      const old = prev.tests.find((x) => x.id === t.id);
      if (old && old.questionIds.join() === t.questionIds.join()) continue;
      check(await sb.rpc('admin_set_test_questions', { p_test: tDb(t.id), p_questions: t.questionIds.map(qDb) }), 'save test questions');
    }
  }
  // A test's language follows its questions: save it again when a question's language changes.
  if ((qs.upserts.length || ts.upserts.length) && await hasTestLanguage()) {
    for (const t of next.tests) {
      const lang = testLanguage(t, next.questions);
      const before = prev.tests.find((x) => x.id === t.id);
      if (before && lang !== testLanguage(before, prev.questions)) {
        check(await sb.from('tests').update({ language: lang }).eq('id', tDb(t.id)), 'save test language');
      }
    }
  }
  // Deletes last, children first.
  if (ts.removed.length) check(await sb.from('tests').delete().in('id', ts.removed.map((t) => tDb(t.id))), 'delete tests');
  if (qs.removed.length) check(await sb.from('questions').delete().in('id', qs.removed.map((q) => qDb(q.id))), 'delete questions');
  if (cats.removed.length) check(await sb.from('categories').delete().in('id', cats.removed.map((c) => catDb(c.id))), 'delete categories');

  // People: status, role, trial, details. (New people arrive through sign-up, not from here.)
  for (const u of next.users) {
    const old = prev.users.find((x) => x.id === u.id);
    if (!old || !changed(old, u)) continue;
    const patch: Row = {};
    if (old.status !== u.status) patch.status = u.status;
    if (old.role !== u.role) patch.role = u.role;
    if (old.trialEndsAt !== u.trialEndsAt) patch.trial_ends_at = u.trialEndsAt;
    Object.assign(patch, profilePatch(old, u));
    if (Object.keys(patch).length) check(await sb.from('profiles').update(patch).eq('id', u.id), 'save user');
  }

  const reps = diff(prev.reports, next.reports, (r) => r.id);
  for (const r of reps.upserts) {
    if (prev.reports.some((x) => x.id === r.id)) {
      check(await sb.from('question_reports').update({ status: r.status, resolved_at: r.status === 'resolved' ? new Date().toISOString() : null, resolved_by: next.sessionUserId }).eq('id', dbId('r', r.id)), 'save report');
    }
  }
}

function profilePatch(old: User, u: User): Row {
  const p: Row = {};
  if (old.name !== u.name) p.full_name = u.name;
  if (old.city !== u.city) p.city = u.city && u.city !== '—' ? u.city : null;
  if (old.phone !== u.phone) p.phone = u.phone || null;
  if (old.targetExam !== u.targetExam) p.target_exam = u.targetExam || null;
  return p;
}

/** What anyone signed in may change: their own profile, bookmarks and reports. */
async function pushOwn(prev: DbState, next: DbState) {
  const sb = supabase();
  const me = next.sessionUserId;
  if (!me) return;
  const oldMe = prev.users.find((u) => u.id === me);
  const newMe = next.users.find((u) => u.id === me);
  if (oldMe && newMe && prev.sessionUserId === me) {
    const patch = profilePatch(oldMe, newMe);
    if (Object.keys(patch).length) check(await sb.from('profiles').update(patch).eq('id', me), 'save your profile');
  }
  const bm = diff(prev.bookmarks.filter((b) => b.userId === me), next.bookmarks.filter((b) => b.userId === me), (b) => b.questionId);
  if (bm.upserts.length) check(await sb.from('bookmarks').upsert(bm.upserts.map((b) => ({ user_id: me, question_id: qDb(b.questionId) }))), 'save bookmark');
  if (bm.removed.length) check(await sb.from('bookmarks').delete().eq('user_id', me).in('question_id', bm.removed.map((b) => qDb(b.questionId))), 'remove bookmark');
  const newReports = next.reports.filter((r) => r.userId === me && !prev.reports.some((x) => x.id === r.id));
  if (newReports.length) {
    check(await sb.from('question_reports').insert(newReports.map((r) => ({
      id: dbId('r', r.id), user_id: me, question_id: qDb(r.questionId), test_id: r.testId ? tDb(r.testId) : null, reason: r.reason, note: r.note,
    }))), 'send report');
  }
}

let queue: Promise<void> = Promise.resolve();
/** Set while live.save() writes: it reports the outcome itself, so no toast here. */
let waiting: ((p: Promise<void>) => void) | null = null;

function onWrite(prev: DbState, next: DbState) {
  if (applying) return;
  // Signing in or out: load that person's data.
  if (prev.sessionUserId !== next.sessionUserId || (next.sessionUserId && prev.users.find((u) => u.id === next.sessionUserId)?.role !== next.users.find((u) => u.id === next.sessionUserId)?.role)) {
    const user = next.users.find((u) => u.id === next.sessionUserId) ?? null;
    loading = loadFor(user);
    return;
  }
  const me = next.users.find((u) => u.id === next.sessionUserId);
  if (!me) return;
  const run = queue.then(async () => {
    if (me.role === 'admin') await pushAdmin(prev, next);
    await pushOwn(prev, next);
  });
  if (waiting) waiting(run);
  queue = run.catch((e) => { console.error('[data] save failed', e); });
  if (!waiting) run.catch((e) => notify('Not saved to the database', friendly(e).message));
}

// ------------------------------------------------------------------ calls the services make
export const live = {
  /** Start: load what everyone sees, and follow sign-ins from now on. */
  start() {
    db.onWrite(onWrite);
    loading = loadFor(null);
  },
  /** Resolves when the current load is done. */
  ready: () => loading ?? Promise.resolve(),
  /** Today's quiz / Quiz / Kids quiz: loaded yet, and the error if the database refused. */
  quizPoolState: (pool: QuizPool): QuizPoolState => poolState[pool],
  /** Re-render screens after data that isn't in the store changed (e.g. a leaderboard arrived). */
  refresh: () => apply((d) => ({ ...d })),
  /** Wait until every pending save has been tried. */
  flushed: () => queue,
  /** Premium questions a quiz is holding back from this visitor (0 with access). */
  lockedPremium: (pool: QuizPool) => locked[pool] ?? 0,
  /** Bring the screen in step with something the database has already done (nothing is sent). */
  local: (fn: (d: DbState) => DbState) => apply(fn),
  /** Read everything again from the database. */
  async refetch() { await queue; await reload(); },
  /** For screens that must show what others just did (reports, counts): reads again if the data is older than 5 seconds. */
  async refetchIfOld() { if (loadedAt && Date.now() - loadedAt > 5_000) await live.refetch().catch(() => { /* offline: keep what is on screen */ }); },

  /**
   * Change the store and wait for the database. If the database refuses, the screen goes back to what
   * the database holds and the caller gets the reason, so "saved" is only ever shown for a real save.
   */
  async save(updater: (d: DbState) => DbState): Promise<void> {
    let run: Promise<void> = Promise.resolve();
    waiting = (p) => { run = p; };
    try { db.write(updater); } finally { waiting = null; }
    try { await run; }
    catch (e) {
      await queue;
      await reload().catch(() => { /* offline: the message below says so */ });
      throw friendly(e);
    }
  },

  /** Publish or unpublish a test. Nothing changes on screen until the database has confirmed. */
  async setTestStatus(testId: string, status: Test['status']): Promise<void> {
    await queue;
    const r = await supabase().rpc('admin_set_test_status', { p_test: tDb(testId), p_status: status });
    if (r.error) throw friendly(r.error);
    apply((d) => ({ ...d, tests: d.tests.map((t) => (t.id === testId ? { ...t, status: r.data as Test['status'] } : t)) }));
  },

  /** Changes made to questions, newest first (admins only). */
  async questionHistory(ids: string[]): Promise<{ questionId: string; at: string; by: string | null; changed: string[] }[]> {
    if (!ids.length) return [];
    const r = await supabase().from('audit_log').select('entity_id, created_at, actor_id, detail').eq('action', 'question.update').in('entity_id', ids.map(qDb)).order('created_at', { ascending: false }).limit(500);
    if (r.error) return [];
    return (r.data as Row[]).map((x) => ({ questionId: x.entity_id, at: x.created_at, by: x.actor_id, changed: x.detail?.changed ?? [] }));
  },

  /**
   * Start a test: the server fixes the questions (and their answers) for this sitting and returns them
   * without answers. Edits made by an admin from now on only affect the next start.
   */
  async startPaper(testId: string, lang: Lang): Promise<{ sittingId?: string; startMs: number; questions: Question[] }> {
    const r = await supabase().rpc('start_paper', { p_test: tDb(testId), p_lang: lang });
    if (r.error) {
      if (r.error.message.includes('language_unavailable')) throw new Error('This test isn’t available in that language yet.');
      if (r.error.message.includes('no_access')) throw new Error('You don’t have access to this test any more.');
      if (r.error.code !== 'PGRST202') throw friendly(r.error);
      // Migration 0019 not run yet: take the test the way it worked before.
      await live.loadPaper(testId);
      const s = db.read(); const t = s.tests.find((x) => x.id === testId);
      const questions = (t?.questionIds ?? []).map((id) => s.questions.find((q) => q.id === id)).filter((q): q is Question => !!q && inLanguage(q, lang));
      if (!questions.length) throw new Error('This test isn’t available in that language yet.');
      return { startMs: Date.now(), questions };
    }
    const j = r.data as Row;
    return { sittingId: j.sitting_id, startMs: Date.now(), questions: (j.questions as Row[]).map(fromJson) };
  },
  /** The same questions again after a refresh; null if that test was already handed in. */
  async resumePaper(sittingId: string): Promise<Question[] | null> {
    const r = await supabase().rpc('resume_paper', { p_sitting: sittingId });
    if (r.error) throw friendly(r.error);
    const j = r.data as Row | null;
    return j && !j.done ? (j.questions as Row[]).map(fromJson) : null;
  },
  /** A finished attempt's questions as they were when it was taken. */
  async loadAttemptPaper(attemptId: string): Promise<void> {
    const a = db.read().attempts.find((x) => x.id === attemptId);
    if (!a || a.paper) return;
    const r = await supabase().rpc('attempt_paper', { p_attempt: attemptId });
    if (r.error || !r.data) return;   // taken before 0019: the current questions are shown
    const paper = (r.data as Row[]).map(fromJson);
    apply((d) => ({ ...d, attempts: d.attempts.map((x) => (x.id === attemptId ? { ...x, paper } : x)) }));
  },

  /** The questions of a test the signed-in student may take (without answers). */
  async loadPaper(testId: string): Promise<boolean> {
    const r = await supabase().rpc('test_paper', { p_test: tDb(testId) });
    if (r.error) { log('paper not available:', r.error.message); return false; }
    apply((d) => ({ ...d, questions: mergeQuestions(d.questions, ((r.data ?? []) as Row[]).map(fromJson)) }));
    return true;
  },

  /** Send a finished test; the server marks it. Returns the saved attempt (database id). */
  async recordAttempt(a: Omit<Attempt, 'id' | 'submittedAt'>): Promise<Attempt> {
    const answers = Object.fromEntries(Object.entries(a.answers).map(([qid, sel]) => [qDb(qid), sel.map((o) => dbOptionId(qid, o))]));
    const r = await supabase().rpc('record_attempt', {
      p_test: tDb(a.testId), p_answers: answers, p_marked: a.marked.map(qDb), p_started: a.startedAt,
      p_time_taken: a.timeTakenSec, p_auto: a.autoSubmitted, p_lang: a.language ?? 'en', ...(a.sittingId ? { p_sitting: a.sittingId } : {}),
    });
    if (r.error) throw new Error(r.error.message.includes('no_access') ? 'Your access to this test has ended, so the answers weren’t saved.' : `Couldn’t save your answers: ${r.error.message}`);
    const res = r.data as { attempt_id: string; submitted_at: string; score: number; max_score?: number; correct_count?: number; incorrect_count?: number; review: { question_id: string; correct: string[]; explanation: string; explanation_te?: string }[] };
    const keys = new Map(res.review.map((x) => [x.question_id, x]));
    const teWith = (q: Question) => (q.te && keys.get(q.id)?.explanation_te ? { te: { ...q.te, explanation: keys.get(q.id)!.explanation_te } } : {});
    const attempt: Attempt = { ...a, answers: Object.fromEntries(Object.entries(a.answers).map(([qid, sel]) => [qDb(qid), sel.map((o) => dbOptionId(qid, o))])), marked: a.marked.map(qDb), id: res.attempt_id, submittedAt: res.submitted_at,
      questionIds: res.review.map((x) => x.question_id),
      marks: res.max_score === undefined ? undefined : { score: Number(res.score), maxScore: Number(res.max_score), correct: res.correct_count ?? 0, incorrect: res.incorrect_count ?? 0 },
      paper: a.paper?.map((q) => ({ ...q, ...teWith(q), correct: keys.get(q.id)?.correct ?? [], explanation: keys.get(q.id)?.explanation ?? '' })) };
    apply((d) => ({
      ...d,
      attempts: [attempt, ...d.attempts.filter((x) => x.id !== attempt.id)],
      tests: d.tests.map((t) => (t.id === a.testId ? { ...t, attempts: t.attempts + 1 } : t)),
      // Revision and bookmarks read the question list; an admin's list already holds the current answers.
      questions: d.users.find((u) => u.id === d.sessionUserId)?.role === 'admin' ? d.questions
        : mergeQuestions(d.questions, attempt.paper ?? []).map((q) => { const k = keys.get(q.id); return k ? { ...q, ...teWith(q), correct: k.correct, explanation: k.explanation || q.explanation } : q; }),
    }));
    return attempt;
  },

  /** A payment the server has confirmed: show the test as bought straight away. */
  purchased(txn: Transaction, purchase: Purchase) {
    apply((d) => ({
      ...d,
      transactions: [txn, ...d.transactions.filter((t) => t.id !== txn.id)],
      purchases: [purchase, ...d.purchases.filter((x) => !(x.userId === purchase.userId && x.testId === purchase.testId))],
    }));
  },

  /** A signed-in student answered a quiz question. */
  async quizAnswered(userId: string, rows: { questionId: string; pool: QuizPool; correct: boolean }[]) {
    if (!rows.length) return;
    const r = await supabase().from('quiz_answers').upsert(rows.map((x) => ({ user_id: userId, question_id: qDb(x.questionId), pool: x.pool, is_correct: x.correct })));
    if (r.error) console.warn('[data] quiz answers not saved:', r.error.message);
  },

  /** Best attempt per student for a test (other students' attempts aren't readable directly). */
  async leaderboard(testId: string) {
    const r = await supabase().rpc('leaderboard', { p_test: tDb(testId), p_limit: 50 });
    if (r.error) { console.warn('[data] leaderboard', r.error.message); return []; }
    return (r.data ?? []) as { rank: number; user_id: string; full_name: string; city: string | null; score: number; max_score: number; time_taken_sec: number; is_me: boolean }[];
  },
};
