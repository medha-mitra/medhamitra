import { useEffect, useMemo, useState } from 'react';
import { LuArrowLeft, LuPlus, LuTrash2, LuArrowUp, LuArrowDown, LuSearch, LuEye, LuDatabase, LuPencil, LuSend, LuEyeOff, LuRows3 } from 'react-icons/lu';
import type { Question, Test } from '@/types';
import { sectionLabel, sectionOf } from '@/lib/sections';
import { Link, navigate } from '@/app/router';
import { useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { cn, inr, QUESTIONS_PER_TEST, testMinutes } from '@/lib/utils';
import { Badge, Button, Card, CardHeader, Checkbox, EmptyState, Field, Input, Modal, Select, Skeleton, Switch, Textarea, useToast } from '@/components/ui';
import { AdminHeader } from '@/components/layout/admin-layout';
import { questionTypeLabel } from '@/features/examination/question-view';
import { langCounts, LANGS, langNameEn, inLanguage } from '@/lib/lang';
import { NotAvailable } from '@/components/language-buttons';
import { PublishStatus } from './shared';
import { usePublish } from './publish-dialog';
import { QuestionDetails } from './question-details';
import { QuestionEditor, blankQuestion } from './question-editor';

type Draft = Omit<Test, 'id' | 'attempts' | 'rating' | 'createdAt'> & { id?: string };

const defaultInstructions = [
  'You get 10 minutes. The timer is the same for every student.',
  'Wrong answers don’t cost marks, so attempt every question.',
  'Each question has one correct answer unless it says “Select all that apply”.',
  'You can move between questions and change answers until you submit.',
  'The test submits automatically when the timer reaches zero.',
];

function blankTest(): Draft {
  return {
    title: '', categoryId: lookup.mixedCategoryId(), subject: 'General', kind: 'standard', description: '', questionIds: [], difficulty: 'medium',
    marksPerQuestion: 1, price: 0, status: 'draft', featured: false, instructions: defaultInstructions,
  };
}

export function AdminTestEditorPage({ id }: { id?: string }) {
  const existing = useQuery(() => (id ? testService.getTest(id) : Promise.resolve(null)), [id]);
  if (id && existing.loading) return <Skeleton className="h-[600px] w-full rounded-xl" />;
  if (id && !existing.data) return <EmptyState title="Test not found" action={<Button onClick={() => navigate('/admin/tests')}>Back to tests</Button>} />;
  return <Editor key={id ?? 'new'} initial={existing.data?.test ?? blankTest()} />;
}

function Editor({ initial }: { initial: Draft }) {
  const toast = useToast();
  const [v, setV] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [details, setDetails] = useState(true);
  const publish = usePublish((status) => setV((s) => ({ ...s, status })));
  const [priceMode, setPriceMode] = useState<'free' | 'paid'>(initial.price === 0 ? 'free' : 'paid');
  const st = lookup.settings();
  const paidPrice = v.kind === 'premium' ? st.premiumMockPrice : st.paidTestPrice;
  const allQuestions = useQuery(() => testService.listQuestions(), []);
  const cats = lookup.allCategories();
  const set = (p: Partial<Draft>) => setV((s) => ({ ...s, ...p }));
  const selected = useMemo(() => v.questionIds.map((qid) => allQuestions.data?.find((q) => q.id === qid)).filter((q): q is Question => !!q), [v.questionIds, allQuestions.data]);

  useEffect(() => { set({ price: priceMode === 'free' ? 0 : paidPrice }); }, [priceMode, paidPrice]); // eslint-disable-line react-hooks/exhaustive-deps

  const langs = langCounts(selected);
  const plain = (d: Draft) => JSON.stringify([d.title, d.categoryId, d.kind ?? 'standard', d.description, d.questionIds, d.marksPerQuestion, d.price, d.featured, d.instructions]);
  const dirty = !v.id || plain(v) !== plain(initial);

  const check = (publishing: boolean) => {
    const e: Record<string, string> = {};
    if (v.title.trim().length < 4) e.title = 'Give the test a title of at least 4 characters.';
    if (v.description.trim().length < 15) e.description = 'Describe the test in a sentence (at least 15 characters).';
    if (!(v.marksPerQuestion > 0)) e.marks = 'Marks per question must be more than 0.';
    if (publishing && v.questionIds.length === 0) e.questions = 'Add at least one question before publishing.';
    setErrors(e);
    if (Object.keys(e).length) { toast({ tone: 'error', title: 'Fix the highlighted fields', description: Object.values(e)[0] }); return false; }
    return true;
  };
  /** Saves the details without touching the status: only the publish dialog changes that. */
  const store = async () => {
    const saved = await testService.saveTest({ ...v, title: v.title.trim(), instructions: v.instructions.filter((i) => i.trim()) });
    setV((s) => ({ ...s, title: saved.title, instructions: saved.instructions }));
    return saved;
  };
  const save = async (thenPreview = false) => {
    if (saving || !check(false)) return;
    setSaving(true);
    try {
      const saved = dirty ? await store() : (v as Test);
      if (thenPreview) return navigate(`/admin/tests/${saved.id}/preview`);
      toast({ tone: 'success', title: 'Test saved', description: v.status === 'published' ? 'Students get the changes the next time they start it.' : undefined });
      if (!v.id) navigate(`/admin/tests/${saved.id}/edit`, { replace: true });
    } catch (x) { toast({ tone: 'error', title: 'Couldn’t save the test', description: (x as Error).message }); }
    finally { setSaving(false); }
  };
  const askPublish = () => {
    if (v.status !== 'published' && !check(true)) return;
    publish.ask({ id: v.id ?? '', title: v.title.trim(), status: v.status, questionIds: v.questionIds }, v.status !== 'published' && dirty ? async () => {
      const saved = await store();
      if (!v.id) navigate(`/admin/tests/${saved.id}/edit`, { replace: true });
      return saved.id;
    } : undefined);
  };

  const move = (i: number, d: -1 | 1) => {
    const ids = [...v.questionIds]; const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]]; set({ questionIds: ids });
  };

  return (
    <>
      <Link to="/admin/tests" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />All tests</Link>
      <AdminHeader title={v.id ? 'Edit test' : 'New test'} description={v.id ? <span className="inline-flex items-center gap-2">{initial.title}<PublishStatus status={v.status} /></span> : 'Set up the details, choose questions, then publish.'}
        actions={<>
          <Button variant="secondary" icon={<LuEye className="h-4 w-4" />} disabled={saving} onClick={() => save(true)}>{dirty ? 'Save and preview' : 'Preview'}</Button>
          <Button variant="secondary" loading={saving} onClick={() => save()}>{v.status === 'published' ? 'Save changes' : 'Save draft'}</Button>
          {v.status === 'published'
            ? <Button variant="secondary" disabled={publish.busy} icon={<LuEyeOff className="h-4 w-4" />} onClick={askPublish}>Unpublish</Button>
            : <Button disabled={publish.busy || saving} icon={<LuSend className="h-4 w-4" />} onClick={askPublish}>Publish</Button>}
        </>} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Details" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Title" error={errors.title} className="sm:col-span-2">{(p) => <Input {...p} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. SSC CGL General Awareness Mock 2" />}</Field>
              <Field label="Category">{(p) => (
                <Select {...p} value={v.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              )}</Field>
              <Field label="Test type">{(p) => (
                <Select {...p} value={v.kind ?? 'standard'} onChange={(e) => set({ kind: e.target.value as 'standard' | 'premium' })}>
                  <option value="standard">Category test</option><option value="premium">Premium Preparation Mock</option>
                </Select>
              )}</Field>
              <div className="sm:col-span-2 rounded-lg bg-paper px-3.5 py-2.5 text-[13px] text-ink-2">
                <span className="font-semibold text-ink">Section students see: </span>
                {sectionLabel(sectionOf({ ...v, id: v.id ?? 'new', attempts: 0, rating: 0, createdAt: '' } as Test, lookup.questions())) ?? 'General'}.
                {' '}It follows the published subcategory and level of this test’s questions. Change them in the question bank, then publish.
              </div>
              <Field label="Description" error={errors.description} className="sm:col-span-2">{(p) => <Textarea {...p} rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} placeholder="What the test covers and who it’s for" />}</Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Questions" description={`${v.questionIds.length} selected, ${v.questionIds.length * v.marksPerQuestion} total marks`}
              action={<div className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" aria-pressed={details} icon={<LuRows3 className="h-4 w-4" />} onClick={() => setDetails(!details)}>{details ? 'Hide details' : 'Show details'}</Button>
                <Button size="sm" variant="secondary" icon={<LuDatabase className="h-4 w-4" />} onClick={() => setPicker(true)}>Add from bank</Button>
                <Button size="sm" icon={<LuPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>New question</Button>
              </div>} />
            <div className="p-5">
              {selected.length > 0 && <p className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">Students can take this test in: {LANGS.map((l) => <Badge key={l} tone={langs[l] ? 'pen' : 'neutral'}>{langNameEn[l]} {langs[l] ? `(${langs[l]} of ${selected.length})` : <NotAvailable />}</Badge>)}</p>}
              {errors.questions && <p className="mb-3 text-[13px] text-wrong">{errors.questions}</p>}
              {selected.length === 0 ? (
                <EmptyState title="No questions yet" description="Add questions from the bank, write a new one, or upload a question paper." />
              ) : (
                <ol className="divide-y divide-line rounded-lg border border-line">
                  {selected.map((q, i) => (
                    <li key={q.id} data-testid="test-question" className="flex flex-wrap items-start gap-3 px-3 py-4 sm:flex-nowrap">
                      <span className="mt-0.5 w-6 text-right text-[13px] font-semibold text-ink-4 tabular">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        {details ? <QuestionDetails q={q} /> : <><p className="whitespace-pre-wrap break-words text-sm leading-snug text-ink">{q.text}</p>
                          <div className="mt-1 flex flex-wrap gap-1.5"><Badge>{questionTypeLabel[q.type]}</Badge>{q.published.subject !== 'General' && <Badge tone="outline">{q.published.subject}</Badge>}</div></>}
                      </div>
                      <div className="flex shrink-0">
                        <Button size="sm" variant="ghost" icon={<LuPencil className="h-3.5 w-3.5" />} onClick={() => setEditing(q)} aria-label={`Edit question ${i + 1}`}>Edit</Button>
                        <Button size="icon-sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><LuArrowUp className="h-4 w-4" /></Button>
                        <Button size="icon-sm" variant="ghost" disabled={i === selected.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><LuArrowDown className="h-4 w-4" /></Button>
                        <Button size="icon-sm" variant="danger-ghost" onClick={() => set({ questionIds: v.questionIds.filter((x) => x !== q.id) })} aria-label="Remove question"><LuTrash2 className="h-4 w-4" /></Button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Instructions" description="Shown on the test page and before the timer starts" />
            <div className="space-y-2 p-5">
              {v.instructions.map((ins, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={ins} aria-label={`Instruction ${i + 1}`} onChange={(e) => set({ instructions: v.instructions.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <Button size="icon" variant="ghost" aria-label="Remove instruction" onClick={() => set({ instructions: v.instructions.filter((_, j) => j !== i) })}><LuTrash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              <Button size="sm" variant="ghost" icon={<LuPlus className="h-4 w-4" />} onClick={() => set({ instructions: [...v.instructions, ''] })}>Add instruction</Button>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Timing and marking" />
            <div className="grid grid-cols-2 gap-4 p-5">
              <div>
                <p className="text-[13px] font-medium text-ink-2">Time limit</p>
                <p className="mt-1.5 font-display text-2xl font-semibold tabular">{testMinutes(v)} min</p>
                <p className="mt-1 text-[12.5px] text-ink-3">10 minutes for every test, the same for everyone.{v.kind !== 'premium' && v.questionIds.length !== QUESTIONS_PER_TEST ? ` Standard papers have ${QUESTIONS_PER_TEST} questions.` : ''}</p>
              </div>
              <Field label="Marks per question" error={errors.marks} hint="No negative marking">{(p) => <Input {...p} type="number" min={0.5} step={0.5} value={v.marksPerQuestion} onChange={(e) => set({ marksPerQuestion: Number(e.target.value) })} />}</Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Pricing" />
            <div className="space-y-3 p-5">
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Price">
                {([['free', 'Free'], ['paid', inr(paidPrice)]] as const).map(([val, label]) => (
                  <button key={val} role="radio" aria-checked={priceMode === val} onClick={() => setPriceMode(val)}
                    className={cn('h-10 rounded-md border text-sm font-medium', priceMode === val ? 'border-pen bg-pen-50 text-pen-700' : 'border-line-strong text-ink-2 hover:border-ink-4')}>{label}</button>
                ))}
              </div>
              <p className="text-[13px] text-ink-3">{v.price ? `Open to everyone during their ${lookup.settings().trialDays}-day trial. After that, students pay ${inr(v.price)} once for unlimited attempts.` : 'Free tests have unlimited attempts for every signed-in student.'}</p>
            </div>
          </Card>
          <Card className="p-5">
            <Switch checked={v.featured} onChange={(featured) => set({ featured })} label="Feature on Explore" description="Shows in the Featured row and home page." />
          </Card>
        </div>
      </div>

      {picker && <QuestionPicker all={allQuestions.data ?? []} selected={v.questionIds} categoryId={v.categoryId} onClose={() => setPicker(false)} onDone={(ids) => { set({ questionIds: ids }); setPicker(false); }} />}
      {editing && <QuestionEditor initial={editing} onClose={() => setEditing(null)} />}
      {publish.dialog}
      {creating && <QuestionEditor inTest initial={blankQuestion(v.categoryId)} onClose={() => setCreating(false)} onSaved={(q) => set({ questionIds: [...v.questionIds, q.id] })} />}
    </>
  );
}

function QuestionPicker({ all, selected, categoryId, onClose, onDone }: { all: Question[]; selected: string[]; categoryId: string; onClose: () => void; onDone: (ids: string[]) => void }) {
  const [ids, setIds] = useState(selected);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(categoryId);
  const [lang, setLang] = useState<'all' | 'en' | 'te'>('all');
  const have = langCounts(all);
  const list = all.filter((x) => (lang === 'all' || inLanguage(x, lang)) && (cat === 'all' || x.categoryId === cat) && (!q || x.text.toLowerCase().includes(q.toLowerCase())));
  return (
    <Modal open onClose={onClose} size="lg" title="Add questions from the bank" description={`${ids.length} selected`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => onDone(ids)}>Use {ids.length} questions</Button></>}>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions" leading={<LuSearch className="h-4 w-4" />} aria-label="Search questions" /></div>
        <div className="sm:w-52"><Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="all">All categories</option>{lookup.allCategories().map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
        <div className="sm:w-40"><Select value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} aria-label="Language"><option value="all">All languages</option>{LANGS.map((l) => <option key={l} value={l} disabled={!have[l]}>{langNameEn[l]}{have[l] ? '' : ' (Not Available)'}</option>)}</Select></div>
      </div>
      <p className="mb-2 text-[13px] text-ink-3">{list.length} question{list.length === 1 ? '' : 's'} match</p>
      <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-lg border border-line scrollbar-thin">
        {list.length === 0 && <li className="p-6 text-center text-sm text-ink-3">No questions match.</li>}
        {list.map((x) => (
          <li key={x.id} className="px-3 py-2.5">
            <Checkbox checked={ids.includes(x.id)} onChange={(on) => setIds(on ? [...ids, x.id] : ids.filter((i) => i !== x.id))}
              label={<span className="text-sm text-ink">{x.text}<span className="ml-2 text-[12px] text-ink-4">{questionTypeLabel[x.type]}</span></span>} />
          </li>
        ))}
      </ul>
    </Modal>
  );
}
