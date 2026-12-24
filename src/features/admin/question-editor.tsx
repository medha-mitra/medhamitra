import { useRef, useState, type ReactNode } from 'react';
import { LuPlus, LuTrash2, LuEye, LuPencil, LuLanguages, LuCrown } from 'react-icons/lu';
import { GENERAL, type Lang, type Level, type Question, type QuestionType, type QuizPool, type TeluguText } from '@/types';
import { KIDS_CATEGORY_ID } from '@/data/defaults';
import { hasTelugu, inLanguage, isTeluguScript, langCounts } from '@/lib/lang';
import { LanguageButtons } from '@/components/language-buttons';
import { questionKey, savedWhere } from '@/lib/duplicates';
import { AR_OPTIONS, fixedOptionsFor } from '@/lib/question-types';
import { LEVELS, levelName } from '@/lib/sections';
import { subcategoryOptions } from './tag-pickers';
import { lookup, testService } from '@/services';
import { cn, OPTION_LETTERS } from '@/lib/utils';
import { Button, Checkbox, Field, Input, Modal, Select, Tabs, Textarea, useToast } from '@/components/ui';
import { OptionList, QuestionStem, questionTypeLabel } from '@/features/examination/question-view';
import { ImageUpload } from './shared';
import { POOL_NAMES, POOLS } from './question-details';
import { DestinationTiles, destinationName, inOrder, joinNames, type Destination } from './destinations';

export type QuestionDraft = Omit<Question, 'id' | 'createdAt' | 'published'> & { id?: string; published?: Question['published'] };

type QuestionLanguage = 'en' | 'bi' | 'te';
const AR = AR_OPTIONS;

/**
 * True/False and Assertion options are fixed. In the Telugu category (Telugu only) they are the Telugu
 * versions (నిజం / తప్పు …); everywhere else English. The option ids, and so the answer, stay the same.
 */
function withFixedLanguage(d: QuestionDraft, telugu = lookup.teluguOnly(d.categoryId)): QuestionDraft {
  const fixed = fixedOptionsFor(d.type, telugu ? 'te' : 'en');
  if (!fixed || d.options.length !== fixed.length || d.options.every((o, i) => o.text === fixed[i])) return d;
  return { ...d, options: d.options.map((o, i) => ({ ...o, text: fixed[i] })) };
}

/** True/False and Assertion options have fixed Telugu wording too: fill it in where it is missing. */
function withFixedTelugu(d: QuestionDraft): QuestionDraft {
  const fixed = fixedOptionsFor(d.type, 'te');
  if (!d.te || !fixed) return d;
  return { ...d, te: { ...d.te, options: d.options.map((_, i) => d.te!.options[i]?.trim() || fixed[i] || '') } };
}

export function blankQuestion(categoryId = lookup.mixedCategoryId()): QuestionDraft {
  return {
    type: 'single', categoryId, subject: GENERAL, difficulty: 'general', text: '',
    options: ['a', 'b', 'c', 'd'].map((id) => ({ id, text: '' })), correct: [], explanation: '',
  };
}

function reshape(q: QuestionDraft, type: QuestionType): QuestionDraft {
  const next: QuestionDraft = { ...q, type };
  if (type === 'truefalse') { next.options = [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }]; next.correct = q.correct.filter((c) => c === 'a' || c === 'b').slice(0, 1); }
  else if (type === 'assertion') { next.options = AR.map((t, i) => ({ id: 'abcd'[i], text: t })); next.assertion ??= ''; next.reason ??= ''; next.correct = q.correct.slice(0, 1); }
  else if (q.type === 'truefalse' || q.type === 'assertion') { next.options = ['a', 'b', 'c', 'd'].map((id) => ({ id, text: '' })); next.correct = []; }
  if (type !== 'multiple') next.correct = next.correct.slice(0, 1);
  if (type === 'match') next.matchPairs ??= [{ left: 'A. ', right: '1. ' }, { left: 'B. ', right: '2. ' }, { left: 'C. ', right: '3. ' }, { left: 'D. ', right: '4. ' }];
  if (type === 'passage') next.passage ??= '';
  return next;
}

/**
 * Quiz questions have no options to choose from: the quiz shows the question, then its answer.
 * The answer is kept as the one option, marked correct.
 */
function toAnswerOnly(q: QuestionDraft): QuestionDraft {
  if (q.options.length === 1) return { ...q, type: 'single' };
  const answer = q.options.find((o) => q.correct.includes(o.id))?.text ?? '';
  const k = q.options.findIndex((o) => q.correct.includes(o.id));
  return { ...q, type: 'single', options: [{ id: 'a', text: answer }], correct: answer ? ['a'] : [],
    te: q.te ? { ...q.te, options: [k >= 0 ? q.te.options[k] ?? '' : ''] } : q.te };
}
/**
 * A new question turned quiz-only: always Single answer, written as the question and its answer.
 * The answer carries over when it stands on its own (not a Match code or an Assertion option).
 */
