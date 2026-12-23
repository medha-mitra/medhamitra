import { useRef, useState } from 'react';
import { LuPlus, LuTrash2, LuEye, LuPencil, LuLanguages, LuCheck, LuLayers, LuCrown, LuCalendarDays, LuCircleDot, LuSmile } from 'react-icons/lu';
import { GENERAL, type Lang, type Level, type Question, type QuestionType, type QuizPool, type TeluguText } from '@/types';
import { KIDS_CATEGORY_ID } from '@/data/defaults';
import { isTeluguScript } from '@/lib/lang';
import { questionKey } from '@/lib/duplicates';
import { AR_OPTIONS, fixedOptionsFor } from '@/lib/question-types';
import { LEVELS, levelName } from '@/lib/sections';
import { subcategoryOptions } from './tag-pickers';
import { lookup, testService } from '@/services';
import { cn, inr, OPTION_LETTERS } from '@/lib/utils';
import { Button, Field, Input, Modal, Select, Tabs, Textarea, useToast } from '@/components/ui';
import { OptionList, QuestionStem, questionTypeLabel } from '@/features/examination/question-view';
import { ImageUpload } from './shared';

export type QuestionDraft = Omit<Question, 'id' | 'createdAt' | 'published'> & { id?: string; published?: Question['published'] };

/** Where a NEW question goes: the same choices as Upload papers. */
export type QuestionTarget = 'category' | 'premium' | QuizPool;
type QuestionLanguage = 'en' | 'bi' | 'te';
const QUIZ_TARGETS: QuizPool[] = ['today', 'quiz', 'kids'];
const isQuiz = (t: QuestionTarget): t is QuizPool => (QUIZ_TARGETS as string[]).includes(t);
/** Quizzes show only plain one-answer questions (the same rule the quiz pages use). */
const QUIZ_TYPES: QuestionType[] = ['single', 'truefalse'];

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
/** Back to four options (a new question moved from a quiz to a test): the answer becomes option A. */
function fromAnswerOnly(q: QuestionDraft): QuestionDraft {
  if (q.options.length !== 1) return q;
  return { ...q, options: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: i === 0 ? q.options[0].text : '' })), correct: q.options[0].text.trim() ? ['a'] : [],
    te: q.te ? { ...q.te, options: [q.te.options[0] ?? '', '', '', ''] } : q.te };
}

/**
 * Quiz questions are question and answer only: new and uploaded ones have one option (the answer);
 * older quiz questions that are in no test keep their other options saved, unseen and unchanged.
 * Returns the index of the answer option, or -1 for a question edited with all its options.
 */
export function quizAnswerAt(q: Pick<QuestionDraft, 'id' | 'options' | 'correct' | 'quizPools' | 'type'>): number {
  if (q.options.length === 1) return 0;
  const usedInTests = !!q.id && lookup.allTests().some((t) => t.questionIds.includes(q.id!));
  if (!q.id || !q.quizPools?.length || usedInTests || q.type === 'multiple') return -1;
  return Math.max(0, q.options.findIndex((o) => q.correct.includes(o.id)));
}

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
  if (q.te?.text.trim() && q.te.options.slice(0, q.options.length).some((o) => !o.trim())) e.te = 'Add Telugu for every option, or clear the Telugu question to leave this question English only.';
  return e;
}