function toQuizOnly(q: QuestionDraft): QuestionDraft {
  if (q.options.length === 1) return q;
  const keeps = q.correct.length === 1 && q.type !== 'match' && q.type !== 'assertion';
  return { ...toAnswerOnly(keeps ? q : { ...q, correct: [] }), passage: undefined, assertion: undefined, reason: undefined, matchPairs: undefined };
}
/** Back to four options (a new question moved from a quiz to a test): the answer becomes option A. */
function fromAnswerOnly(q: QuestionDraft): QuestionDraft {
  if (q.options.length !== 1) return q;
  return { ...q, options: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: i === 0 ? q.options[0].text : '' })), correct: q.options[0].text.trim() ? ['a'] : [],
    te: q.te ? { ...q.te, options: [q.te.options[0] ?? '', '', '', ''] } : q.te };
}

/** "Question and answer" questions have one option, the answer. Returns its index, or -1 for any other question. */
export const quizAnswerAt = (q: Pick<QuestionDraft, 'options'>): number => (q.options.length === 1 ? 0 : -1);

/** answerAt: the option that is the answer, for quiz questions edited as question and answer (-1 otherwise). */
function validate(q: QuestionDraft, answerAt = q.options.length === 1 ? 0 : -1) {
  const e: Record<string, string> = {};
  if (answerAt >= 0) {
    if (q.text.trim().length < 3) e.text = 'Write the question.';
    if (!q.options[answerAt]?.text.trim() || !q.correct.length) e.correct = 'Write the answer shown after the question.';
    if (q.te?.text.trim() && !q.te.options[answerAt]?.trim()) e.te = 'Add the answer in Telugu too, or clear the Telugu question to leave this question English only.';
    return e;
  }
  if (q.text.trim().length < 8) e.text = 'Write the question (at least 8 characters).';
  if (q.type === 'passage' && (q.passage ?? '').trim().length < 40) e.passage = 'Add the passage students will read (at least 40 characters).';
  if (q.type === 'image' && !q.imageDataUrl) e.image = 'Image-based questions need an image.';
  if (q.type === 'assertion' && (!(q.assertion ?? '').trim() || !(q.reason ?? '').trim())) e.assertion = 'Fill in both the assertion and the reason.';
  if (q.options.some((o) => !o.text.trim())) e.options = 'Every option needs text. Remove options you don’t need.';
  if (q.correct.length === 0) e.correct = q.type === 'multiple' ? 'Mark at least one correct option.' : 'Mark the correct option.';
  const texts = q.options.map((o) => o.text.trim().toLowerCase());
  if (!e.options && new Set(texts).size !== texts.length) e.options = 'Two options are the same. Make each option different.';
  if (q.type === 'match' && !(q.matchPairs ?? []).some((m) => m.left.trim() && m.right.trim())) e.match = 'Fill in the two lists.';
  if (hasTelugu(q as Question) && !inLanguage(q, 'te')) e.te = `Finish the Telugu version (every option${q.type === 'passage' ? ' and the passage' : q.type === 'assertion' ? ', the assertion and the reason' : q.type === 'match' ? ' and both lists' : ''}), or clear the Telugu question to leave this question English only.`;
  return e;
}

export function QuestionEditor({ initial, onClose, onSaved, title, note, inTest = false }: {
  initial: QuestionDraft; onClose: () => void; onSaved?: (q: Question) => void;
  /** Heading and a line under it, when opened from a report or a test preview. */
  title?: string; note?: ReactNode;
  /** Opened from a test, which adds the new question itself. */
  inTest?: boolean;
}) {
  const toast = useToast();
  const isNew = !initial.id;
  const examCats = lookup.categories();
  /** The kinds of test a NEW question goes to; its quizzes are the question's own quizPools. */
  const [testDests, setTestDests] = useState<('category' | 'premium')[]>(['category']);
  const toCategory = testDests.includes('category');
  const toPremium = testDests.includes('premium');
  /**
   * The question's language: English only, English + Telugu (a Telugu version students can switch to),
   * or Telugu only (written in Telugu, no English). The Telugu category is always Telugu only.
   */
  const [langChoice, setLangChoiceState] = useState<QuestionLanguage>(() =>
    lookup.teluguOnly(initial.categoryId) || (!initial.te?.text?.trim() && !!initial.text.trim() && isTeluguScript(initial.text)) ? 'te'
      : initial.te?.text?.trim() ? 'bi' : 'en');
  const langRef = useRef(langChoice);
  const teluguNow = (d: QuestionDraft) => lookup.teluguOnly(d.categoryId) || langRef.current === 'te';
  const [q, setQRaw] = useState<QuestionDraft>(() => { return withFixedLanguage(initial, teluguNow(initial)); });
  // Every change goes through withFixedLanguage: True/False and Assertion options follow the question's language.
  const setQ = (u: QuestionDraft | ((d: QuestionDraft) => QuestionDraft)) => setQRaw((prev) => { const d = typeof u === 'function' ? u(prev) : u; return withFixedLanguage(d, teluguNow(d)); });
  const setLangChoice = (l: QuestionLanguage) => {
    langRef.current = l; setLangChoiceState(l);
    setQ((d) => {
      // Telugu only works in every category. Leaving it moves a question out of the Telugu category (always Telugu only).
      if (l !== 'te' && lookup.teluguOnly(d.categoryId)) { setTestId(''); return { ...d, categoryId: examCats.find((c) => !lookup.teluguOnly(c.id))?.id ?? d.categoryId, subject: GENERAL }; }
      return d;
    });
  };
  // Category tests: '' = question bank only. Premium: '' = start a new Premium mock (needs a name).
  const [testId, setTestId] = useState('');
  const [premiumId, setPremiumId] = useState('');
  const [mockName, setMockName] = useState('');
  const dests = inOrder([...testDests, ...(q.quizPools ?? [])]);
  /** Only a Premium mock: filed under Mixed Bag, like an uploaded premium paper. */
  const premiumOnly = dests.length === 1 && dests[0] === 'premium';
  const isQuizOnly = (list: Destination[]) => list.length > 0 && !list.includes('category') && !list.includes('premium');
  /** The options written before the question became quiz-only, given back if a test is ticked again. */
  const fullForm = useRef<QuestionDraft | null>(null);
  const toggleDest = (d: Destination) => {
    const next = inOrder(dests.includes(d) ? dests.filter((x) => x !== d) : [...dests, d]);
    const only = next.length === 1 ? next[0] : null;
    setTestDests(next.filter((x): x is 'category' | 'premium' => x === 'category' || x === 'premium'));
    if (d === 'category') setTestId('');
    if (d === 'premium') setPremiumId('');
    setErrors(({ where: _, ...rest }) => rest);
    if (isQuizOnly(next) && !isQuizOnly(dests)) fullForm.current = q.options.length > 1 ? q : null;
    setQ((x) => {
      // The same filing as Upload papers: only Premium goes under Mixed Bag, only Kids quiz under the Kids category.
      const mixed = lookup.mixedCategoryId();
      const categoryId = only === 'premium' ? mixed : only === 'kids' ? KIDS_CATEGORY_ID
        : next.length && x.categoryId === KIDS_CATEGORY_ID && dests.length === 1 && dests[0] === 'kids' ? mixed : x.categoryId;
      const moved = { ...x, quizPools: next.filter((p): p is QuizPool => p !== 'category' && p !== 'premium'), categoryId, subject: categoryId === x.categoryId ? x.subject : GENERAL };
      if (categoryId !== x.categoryId) setTestId('');
      // Only quizzes: the question and its answer. With a test: the usual options to choose from.
      if (isQuizOnly(next)) return toQuizOnly(moved);
      const f = fullForm.current;
      if (moved.options.length !== 1 || !next.length) return moved;
      if (!f) return fromAnswerOnly(moved);
      const sameAnswer = toQuizOnly(f).options[0].text === moved.options[0].text;
      const te = f.te && moved.te ? { ...f.te, text: moved.te.text } : moved.te ? fromAnswerOnly(moved).te : f.te;
      return sameAnswer ? { ...moved, te, type: f.type, options: f.options, correct: f.correct, passage: f.passage, assertion: f.assertion, reason: f.reason, matchPairs: f.matchPairs } : fromAnswerOnly(moved);
    });
  };
  const tests = lookup.allTests();
  const categoryTests = tests.filter((t) => t.kind !== 'premium' && t.categoryId === q.categoryId);
  const premiumMocks = tests.filter((t) => t.kind === 'premium');
  /** A new question that goes only into quizzes: Single answer, just the question and its answer. */
  const newQuizOnly = isNew && !inTest && isQuizOnly(dests);
  const typeChoices = Object.keys(questionTypeLabel) as QuestionType[];
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [previewLang, setPreviewLang] = useState<Lang>('en');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const cats = lookup.allCategories();
  const te: TeluguText = withFixedTelugu({ ...q, te: q.te ?? { text: '', options: q.options.map(() => '') } }).te!;
  // Telugu only (the Telugu category, or chosen): the question itself is written in Telugu; no separate translation.
  const teluguOnly = lookup.teluguOnly(q.categoryId) || langChoice === 'te';
  const setTe = (p: Partial<TeluguText>) => set({ te: { ...te, ...p } });
  const tagsChanged = !q.published || q.subject !== q.published.subject || q.difficulty !== q.published.difficulty;
  const fixedOptions = q.type === 'truefalse' || q.type === 'assertion';
  /**
   * A quiz question: just the question and its answer. New quiz questions and uploaded ones have one option;
   * older quiz questions that are in no test keep their other options saved, unseen and unchanged.
   */
  const answerAt = quizAnswerAt(q);
  const answerOnly = answerAt >= 0;
  const setAnswer = (text: string) => set({
    options: q.options.map((o, i) => (i === answerAt ? { ...o, text } : o)),
    correct: text.trim() ? [q.options[answerAt].id] : [],
  });
  const set = (p: Partial<QuestionDraft>) => setQ((s) => ({ ...s, ...p }));

  const toggleCorrect = (id: string) => set({ correct: q.type === 'multiple' ? (q.correct.includes(id) ? q.correct.filter((x) => x !== id) : [...q.correct, id]) : [id] });

  const save = async () => {
    if (saving) return;
    const final = withFixedTelugu({ ...q, te: !teluguOnly && langChoice === 'bi' && q.te?.text.trim() ? { ...q.te, options: q.options.map((_, i) => q.te!.options[i] ?? '') } : undefined });
    const e = validate(final, answerAt);
    if (!lookup.category(q.categoryId)) e.category = 'Choose a category.';
    else if (!subcategoryOptions(q.categoryId).includes(q.subject)) e.subject = 'That subcategory isn’t in this category. Choose another.';
    if (!teluguOnly && isTeluguScript(q.text)) e.text = 'This question is written in Telugu. Choose “Telugu only”, or write the English question here.';
    if (answerOnly && isNew && ((toCategory && testId) || toPremium)) e.correct = 'A test needs options to choose from. Pick another question type, or leave it out of the test.';
    if (teluguOnly && q.text.trim() && !isTeluguScript(q.text)) e.text = 'Telugu only: write the question in Telugu.';
    // The same question (text, options and answer) can't be added twice.
    const same = q.text.trim() ? lookup.questions().find((x) => x.id !== q.id && questionKey(x) === questionKey(q)) : undefined;
    if (same) e.text = `This question is already in the question bank, with the same options and answer: ${savedWhere(same, (id) => lookup.category(id)?.name).where}.`;
    if (isNew && toPremium && !premiumId && mockName.trim().length < 3) e.mock = 'Name the new Premium Preparation Mock (at least 3 characters), or pick an existing one.';
    if (isNew && !inTest && !dests.length) e.where = 'Choose at least one place for the question.';
    setErrors(e);
    if (Object.keys(e).length) { setView('edit'); return; }
    setSaving(true);
    try {
      // Questions that go straight into a quiz are shown there under their topic at once.
      const input = isNew && q.quizPools?.length ? { ...final, published: { subject: final.subject, difficulty: final.difficulty } } : final;
      const saved = await testService.saveQuestion(input);
      const places: string[] = [];
      if (isNew && toCategory && testId) places.push((await testService.addQuestionToTest(testId, saved.id)).title);
      if (isNew && toPremium) {
        places.push(premiumId ? (await testService.addQuestionToTest(premiumId, saved.id)).title
          : `${(await testService.createPremiumMock(mockName, saved.id)).title} (new draft Premium mock)`);
      }
      if (isNew) places.push(...POOLS.filter((p) => q.quizPools?.includes(p)).map((p) => POOL_NAMES[p]));
      const where = places.length ? ` and added to ${joinNames(places)}` : '';
      toast({ tone: 'success', title: q.id ? 'Question saved' : `Question created${where}` });
      onSaved?.(saved);
      onClose();
    } catch (x) {
      toast({ tone: 'error', title: 'Couldn’t save the question', description: (x as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const previewQ = { ...withFixedTelugu({ ...q, te: teluguOnly || langChoice !== 'bi' ? undefined : q.te }), published: q.published ?? { subject: GENERAL, difficulty: 'general' as const }, id: 'preview', createdAt: '' };
  /** A new question picks its tests and quizzes with the boxes; other questions tick their quizzes. */
  const tiled = isNew && !inTest;
  const togglePool = (p: QuizPool, on: boolean) => set({ quizPools: on ? [...(q.quizPools ?? []), p] : (q.quizPools ?? []).filter((x) => x !== p) });

  return (
    <Modal open onClose={onClose} size="xl" title={title ?? (q.id ? 'Edit question' : 'New question')}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>{q.id ? 'Save question' : 'Create question'}</Button></>}>
      {note && <div className="mb-4">{note}</div>}
      <Tabs className="mb-5 w-fit" value={view} onChange={setView} size="sm" items={[{ value: 'edit', label: <><LuPencil className="h-3.5 w-3.5" />Edit</> }, { value: 'preview', label: <><LuEye className="h-3.5 w-3.5" />Preview</> }]} />
      {view === 'preview' ? (
        <div className="rounded-xl border border-line p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-ink-3">As students see it after submitting, with the correct answer shown.</p>
            <LanguageButtons value={previewLang} onChange={setPreviewLang} counts={langCounts([previewQ])} label="Preview language" />
          </div>
          <QuestionStem question={previewQ} lang={previewLang} />
          {answerOnly ? (
            <p className="mt-5 rounded-xl border-2 border-ok bg-ok-50 px-4 py-5 text-center">
              <span className="block text-[12.5px] font-bold text-ok">Answer</span>
              <span className="mt-1 block font-display text-[28px] font-bold text-ink" lang={previewLang}>{(previewLang === 'te' && q.te?.options[answerAt]?.trim()) || q.options[answerAt]?.text}</span>
            </p>
          ) : <div className="mt-5"><OptionList question={previewQ} selected={[]} mode="preview" lang={previewLang} /></div>}
          {q.explanation && <p className="mt-5 rounded-lg bg-marker-50 p-4 text-[14.5px] leading-relaxed text-ink-2"><span className="font-semibold">Explanation (hidden from students for now). </span>{q.explanation}</p>}
        </div>
      ) : (
        <div className="grid gap-5">
          {tiled && (
            <section>
              <h3 className="mb-2.5 text-[15px] font-bold text-ink">Where does the question go? <span className="font-medium text-ink-3">Choose one or more.</span></h3>
              <DestinationTiles value={dests} onToggle={toggleDest} label="Where the question goes" />
              <p className="mt-2 text-[13px] text-ink-3">{dests.length > 0 && <>Going to <b className="text-ink">{joinNames(dests.map(destinationName))}</b>. The question is saved once. </>}
                {testDests.length ? 'Select a box again to turn it off.' : dests.length ? 'Quiz only: write the question and its answer, with no options. It won’t be in any test.' : ''}</p>
              {errors.where && <p role="alert" className="mt-2 text-[13px] font-medium text-wrong">{errors.where}</p>}
            </section>
          )}
          <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 text-[13px] font-medium text-ink-2">{tiled ? 'Access' : 'Quizzes and access'}</legend>
            {!tiled && <p className="mb-3 text-[13px] text-ink-3">Tick any quizzes, or none. The question is saved once, however many you tick.</p>}
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {!tiled && POOLS.map((p) => <Checkbox key={p} checked={!!q.quizPools?.includes(p)} onChange={(on) => togglePool(p, on)} label={<span className="font-semibold text-ink">{POOL_NAMES[p]}</span>} />)}
              <Checkbox checked={!!q.premium} onChange={(premium) => set({ premium })} label={<span className="inline-flex items-center gap-1 font-semibold text-ink"><LuCrown className="h-4 w-4 text-marker-ink" />Premium</span>} />
            </div>
            {q.quizPools?.includes('today') && <p className="mt-3 text-[13px] text-ink-3">Today’s quiz shows new questions first on the day you add them, then keeps them in the daily mix. A signed-in student never gets the same one twice.</p>}
            {q.premium && <p className="mt-3 text-[13px] text-ink-3">Premium: in quizzes, only students in their free trial, students who have bought a test and lifetime logins see it. In a test, the test’s own price decides.</p>}
          </fieldset>
          {tiled && toCategory && (
            <Field label="Also add to a test" optional hint="Leave it in the question bank only, or add it to the end of a test in this category.">{(p) => (
              <Select {...p} value={testId} onChange={(e) => setTestId(e.target.value)}>
                <option value="">Question bank only</option>
                {categoryTests.map((t) => <option key={t.id} value={t.id}>{t.title}{t.status === 'draft' ? ' (draft)' : ''}, {t.questionIds.length} questions</option>)}
              </Select>
            )}</Field>
          )}
          {tiled && toPremium && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Premium Preparation Mock" hint="Pick a mock, or start a new one with this question.">{(p) => (
                <Select {...p} value={premiumId} onChange={(e) => setPremiumId(e.target.value)}>
                  <option value="">Start a new Premium mock</option>
                  {premiumMocks.map((t) => <option key={t.id} value={t.id}>{t.title}{t.status === 'draft' ? ' (draft)' : ''}, {t.questionIds.length} questions</option>)}
                </Select>
              )}</Field>
              {!premiumId && <Field label="Name of the new Premium mock" error={errors.mock}>{(p) => <Input {...p} value={mockName} onChange={(e) => setMockName(e.target.value)} placeholder="e.g. Group 2 Full Mock 1" />}</Field>}
            </div>
          )}
          <div role="radiogroup" aria-label="Question language">
            <p className="mb-1.5 text-[12.5px] font-bold text-ink-3">Language</p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {([
                ['en', 'English only', 'Written in English.'],
                ['bi', 'English + Telugu', 'Add a Telugu version students can switch to.'],
                ['te', 'Telugu only', 'Question and options in Telugu, no English.'],
              ] as const).map(([val, label, text]) => {
                const locked = lookup.teluguOnly(q.categoryId) && val !== 'te';
                const on = (lookup.teluguOnly(q.categoryId) ? 'te' : langChoice) === val;
                return (
                  <button key={val} type="button" role="radio" aria-checked={on} disabled={locked} onClick={() => setLangChoice(val)}
                    title={locked ? 'The Telugu category is Telugu only.' : undefined}
                    className={cn('flex flex-col items-start justify-start rounded-xl border-2 bg-surface p-3 text-left transition-[border-color,background-color] duration-200 disabled:cursor-not-allowed disabled:opacity-55', on ? 'border-pen bg-pen-50' : 'border-line hover:border-pen/40')}>
                    <span className="block text-[14px] font-bold text-ink">{label}</span>
                    <span className="mt-0.5 block text-[12.5px] text-ink-3">{text}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Question type">{(p) => (newQuizOnly ? <Select {...p} value="single" disabled><option value="single">{questionTypeLabel.single}</option></Select> :
              <Select {...p} value={answerOnly ? 'qa' : q.type} onChange={(e) => {
                const v = e.target.value;
                setQ(v === 'qa' ? toAnswerOnly({ ...q, type: 'single' }) : reshape(fromAnswerOnly(q), v as QuestionType));
              }}>
                {typeChoices.map((t) => <option key={t} value={t}>{questionTypeLabel[t]}</option>)}
                {!tiled && <option value="qa">Question and answer (quizzes only)</option>}
              </Select>
            )}</Field>
            {tiled && premiumOnly ? (
              <Field label="Category">{(p) => <Input {...p} value={lookup.category(q.categoryId)?.name ?? ''} disabled />}</Field>
            ) : (
              <Field label="Category" error={errors.category}>{(p) => (
                <Select {...p} value={q.categoryId} onChange={(e) => {
                  const v = e.target.value;
                  if (lookup.teluguOnly(v)) { langRef.current = 'te'; setLangChoiceState('te'); }
                  else if (lookup.teluguOnly(q.categoryId)) { langRef.current = 'en'; setLangChoiceState('en'); }
                  set({ categoryId: v, subject: GENERAL }); setTestId('');
                }}>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              )}</Field>
            )}
            <Field label={q.categoryId === KIDS_CATEGORY_ID ? 'Kids quiz topic' : 'Subcategory'} error={errors.subject}>{(p) => (
              <Select {...p} value={q.subject} onChange={(e) => set({ subject: e.target.value })}>
                {subcategoryOptions(q.categoryId, q.subject).map((s) => <option key={s}>{s}</option>)}
              </Select>
            )}</Field>
            <Field label="Level">{(p) => (
              <Select {...p} value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Level })}>
                {LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
              </Select>
            )}</Field>
          </div>
          {tagsChanged && q.id && (
            <p className="-mt-2 text-[13px] text-ink-3">Subcategory and level save as a draft. Students see them after you press Publish changes in the question bank.</p>
          )}

          {q.type === 'passage' && (
            <Field label={teluguOnly ? 'Passage (in Telugu)' : 'Passage'} error={errors.passage}>{(p) => <Textarea {...p} lang={teluguOnly ? 'te' : undefined} rows={5} value={q.passage ?? ''} onChange={(e) => set({ passage: e.target.value })} placeholder="Paste the passage students read before answering" />}</Field>
          )}
          {teluguOnly && (
            <p className="-mb-1 rounded-lg border border-marker/40 bg-marker-50 px-3 py-2 text-[13px] text-ink-2">
              {lookup.teluguOnly(q.categoryId)
                ? <><strong>Telugu category:</strong> write the question and every option in Telugu. Students take these tests in Telugu only, with no English version.</>
                : <><strong>Telugu only:</strong> write the question and {answerOnly ? 'its answer' : 'every option'} in Telugu. There is no English version.</>}
            </p>
          )}
          <Field label={teluguOnly ? 'Question (in Telugu)' : 'Question'} error={errors.text}>{(p) => <Textarea {...p} lang={teluguOnly ? 'te' : undefined} rows={2} value={q.text} onChange={(e) => set({ text: e.target.value })} placeholder={teluguOnly ? 'ప్రశ్నను తెలుగులో టైప్ చేయండి' : 'Type the question as students should read it'} />}</Field>
          {q.type === 'assertion' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Assertion (A)" error={errors.assertion}>{(p) => <Textarea {...p} rows={2} value={q.assertion ?? ''} onChange={(e) => set({ assertion: e.target.value })} />}</Field>
              <Field label="Reason (R)">{(p) => <Textarea {...p} rows={2} value={q.reason ?? ''} onChange={(e) => set({ reason: e.target.value })} />}</Field>
            </div>
          )}
          {q.type === 'match' && (
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink-2">Lists to match</p>
              <div className="space-y-2">
                {(q.matchPairs ?? []).map((m, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                    <Input value={m.left} aria-label={`List I row ${i + 1}`} onChange={(e) => set({ matchPairs: q.matchPairs!.map((x, j) => (j === i ? { ...x, left: e.target.value } : x)) })} />
                    <Input value={m.right} aria-label={`List II row ${i + 1}`} onChange={(e) => set({ matchPairs: q.matchPairs!.map((x, j) => (j === i ? { ...x, right: e.target.value } : x)) })} />
                    <Button size="icon" variant="ghost" aria-label="Remove row" onClick={() => set({ matchPairs: q.matchPairs!.filter((_, j) => j !== i), te: q.te?.matchPairs ? { ...q.te, matchPairs: q.te.matchPairs.filter((_, j) => j !== i) } : q.te })}><LuTrash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <Button size="sm" variant="ghost" icon={<LuPlus className="h-4 w-4" />} onClick={() => set({ matchPairs: [...(q.matchPairs ?? []), { left: '', right: '' }] })}>Add row</Button>
              </div>
              {errors.match && <p className="mt-1.5 text-[13px] text-wrong">{errors.match}</p>}
            </div>
          )}
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Image {q.type !== 'image' && <span className="font-normal text-ink-4">optional</span>}</p>
            <ImageUpload value={q.imageDataUrl} onChange={(imageDataUrl) => set({ imageDataUrl, imageAlt: imageDataUrl ? q.imageAlt ?? 'Question image' : undefined })} label="Attach image" />
            {errors.image && <p className="mt-1.5 text-[13px] text-wrong">{errors.image}</p>}
          </div>

          {answerOnly ? (
            <Field label={teluguOnly ? 'Answer (in Telugu)' : 'Answer'} hint="Shown after the question. A word, a name, a number, or True / False." error={errors.correct}>{(p) => (
              fixedOptions && q.options.length > 1
                ? <Select {...p} value={q.correct[0] ?? ''} onChange={(e) => set({ correct: e.target.value ? [e.target.value] : [] })}>
                    <option value="">Choose the answer</option>
                    {q.options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
                  </Select>
                : <Input {...p} value={q.options[answerAt].text} lang={teluguOnly ? 'te' : undefined} placeholder={teluguOnly ? 'సమాధానం' : 'e.g. New Delhi'}
                    onChange={(e) => setAnswer(e.target.value)} />
            )}</Field>
          ) : <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Answer options <span className="font-normal text-ink-4">{q.type === 'multiple' ? 'tick every correct option' : 'select the correct option'}</span></legend>
            <div className="space-y-2">
              {q.options.map((o, i) => {
                const on = q.correct.includes(o.id);
                return (
                  <div key={o.id} className="flex items-center gap-2">
                    <button type="button" onClick={() => toggleCorrect(o.id)} aria-pressed={on} aria-label={`Mark option ${OPTION_LETTERS[i]} correct`}
                      className={cn('flex h-9 w-9 shrink-0 items-center justify-center border-[1.5px] text-[13px] font-semibold transition-colors', q.type === 'multiple' ? 'rounded-md' : 'rounded-full',
                        on ? 'border-ok bg-ok text-white' : 'border-ink-4 text-ink-3 hover:border-ok hover:text-ok')}>{OPTION_LETTERS[i]}</button>
                    <Input value={o.text} disabled={fixedOptions} lang={teluguOnly ? 'te' : undefined} aria-label={`Option ${OPTION_LETTERS[i]}`} placeholder={teluguOnly ? `ఎంపిక ${OPTION_LETTERS[i]}` : `Option ${OPTION_LETTERS[i]}`}
                      onChange={(e) => set({ options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} />
                    {!fixedOptions && (
                      <Button size="icon" variant="ghost" disabled={q.options.length <= 2} aria-label={`Remove option ${OPTION_LETTERS[i]}`}
                        onClick={() => set({ options: q.options.filter((x) => x.id !== o.id), correct: q.correct.filter((c) => c !== o.id), te: q.te ? { ...q.te, options: q.te.options.filter((_, j) => j !== i) } : q.te })}><LuTrash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                );
              })}
            </div>
            {!fixedOptions && q.options.length < 6 && (
              <Button size="sm" variant="ghost" className="mt-2" icon={<LuPlus className="h-4 w-4" />} onClick={() => set({ options: [...q.options, { id: `n${Date.now().toString(36)}`, text: '' }] })}>Add option</Button>
            )}
            {(errors.options || errors.correct) && <p className="mt-1.5 text-[13px] text-wrong">{errors.options ?? errors.correct}</p>}
          </fieldset>}
          <Field label="Explanation" optional hint="Hidden from students for now. Turn it on in Settings > Answer review.">{(p) => <Textarea {...p} rows={3} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} />}</Field>

          {!teluguOnly && langChoice === 'bi' && <fieldset className="rounded-xl border border-line bg-paper/60 p-4">
            <legend className="flex items-center gap-1.5 px-1 text-[13px] font-medium text-ink-2"><LuLanguages className="h-4 w-4" />Telugu <span className="font-normal text-ink-4">optional</span></legend>
            <p className="mb-3 text-[13px] text-ink-3">Students who choose Telugu see this version. Leave the question empty to keep this question English only.</p>
            <div className="grid gap-3" lang="te">
              {q.type === 'passage' && <Field label="Passage (Telugu)">{(p) => <Textarea {...p} rows={4} value={te.passage ?? ''} onChange={(e) => setTe({ passage: e.target.value })} />}</Field>}
              <Field label="Question (Telugu)" error={errors.te}>{(p) => <Textarea {...p} rows={2} value={te.text} onChange={(e) => setTe({ text: e.target.value })} />}</Field>
              {q.type === 'assertion' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Assertion (Telugu)">{(p) => <Textarea {...p} rows={2} value={te.assertion ?? ''} onChange={(e) => setTe({ assertion: e.target.value })} />}</Field>
                  <Field label="Reason (Telugu)">{(p) => <Textarea {...p} rows={2} value={te.reason ?? ''} onChange={(e) => setTe({ reason: e.target.value })} />}</Field>
                </div>
              )}
              {q.type === 'match' && (q.matchPairs ?? []).map((m, i) => {
                const pairs = (q.matchPairs ?? []).map((_, j) => te.matchPairs?.[j] ?? { left: '', right: '' });
                return (
                  <div key={i} className="grid grid-cols-2 gap-2">
                    {(['left', 'right'] as const).map((side) => <Input key={side} value={pairs[i][side]} aria-label={`List ${side === 'left' ? 'I' : 'II'} row ${i + 1} in Telugu`} placeholder={`${m[side] || 'List item'} (Telugu)`}
                      onChange={(e) => setTe({ matchPairs: pairs.map((x, j) => (j === i ? { ...x, [side]: e.target.value } : x)) })} />)}
                  </div>
                );
              })}
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o, i) => (answerOnly && i !== answerAt ? null :
                  <Input key={o.id} value={te.options[i] ?? ''} disabled={fixedOptions} aria-label={answerOnly ? 'Answer in Telugu' : `Option ${OPTION_LETTERS[i]} in Telugu`} placeholder={answerOnly ? `${o.text || 'Answer'} (Telugu)` : `${OPTION_LETTERS[i]}. ${o.text || 'Option'} (Telugu)`}
                    onChange={(e) => setTe({ options: q.options.map((_, j) => (j === i ? e.target.value : te.options[j] ?? '')) })} />
                ))}
              </div>
              <Field label="Explanation (Telugu)" optional>{(p) => <Textarea {...p} rows={2} value={te.explanation ?? ''} onChange={(e) => setTe({ explanation: e.target.value })} placeholder="Shown to students who chose Telugu" />}</Field>
            </div>
          </fieldset>}
        </div>
      )}
    </Modal>
  );
}