export function QuestionEditor({ initial, onClose, onSaved, initialTarget = 'category' }: {
  initial: QuestionDraft; onClose: () => void; onSaved?: (q: Question) => void; initialTarget?: QuestionTarget;
}) {
  const toast = useToast();
  const isNew = !initial.id;
  const examCats = lookup.categories();
  // A new question starts where it is going (category, Premium mock or one of the quizzes).
  const placed = (d: QuestionDraft, t: QuestionTarget): QuestionDraft => {
    let next = { ...d };
    if (t === 'kids') next = { ...next, categoryId: KIDS_CATEGORY_ID, subject: next.categoryId === KIDS_CATEGORY_ID ? next.subject : GENERAL };
    else if (t === 'premium') next = { ...next, categoryId: lookup.mixedCategoryId(), subject: next.categoryId === lookup.mixedCategoryId() ? next.subject : GENERAL };
    // Today's quiz has no categories, topics or levels for students: these questions are filed as Mixed Bag, General.
    else if (t === 'today') next = { ...next, categoryId: lookup.mixedCategoryId(), subject: GENERAL, difficulty: 'general' };
    else if (!examCats.some((c) => c.id === next.categoryId)) next = { ...next, categoryId: examCats[0]?.id ?? '', subject: GENERAL };
    // Quizzes: question and answer only. Leaving a quiz brings the four options back.
    // True or false questions stay true or false.
    return isQuiz(t) ? (next.type === 'truefalse' ? next : toAnswerOnly(next)) : fromAnswerOnly(next);
  };
  const [target, setTargetState] = useState<QuestionTarget>(initialTarget);
  /**
   * The question's language: English only, English + Telugu (a Telugu version students can switch to),
   * or Telugu only (written in Telugu, no English). The Telugu category is always Telugu only.
   */
  const [langChoice, setLangChoiceState] = useState<QuestionLanguage>(() =>
    lookup.teluguOnly(initial.categoryId) || (!initial.te?.text?.trim() && !!initial.text.trim() && isTeluguScript(initial.text)) ? 'te'
      : initial.te?.text?.trim() ? 'bi' : 'en');
  const langRef = useRef(langChoice);
  const teluguNow = (d: QuestionDraft) => lookup.teluguOnly(d.categoryId) || langRef.current === 'te';
  const [q, setQRaw] = useState<QuestionDraft>(() => { const d = isNew ? placed(initial, initialTarget) : initial; return withFixedLanguage(d, teluguNow(d)); });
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
  const [mockName, setMockName] = useState('');
  const setTarget = (t: QuestionTarget) => { setTargetState(t); setTestId(''); setQ((d) => placed(d, t)); };
  const tests = lookup.allTests();
  const categoryTests = tests.filter((t) => t.kind !== 'premium' && t.categoryId === q.categoryId);
  const premiumMocks = tests.filter((t) => t.kind === 'premium');
  const typeChoices = (Object.keys(questionTypeLabel) as QuestionType[]).filter((t) => !isNew || !isQuiz(target) || QUIZ_TYPES.includes(t));
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [previewLang, setPreviewLang] = useState<Lang>('en');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const cats = lookup.allCategories();
  const te: TeluguText = q.te ?? { text: '', options: q.options.map(() => '') };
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
    const e = validate(teluguOnly ? { ...q, te: undefined } : q, answerAt);
    if (teluguOnly && q.text.trim() && !isTeluguScript(q.text)) e.text = 'Telugu only: write the question in Telugu.';
    // The same question (text, options and answer) can't be added twice.
    if (q.text.trim() && lookup.questions().some((x) => x.id !== q.id && questionKey(x) === questionKey(q))) e.text = 'This question is already in the question bank, with the same options and answer.';
    if (isNew && target === 'premium' && !testId && mockName.trim().length < 3) e.mock = 'Name the new Premium Preparation Mock (at least 3 characters), or pick an existing one.';
    setErrors(e);
    if (Object.keys(e).length) { setView('edit'); return; }
    setSaving(true);
    try {
      // An empty Telugu block means "English only".
      const base = { ...q, te: !teluguOnly && langChoice === 'bi' && q.te?.text.trim() ? { ...q.te, options: q.te.options.slice(0, q.options.length) } : undefined };
      // Quiz questions are shown straight away under their topic, as uploaded quiz questions are.
      const input = isNew && isQuiz(target)
        ? { ...base, quizPools: [target], published: { subject: base.subject, difficulty: base.difficulty } }
        : base;
      const saved = await testService.saveQuestion(input);
      let where = '';
      if (isNew && target === 'category' && testId) {
        const t = await testService.addQuestionToTest(testId, saved.id); where = ` and added to ${t.title}`;
      } else if (isNew && target === 'premium') {
        const t = testId ? await testService.addQuestionToTest(testId, saved.id) : await testService.createPremiumMock(mockName, saved.id);
        where = testId ? ` and added to ${t.title}` : ` in a new draft Premium mock, ${t.title}`;
      } else if (isNew && isQuiz(target)) {
        where = ` and added to ${({ today: 'Today’s quiz', quiz: 'the Quiz', kids: 'the Kids quiz' })[target]}`;
      }
      toast({ tone: 'success', title: q.id ? 'Question saved' : `Question created${where}` });
      onSaved?.(saved);
      onClose();
    } catch (x) {
      toast({ tone: 'error', title: 'Couldn’t save the question', description: (x as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} size="xl" title={q.id ? 'Edit question' : 'New question'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>{q.id ? 'Save question' : 'Create question'}</Button></>}>
      <Tabs className="mb-5 w-fit" value={view} onChange={setView} size="sm" items={[{ value: 'edit', label: <><LuPencil className="h-3.5 w-3.5" />Edit</> }, { value: 'preview', label: <><LuEye className="h-3.5 w-3.5" />Preview</> }]} />
      {view === 'preview' ? (
        <div className="rounded-xl border border-line p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-ink-3">As students see it after submitting, with the correct answer shown.</p>
            <Tabs size="sm" value={previewLang} onChange={setPreviewLang} aria-label="Preview language" items={[{ value: 'en', label: 'English' }, { value: 'te', label: 'తెలుగు' }]} />
          </div>
          <QuestionStem question={{ ...q, published: q.published ?? { subject: GENERAL, difficulty: 'general' }, id: 'preview', createdAt: '' }} lang={previewLang} />
          {answerOnly ? (
            <p className="mt-5 rounded-xl border-2 border-ok bg-ok-50 px-4 py-5 text-center">
              <span className="block text-[12.5px] font-bold text-ok">Answer</span>
              <span className="mt-1 block font-display text-[28px] font-bold text-ink" lang={previewLang}>{(previewLang === 'te' && q.te?.options[answerAt]?.trim()) || q.options[answerAt]?.text}</span>
            </p>
          ) : <div className="mt-5"><OptionList question={{ ...q, published: q.published ?? { subject: GENERAL, difficulty: 'general' }, id: 'preview', createdAt: '' }} selected={[]} mode="preview" lang={previewLang} /></div>}
          {q.explanation && <p className="mt-5 rounded-lg bg-marker-50 p-4 text-[14.5px] leading-relaxed text-ink-2"><span className="font-semibold">Explanation (hidden from students for now). </span>{q.explanation}</p>}
        </div>
      ) : (
        <div className="grid gap-5">
          {isNew && (
            <div role="radiogroup" aria-label="Add this question to" className="space-y-3">
              {([
                ['Tests', [
                  ['category', 'Category tests', 'Into the question bank, and into a test if you pick one.', <LuLayers key="i" className="h-5 w-5" />],
                  ['premium', `Premium Preparation Mock (${inr(lookup.settings().premiumMockPrice)})`, 'Into a Premium mock, or start a new one.', <LuCrown key="i" className="h-5 w-5" />],
                ]],
                ['Quizzes', [
                  ['today', 'Today’s quiz', 'Into the daily pool.', <LuCalendarDays key="i" className="h-5 w-5" />],
                  ['quiz', 'Quiz', 'The cricket-ball quiz.', <LuCircleDot key="i" className="h-5 w-5" />],
                  ['kids', 'Kids quiz', 'The beach-ball quiz, under a Kids topic.', <LuSmile key="i" className="h-5 w-5" />],
                ]],
              ] as const).map(([group, items]) => (
                <div key={group}>
                  <p className="mb-1.5 text-[12.5px] font-bold text-ink-3">{group}</p>
                  <div className={cn('grid gap-2.5', items.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
                    {items.map(([val, label, text, icon]) => (
                      <button key={val} type="button" role="radio" aria-checked={target === val} onClick={() => setTarget(val)}
                        className={cn('flex items-start gap-3 rounded-xl border-2 bg-surface p-3 text-left transition-colors', target === val ? (val === 'premium' ? 'border-marker' : 'border-pen') : 'border-line hover:border-line-strong')}>
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', val === 'premium' ? 'bg-marker-50 text-marker-ink' : 'bg-pen-50 text-pen')}>{icon}</span>
                        <span><span className="block text-[14px] font-bold text-ink">{label}</span><span className="mt-0.5 block text-[12.5px] text-ink-3">{text}</span></span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {isNew && target === 'category' && (
            <Field label="Also add to a test" optional hint="Leave it in the question bank only, or add it to the end of a test in this category.">{(p) => (
              <Select {...p} value={testId} onChange={(e) => setTestId(e.target.value)}>
                <option value="">Question bank only</option>
                {categoryTests.map((t) => <option key={t.id} value={t.id}>{t.title}{t.status === 'draft' ? ' (draft)' : ''}, {t.questionIds.length} questions</option>)}
              </Select>
            )}</Field>
          )}
          {isNew && target === 'premium' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Premium Preparation Mock" hint="Premium mocks are filed under Mixed Bag, like uploaded premium papers.">{(p) => (
                <Select {...p} value={testId} onChange={(e) => setTestId(e.target.value)}>
                  <option value="">Start a new Premium mock</option>
                  {premiumMocks.map((t) => <option key={t.id} value={t.id}>{t.title}{t.status === 'draft' ? ' (draft)' : ''}, {t.questionIds.length} questions</option>)}
                </Select>
              )}</Field>
              {!testId && <Field label="Name of the new Premium mock" error={errors.mock}>{(p) => <Input {...p} value={mockName} onChange={(e) => setMockName(e.target.value)} placeholder="e.g. Group 2 Full Mock 1" />}</Field>}
            </div>
          )}
          {isNew && isQuiz(target) && (
            <p className="-mt-1 text-[13px] text-ink-3">Quizzes show the question, then its answer. Write just the answer: no options are needed{target === 'today' ? '. Signed-in students never get the same question twice, and type their answer' : ''}.</p>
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
            {(isNew && isQuiz(target)) || answerOnly ? (
              // Quizzes: question and answer (just the answer, no options), or true or false.
              <Field label="Question type">{(p) => (
                <Select {...p} value={q.type === 'truefalse' ? 'truefalse' : 'qa'} disabled={!isNew && q.options.length > 1 && q.type !== 'truefalse'}
                  onChange={(e) => setQ(e.target.value === 'truefalse' ? { ...reshape(q, 'truefalse'), correct: [], te: q.te ? { ...q.te, options: ['', ''] } : q.te } : toAnswerOnly({ ...q, type: 'single' }))}>
                  <option value="qa">Question and answer</option>
                  <option value="truefalse">True or false</option>
                </Select>
              )}</Field>
            ) : (
              <Field label="Question type">{(p) => (
                <Select {...p} value={q.type} onChange={(e) => setQ(reshape(q, e.target.value as QuestionType))}>
                  {typeChoices.map((t) => <option key={t} value={t}>{questionTypeLabel[t]}</option>)}
                </Select>
              )}</Field>
            )}
            {isNew && target === 'today' ? null : isNew && (target === 'kids' || target === 'premium') ? (
              <Field label="Category">{(p) => <Input {...p} value={lookup.category(q.categoryId)?.name ?? ''} disabled />}</Field>
            ) : (
              <Field label="Category">{(p) => (
                <Select {...p} value={q.categoryId} onChange={(e) => {
                  const v = e.target.value;
                  if (lookup.teluguOnly(v)) { langRef.current = 'te'; setLangChoiceState('te'); }
                  else if (lookup.teluguOnly(q.categoryId)) { langRef.current = 'en'; setLangChoiceState('en'); }
                  set({ categoryId: v, subject: GENERAL }); setTestId('');
                }}>
                  {(isNew ? examCats : cats).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              )}</Field>
            )}
            {!(isNew && target === 'today') && <>
            <Field label={q.categoryId === KIDS_CATEGORY_ID ? 'Kids quiz topic' : 'Subcategory'}>{(p) => (
              <Select {...p} value={q.subject} onChange={(e) => set({ subject: e.target.value })}>
                {subcategoryOptions(q.categoryId, q.subject).map((s) => <option key={s}>{s}</option>)}
              </Select>
            )}</Field>
            <Field label="Level">{(p) => (
              <Select {...p} value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Level })}>
                {LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
              </Select>
            )}</Field>
            </>}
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
                    <Button size="icon" variant="ghost" aria-label="Remove row" onClick={() => set({ matchPairs: q.matchPairs!.filter((_, j) => j !== i) })}><LuTrash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <Button size="sm" variant="ghost" icon={<LuPlus className="h-4 w-4" />} onClick={() => set({ matchPairs: [...(q.matchPairs ?? []), { left: '', right: '' }] })}>Add row</Button>
              </div>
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
                        onClick={() => set({ options: q.options.filter((x) => x.id !== o.id).map((x, j) => ({ ...x, id: 'abcdef'[j] })), correct: [] })}><LuTrash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                );
              })}
            </div>
            {!fixedOptions && q.options.length < 6 && (
              <Button size="sm" variant="ghost" className="mt-2" icon={<LuPlus className="h-4 w-4" />} onClick={() => set({ options: [...q.options, { id: 'abcdef'[q.options.length], text: '' }] })}>Add option</Button>
            )}
            {(errors.options || errors.correct) && <p className="mt-1.5 text-[13px] text-wrong">{errors.options ?? errors.correct}</p>}
          </fieldset>}
          <Field label="Explanation" optional hint="Hidden from students for now. Turn it on in Settings > Answer review.">{(p) => <Textarea {...p} rows={3} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} />}</Field>

          {!isNew && <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 text-[13px] font-medium text-ink-2">Show in quizzes <span className="font-normal text-ink-4">optional</span></legend>
            <p className="mb-3 text-[13px] text-ink-3">{q.type === 'single' || q.type === 'truefalse' || q.type === 'image' ? 'Tick a quiz to add this question to it. Quizzes show the answer, so leave exam-only questions unticked.' : 'Only single-answer questions can be used in quizzes.'}</p>
            <div className="flex flex-wrap gap-2">
              {([['today', 'Today’s quiz'], ['quiz', 'Quiz'], ['kids', 'Kids quiz']] as const).map(([pool, label]) => {
                const on = !!q.quizPools?.includes(pool);
                const usable = q.type === 'single' || q.type === 'truefalse' || q.type === 'image';
                return (
                  <button key={pool} type="button" role="checkbox" aria-checked={on} disabled={!usable && !on}
                    onClick={() => set({ quizPools: on ? (q.quizPools ?? []).filter((x) => x !== pool) : [...(q.quizPools ?? []), pool] })}
                    className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-40',
                      on ? 'border-pen bg-pen text-white' : 'border-line bg-surface text-ink-2 hover:border-pen/60')}>
                    {on && <LuCheck className="h-3.5 w-3.5" />}{label}
                  </button>
                );
              })}
            </div>
          </fieldset>}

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
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o, i) => (answerOnly && i !== answerAt ? null :
                  <Input key={o.id} value={te.options[i] ?? ''} aria-label={answerOnly ? 'Answer in Telugu' : `Option ${OPTION_LETTERS[i]} in Telugu`} placeholder={answerOnly ? `${o.text || 'Answer'} (Telugu)` : `${OPTION_LETTERS[i]}. ${o.text || 'Option'} (Telugu)`}
                    onChange={(e) => setTe({ options: q.options.map((_, j) => (j === i ? e.target.value : te.options[j] ?? '')) })} />
                ))}
              </div>
            </div>
          </fieldset>}
        </div>
      )}
    </Modal>
  );
}
