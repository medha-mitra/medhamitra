import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuFileText, LuCloudUpload, LuX, LuCircleCheck, LuCircleAlert, LuPencil, LuTrash2, LuCheck, LuInfo, LuKeyRound, LuDownload, LuEye, LuFolderTree, LuLayers, LuClock,
  LuCrown, LuLanguages, LuChevronDown, LuSearch,
} from 'react-icons/lu';
import { GENERAL, type ExtractedQuestion, type Lang, type Level, type Question, type QuestionType, type QuizPool, type Test } from '@/types';
import { LEVELS, levelName } from '@/lib/sections';
import { TagPickers, subcategoryOptions } from './tag-pickers';
import { DestinationTiles, destinationName, inOrder, joinNames, type Destination } from './destinations';
import { Tabs } from '@/components/ui';
import { navigate } from '@/app/router';
import { adminService, lookup, testService, validateExtracted } from '@/services';
import { markDuplicates } from '@/lib/duplicates';
import { readFileText } from '@/lib/csv';
import { xlsxToCsv, docxToText, pdfToText } from '@/lib/file-readers';
import { KIDS_CATEGORY_ID } from '@/data/defaults';
import { rowToQuestion, retypeRow } from '@/lib/upload-rows';
import { RowEditor, RowSummary, answerLabel } from './upload-row-editor';
import { cn, inr, OPTION_LETTERS, QUESTIONS_PER_TEST, testMinutes } from '@/lib/utils';
import { Badge, Button, Card, CardHeader, Checkbox, Field, Input, Modal, Progress, Select, Textarea, useToast } from '@/components/ui';
import { CategoryGlyph } from '@/components/brand';
import { AdminHeader } from '@/components/layout/admin-layout';
import { OptionList, QuestionStem } from '@/features/examination/question-view';
import { TemplateModal, kindName, libs, save } from './upload-templates';
import { QUIZ_KIND_NAMES, QUIZ_POOL_NAMES, TEMPLATE_FORMATS, TEMPLATE_LANGS, buildQuizTemplate, buildTemplate, type TemplateFormat, type TemplateKind, type TemplateLang } from '@/lib/templates';
import { QUESTION_TYPES } from '@/lib/question-types';
import { questionTypeLabel } from '@/features/examination/question-view';

type PaperLanguage = 'en' | 'bilingual' | 'te';
/** Types offered for a whole paper (passage and assertion-reason questions are not uploaded as a paper). */
const PAPER_TYPES: QuestionType[] = ['single', 'multiple', 'truefalse', 'image', 'match'];
import { fileSize } from './shared';

type Step = 'setup' | 'uploading' | 'extracting' | 'review' | 'done';
type Picked = { name: string; size: number; text?: string };

const QUIZ_NAMES: Record<QuizPool, string> = { today: 'Today’s quiz', quiz: 'the Quiz', kids: 'the Kids quiz' };
const paperFormats = '.xlsx,.csv,.pdf,.docx,.json,.txt';
const readable = (name: string) => /\.(csv|json|txt)$/i.test(name);

/** Questions keep the draft subcategory / level chosen here; students see General until an admin publishes. */
const toQuestion = rowToQuestion;
const preview_ = (q: Omit<Question, 'id' | 'createdAt' | 'published'>, k: number): Question => ({ ...q, id: `pv${k}`, createdAt: '', published: { subject: GENERAL, difficulty: 'general' } });

/* ---------- File drop zone used twice, side by side ---------- */
function DropZone({ label, required, accept, hint, file, onFile, onClear, onTemplate, icon }: {
  label: string; required?: boolean; accept: string; hint: string; file: Picked | null; onFile: (f: File) => void; onClear: () => void; onTemplate: () => void; icon: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[14px] font-bold text-ink">{label} {required ? <span className="text-wrong">*</span> : <span className="font-medium text-ink-3">(optional)</span>}</p>
        <button type="button" onClick={onTemplate} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-pen hover:underline"><LuDownload className="h-3.5 w-3.5" />Template</button>
      </div>
      <input ref={input} type="file" accept={accept} className="sr-only" aria-label={label} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      {file ? (
        <div className="flex flex-1 items-center gap-3 rounded-2xl border border-ok/40 bg-ok-50/50 p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface text-ok shadow-card">{icon}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{file.name}</p><p className="text-[12.5px] text-ink-3">{fileSize(file.size)}{file.text ? ', will be read exactly' : ', read when you upload'}</p></div>
          <Button size="icon-sm" variant="ghost" onClick={onClear} aria-label={`Remove ${label.toLowerCase()}`}><LuX className="h-4 w-4" /></Button>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
          className="drop-premium group flex flex-1 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-pen/25 px-4 py-10 text-center transition-[border-color,background-color] duration-200 hover:border-pen/60">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-[0_10px_24px_-10px_rgb(81_53_217/0.7)] transition-transform duration-200 group-hover:-translate-y-0.5"><LuCloudUpload className="h-6 w-6" /></span>
          <span className="mt-4 text-[15px] font-bold text-ink">Drop your file here, or <span className="text-pen underline decoration-pen/30 underline-offset-4">browse</span></span>
          <span className="mt-1 text-[12.5px] text-ink-3">{hint}</span>
        </button>
      )}
    </div>
  );
}

export function AdminBulkUploadPage() {
  const toast = useToast();
  const cats = lookup.allCategories();
  const [step, setStep] = useState<Step>('setup');
  /** Everywhere the questions go: tests and quizzes, in any combination. */
  const [dests, setDests] = useState<Destination[]>(['category']);
  // English only, English + Telugu in one file, or Telugu only (Telugu category tests, taken in Telugu only).
  const [paperLang, setPaperLangState] = useState<PaperLanguage>('en');
  /** The question type in the paper: 'mixed' = each question's type comes from the file. */
  const [paperType, setPaperType] = useState<QuestionType | 'mixed'>('mixed');
  const examCats = cats.filter((c) => c.id !== KIDS_CATEGORY_ID);
  const teluguCat = examCats.find((c) => lookup.teluguOnly(c.id));
  const [target, setTarget] = useState({ categoryId: examCats[0]?.id ?? '', subject: GENERAL, difficulty: 'general' as Level });
  const pools = dests.filter((d): d is QuizPool => d !== 'category' && d !== 'premium');
  const toCategory = dests.includes('category');
  const toPremium = dests.includes('premium');
  const hasTests = toCategory || toPremium;
  /** Only quizzes: question-and-answer papers, and no tests are made. With a test ticked, questions need options. */
  const quizOnly = !hasTests && pools.length > 0;
  /** The paper's own tests are Premium mocks. With category tests ticked too, the Premium mock is one extra test. */
  const premium = toPremium && !toCategory;
  const extraMock = toPremium && toCategory;
  const premiumOnly = premium && !pools.length;
  const kidsOnly = dests.length === 1 && dests[0] === 'kids';
  const toggleDest = (d: Destination) => {
    const next = inOrder(dests.includes(d) ? dests.filter((x) => x !== d) : [...dests, d]);
    const nextQuizOnly = next.length > 0 && !next.includes('category') && !next.includes('premium');
    const nextKidsOnly = next.length === 1 && next[0] === 'kids';
    setDests(next); setBankOnly(false);
    if (nextQuizOnly !== quizOnly) setPaperType(nextQuizOnly ? 'single' : 'mixed');
    // Kids quiz topics are the Kids category's own subcategories.
    if (nextKidsOnly !== kidsOnly) setTarget((t) => ({ ...t, subject: GENERAL }));
  };
  const [previewLang, setPreviewLang] = useState<Lang>('en');
  const [paper, setPaper] = useState<Picked | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [rows, setRows] = useState<ExtractedQuestion[]>([]);
  const [simulated, setSimulated] = useState(false);
  const [openRows, setOpenRows] = useState<Set<number>>(new Set());
  const [perTest, setPerTest] = useState(0); // 0 = one test
  const [names, setNames] = useState<string[]>([]);
  /** Name of the extra Premium mock ('' = the suggested name). */
  const [mockName, setMockName] = useState('');
  const [bankOnly, setBankOnly] = useState(false);
  const [skipInvalid, setSkipInvalid] = useState(false);
  /** New tests go live straight away, so students see them in Explore (untick to keep them as drafts). */
  const [publishNow, setPublishNow] = useState(true);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const [template, setTemplate] = useState<null | 'paper'>(null);
  const [tplBusy, setTplBusy] = useState<TemplateFormat | null>(null);
  const teluguOnlyPaper = paperLang === 'te';
  const tplLang: TemplateLang = paperLang === 'bilingual' ? 'bi' : paperLang;
  const tplKind: TemplateKind = paperType === 'mixed' ? 'all' : paperType;
  /** Telugu only puts the paper in the Telugu category; leaving it goes back to English. */
  const setPaperLang = (l: PaperLanguage) => {
    setPaperLangState(l);
    // Telugu only works for every test and quiz. Only the Telugu category itself is always Telugu only.
    if (l !== 'te' && lookup.teluguOnly(target.categoryId)) setTarget((t) => ({ ...t, categoryId: examCats.find((c) => !lookup.teluguOnly(c.id))?.id ?? '', subject: GENERAL }));
  };
  const downloadTemplate = async (format: TemplateFormat) => {
    setTplBusy(format);
    try { save(quizOnly ? await buildQuizTemplate(format, tplLang, await libs(), pools[0], 'single') : await buildTemplate(tplKind, format, tplLang, await libs())); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t make the template', description: (e as Error).message }); }
    finally { setTplBusy(null); }
  };
  const [result, setResult] = useState<{ tests: Test[]; count: number; reused: number; skipped: number } | null>(null);
  // Premium mocks are filed under Mixed Bag and listed in their own Premium section. Questions that also go
  // somewhere else are filed under the category chosen here; only-Kids-quiz questions under the Kids category.
  const categoryId = premiumOnly ? lookup.mixedCategoryId() : kidsOnly ? KIDS_CATEGORY_ID : target.categoryId;
  const noTags = premiumOnly;
  const category = cats.find((c) => c.id === categoryId);
  const stages = ['Reading the question paper', 'Finding questions and options', 'Checking for problems'];

  const pick = async (kind: 'paper', f: File) => {
    const ok = paperFormats.split(',').some((ext) => f.name.toLowerCase().endsWith(ext));
    if (!ok) { setFileError(`“${f.name}” isn’t a supported question paper format.`); return; }
    if (f.size > 20 * 1024 * 1024) { setFileError('Files must be 20 MB or smaller.'); return; }
    setFileError(null);
    let text: string | undefined;
    try {
      text = readable(f.name) ? await readFileText(f)
        : /\.xlsx$/i.test(f.name) ? await xlsxToCsv(await f.arrayBuffer())
        : /\.docx$/i.test(f.name) ? await docxToText(await f.arrayBuffer())
        : /\.pdf$/i.test(f.name) ? await pdfToText(await f.arrayBuffer())
        : undefined;
    } catch (e) {
      setFileError(`“${f.name}” couldn’t be read: ${(e as Error).message}`); return;
    }
    const picked = { name: f.name, size: f.size, text };
    setPaper(picked);
  };

  const markSaved = (rs: ExtractedQuestion[]) => markDuplicates(rs, lookup.questions(), (id) => lookup.category(id)?.name, categoryId);

  // Simulated upload progress, then extraction stages.
  useEffect(() => {
    if (step !== 'uploading') return;
    setProgress(0);
    const id = setInterval(() => setProgress((p) => {
      const n = Math.min(100, p + 8 + Math.random() * 12);
      if (n >= 100) { clearInterval(id); setTimeout(() => setStep('extracting'), 250); }
      return n;
    }), 110);
    return () => clearInterval(id);
  }, [step]);

  useEffect(() => {
    if (step !== 'extracting' || !paper) return;
    setStage(0);
    let alive = true;
    const timers = stages.map((_, i) => setTimeout(() => alive && setStage(i + 1), 600 * (i + 1)));
    adminService.extractPaper(paper, { lang: paperLang, quiz: quizOnly, defaultType: paperType === 'mixed' ? null : paperType }).then(
      ({ rows: r, simulated: sim }) => setTimeout(() => {
        if (!alive) return;
        // Every row starts with the default subcategory and level from setup (General unless changed).
        // Questions already in the question bank (same question, options and answer) are matched to the saved one.
        const marked = markSaved(r.map((x) => ({ ...x, subject: noTags ? GENERAL : target.subject, difficulty: noTags ? 'general' : target.difficulty })));
        setRows(marked);
        setSimulated(sim); setOpenRows(new Set(marked.filter((x) => x.errors.length).map((x) => x.number)));
        setPerTest(r.length > QUESTIONS_PER_TEST && !premium ? QUESTIONS_PER_TEST : 0); setStep('review');
      }, 600 * stages.length + 200),
      (e: Error) => { if (alive) { setFileError(e.message); setStep('setup'); } },
    );
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Group into tests and keep default names ("History Test 3") unless edited.
  const groups = useMemo(() => {
    const size = perTest || rows.length || 1;
    const out: { index: number; rows: { r: ExtractedQuestion; i: number }[] }[] = [];
    rows.forEach((r, i) => { const g = Math.floor(i / size); (out[g] ??= { index: g, rows: [] }).rows.push({ r, i }); });
    return out;
  }, [rows, perTest]);
  const mockDefault = `Premium Preparation Mock ${lookup.premiumCount() + 1}`;
  const startNo = (premium ? lookup.premiumCount() : testService.testCountIn(categoryId)) + 1;
  const defaultName = (g: number) => premium ? `Premium Preparation Mock ${startNo + g}` : `${category?.name ?? 'Test'} Test ${startNo + g}`;
  useEffect(() => { setNames(groups.map((_, g) => defaultName(g))); }, [groups.length, categoryId, premium]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (i: number, patch: Partial<ExtractedQuestion>) => setRows((rs) => markSaved(rs.map((r, j) => {
    if (j !== i) return r;
    const next = { ...r, ...patch };
    return { ...next, errors: validateExtracted(next, false, quizOnly, teluguOnlyPaper) };
  })));
  // Changing a question's type reshapes its options and answer to fit the new type.
  const retype = (i: number, type: ExtractedQuestion['type']) => setRows((rs) => markSaved(rs.map((r, j) => {
    if (j !== i) return r;
    const next = retypeRow(r, type, teluguOnlyPaper ? 'te' : 'en');
    return { ...next, errors: validateExtracted(next, false, quizOnly, teluguOnlyPaper) };
  })));
  // Review filters (like the question bank): search, status, type; tests open and close.
  const [rf, setRf] = useState({ query: '', status: 'all' as 'all' | 'fix' | 'ready', type: 'all' as ExtractedQuestion['type'] | 'all' });
  const [closed, setClosed] = useState<Set<number>>(new Set());
  const typeName = (t: ExtractedQuestion['type']) => questionTypeLabel[t];
  const rowShown = (r: ExtractedQuestion) => {
    if (rf.status === 'fix' && !r.errors.length) return false;
    if (rf.status === 'ready' && r.errors.length) return false;
    if (rf.type !== 'all' && r.type !== rf.type) return false;
    const q = rf.query.trim().toLowerCase();
    return !q || r.text.toLowerCase().includes(q) || r.options.some((o) => o.toLowerCase().includes(q)) || String(r.number) === q;
  };
  const toggleRow = (n: number) => setOpenRows((o) => { const x = new Set(o); if (x.has(n)) x.delete(n); else x.add(n); return x; });

  const invalid = rows.filter((r) => r.errors.length);
  const valid = rows.filter((r) => !r.errors.length);
  /** Already in the question bank: used from there, not saved again. */
  const saved = valid.filter((r) => r.saved);
  const savedIn = Object.entries(saved.reduce<Record<string, number>>((n, r) => ({ ...n, [r.saved!.category]: (n[r.saved!.category] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const savedOnlyBank = bankOnly && !pools.length;

  const confirmImport = async () => {
    if (invalid.length && !skipInvalid) { toast({ tone: 'error', title: `${invalid.length} questions still need fixes`, description: 'Fix them, or choose to skip them.' }); return; }
    if (!bankOnly && !quizOnly && names.some((n, g) => groups[g]?.rows.some(({ r }) => !r.errors.length) && n.trim().length < 3)) { toast({ tone: 'error', title: 'Give every test a name' }); return; }
    if (!bankOnly && extraMock && mockName.trim() && mockName.trim().length < 3) { toast({ tone: 'error', title: 'Give the Premium mock a longer name' }); return; }
    setImporting(true);
    const payload = groups.map((g) => ({
      name: names[g.index] || defaultName(g.index),
      questions: g.rows.filter(({ r }) => !r.errors.length).map(({ r }) => r.saved ? { savedId: r.saved.id } : ({ ...toQuestion(r, categoryId), ...(pools.length ? { quizPools: pools, published: { subject: r.subject || GENERAL, difficulty: r.difficulty || 'general' } } : {}) })),
    })).filter((g) => g.questions.length);
    let res: Awaited<ReturnType<typeof testService.importPaper>>;
    try { res = await testService.importPaper({ categoryId, premium, bankOnly: bankOnly || quizOnly, groups: payload, premiumMock: extraMock ? mockName.trim() || mockDefault : undefined, quizPools: pools, publish: publishNow }); }
    catch (e) { toast({ tone: 'error', title: 'Nothing was imported', description: (e as Error).message }); return; }
    finally { setImporting(false); }
    setResult({ tests: res.tests, count: res.questionCount, reused: res.questionCount - res.newCount, skipped: invalid.length });
    setStep('done');
  };

  const setGroupTags = (g: number, t: { subject?: string; difficulty?: Level }) =>
    setRows((rs) => rs.map((r, i) => (groups[g]?.rows.some((x) => x.i === i) ? { ...r, ...t } : r)));
  const teMissing = paperLang === 'bilingual' ? rows.filter((r) => !r.te?.text.trim()).length : 0;
  const reset = () => { setStep('setup'); setPaper(null); setRows([]); setResult(null); setSkipInvalid(false); setBankOnly(false); setMockName(''); };
  // The file is added in Set up, so there is no separate Upload step.
  const madeTests = result ? joinNames([
    [result.tests.filter((t) => t.kind !== 'premium').length, 'category test'] as const, [result.tests.filter((t) => t.kind === 'premium').length, 'Premium mock'] as const,
  ].filter(([n]) => n).map(([n, w]) => `${n} ${w}${n > 1 ? 's' : ''}`)) + (result.tests.length > 1 ? ' were' : ' was') : '';
  const steps = ['Set up', 'Extract', 'Review tests', 'Import'];
  const stepIndex = { setup: 0, uploading: 1, extracting: 1, review: 2, done: 3 }[step];

  return (
    <>
      <AdminHeader title="Upload question papers" description="Choose where the questions go and what’s in the paper, add the file, then check every question before it’s saved." />

      <ol className="no-scrollbar mb-6 grid grid-cols-4 gap-1.5 overflow-x-auto rounded-2xl border border-line/80 bg-surface p-1.5 shadow-card" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === stepIndex ? 'step' : undefined}
            className={cn('flex min-w-[120px] items-center gap-2.5 rounded-xl px-3 py-2.5 transition-colors duration-300', i === stepIndex ? 'bg-pen-50' : '')}>
            <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold transition-colors duration-300',
              i < stepIndex ? 'bg-ok text-white' : i === stepIndex ? 'bg-brand text-white shadow-[0_6px_14px_-6px_rgb(81_53_217/0.7)]' : 'bg-sunken text-ink-3')}>
              {i < stepIndex ? <LuCheck className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn('text-[13.5px] font-semibold', i === stepIndex ? 'text-pen' : i < stepIndex ? 'text-ink-2' : 'text-ink-3')}>{s}</span>
          </li>
        ))}
      </ol>

      {step === 'setup' && (
        <div className="upload-setup space-y-5">
          {/* Where the questions go */}
          <section className="rounded-2xl border border-line/80 bg-surface p-5 shadow-card sm:p-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[19px] font-semibold text-ink">Where do the questions go?</h2>
              <p className="text-[13px] text-ink-3">Choose one or more.</p>
            </div>
            <DestinationTiles value={dests} onToggle={toggleDest} label="Where the questions go" />
            <p role="status" className={cn('mt-3 text-[13px]', dests.length ? 'text-ink-3' : 'font-semibold text-wrong')}>
              {dests.length ? <>Going to <b className="text-ink">{joinNames(dests.map(destinationName))}</b>. Tick as many as you like; select a box again to turn it off. Each question is saved once.</> : 'Tick at least one place for the questions.'}
            </p>
            {hasTests && pools.length > 0 && (
              <p className="mt-3 flex gap-2 rounded-lg bg-pen-50 p-3 text-[12.5px] leading-relaxed text-ink-2">
                <LuInfo className="mt-0.5 h-4 w-4 shrink-0 text-pen" />
                <span>These questions go into a test too, so each one needs its options (A, B, C, D) and the answer.</span>
              </p>
            )}
            {!noTags && <div className="mt-5 space-y-4 border-t border-line/70 pt-5">
              {!noTags && <div className="grid gap-4 md:grid-cols-3">
                {!kidsOnly && <Field label="Category" hint={teluguOnlyPaper ? 'Telugu-only questions can go into any category.' : undefined}>{(p) => (
                  <Select {...p} className="select-premium" value={target.categoryId} onChange={(e) => {
                    setTarget({ ...target, categoryId: e.target.value, subject: GENERAL });
                    if (lookup.teluguOnly(e.target.value)) setPaperLangState('te');
                  }}>
                    {examCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                )}</Field>}
                <Field label={kidsOnly ? 'Kids quiz topic' : 'Default subcategory'} hint="Applies to every question. Change any question in the review or later in the question bank.">{(p) => (
                  <Select {...p} className="select-premium" value={target.subject} onChange={(e) => setTarget({ ...target, subject: e.target.value })}>
                    {subcategoryOptions(categoryId).map((n) => <option key={n}>{n}</option>)}
                  </Select>
                )}</Field>
                <Field label="Default level">{(p) => (
                  <Select {...p} className="select-premium" value={target.difficulty} onChange={(e) => setTarget({ ...target, difficulty: e.target.value as Level })}>
                    {LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
                  </Select>
                )}</Field>
              </div>}
              {!noTags && !kidsOnly && lookup.teluguOnly(target.categoryId) && (
                <p className="rounded-lg border border-marker/40 bg-marker-50 px-3 py-2 text-[13px] text-ink-2">
                  <strong>Telugu category:</strong> the paper’s questions and options should be in Telugu. These tests are taken in Telugu only, with no English version.
                </p>
              )}
              {pools.includes('kids') && !kidsOnly && <p className="text-[12.5px] leading-relaxed text-ink-3">In the Kids quiz these questions show under General. To pick a Kids quiz topic, upload them with only Kids quiz ticked.</p>}
              {!pools.length && <p className="text-[12.5px] leading-relaxed text-ink-3">Students see questions as General until you press Publish changes in the question bank.</p>}
            </div>}
              {category && hasTests && (
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-paper p-3">
                  {premium ? <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-marker-50 text-marker-ink"><LuCrown className="h-5 w-5" /></span> : <CategoryGlyph icon={category.icon} />}
                  <p className="text-[13px] leading-snug text-ink-2">New tests will be named <span className="font-bold text-ink">{defaultName(0)}</span>{premium ? '' : <>, {defaultName(1).split(' ').pop()} and so on</>}{extraMock && <>, and all the questions also go into <span className="font-bold text-ink">{mockDefault}</span></>}. You can rename them before importing.</p>
                </div>
              )}
          </section>

          {/* What's in the paper */}
          <section className="rounded-2xl border border-line/80 bg-surface p-5 shadow-card sm:p-6">
            <div className="mb-4">
              <h2 className="font-display text-[19px] font-semibold text-ink">What’s in the paper</h2>
              <p className="mt-0.5 text-[13px] text-ink-3">Pick the language and question type. The template on the right changes to match.</p>
            </div>
            <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-ink-2">Paper language</p>
                  <div role="radiogroup" aria-label="Paper language" className="grid grid-cols-1 gap-1 rounded-2xl bg-sunken p-1 sm:grid-cols-3">
                    {([
                      ['en', 'English only', 'Questions and options in English'],
                      ['bilingual', 'English + Telugu', 'Both languages in one file'],
                      ['te', 'Telugu only', 'Questions and options in Telugu'],
                    ] as const).map(([val, label, text]) => (
                      <button key={val} type="button" role="radio" aria-checked={paperLang === val} onClick={() => setPaperLang(val)}
                        className={cn('rounded-xl px-3 py-2.5 text-left transition-[background-color,box-shadow,color] duration-200', paperLang === val ? 'bg-surface shadow-[0_2px_10px_-4px_rgb(23_22_56/0.25)]' : 'hover:bg-surface/60')}>
                        <span className={cn('block text-[14px] font-bold', paperLang === val ? 'text-pen' : 'text-ink-2')}>{label}</span>
                        <span className="block text-[12px] leading-snug text-ink-3">{text}</span>
                      </button>
                    ))}
                  </div>
                </div>
              {quizOnly ? (
                <Field label="Question type in this paper" hint="Quizzes show the question, then its answer. Write each question and its answer, with no options.">{(p) => (
                  <Select {...p} className="select-premium" value="single" disabled><option value="single">{questionTypeLabel.single}</option></Select>
                )}</Field>
              ) : (
                <Field label="Question type in this paper" hint={paperType === 'mixed' ? 'Each question’s type is read from the file (the Type column, or a tag like [True or false]).' : `Questions that don’t name a type are read as ${questionTypeLabel[paperType]}.`}>{(p) => (
                  <Select {...p} className="select-premium" value={paperType} onChange={(e) => setPaperType(e.target.value as QuestionType | 'mixed')}>
                    <option value="mixed">Mixed: different types in one paper</option>
                    {PAPER_TYPES.map((t) => <option key={t} value={t}>{questionTypeLabel[t]}</option>)}
                  </Select>
                )}</Field>
              )}
              {paperLang === 'bilingual' && (
                <p className="flex gap-2 rounded-lg bg-pen-50 p-3 text-[12.5px] leading-relaxed text-ink-2">
                  <LuLanguages className="mt-0.5 h-4 w-4 shrink-0 text-pen" />
                  <span>Write each question and option in English and in Telugu, e.g. <span className="font-semibold">“1. Capital of India? / 1. భారతదేశ రాజధాని ఏది?”</span>. Both are kept on the same question.</span>
                </p>
              )}
              {teluguOnlyPaper && (
                <p className="flex gap-2 rounded-lg border border-marker/40 bg-marker-50 p-3 text-[12.5px] leading-relaxed text-ink-2">
                  <LuLanguages className="mt-0.5 h-4 w-4 shrink-0 text-marker-ink" />
                  <span>{quizOnly
                    ? <>Write each question and its answer in Telugu. Everything else stays as in the template, in English: column names, Type, <b>Answer:</b>, True / False and Explanation.</>
                    : <>Write each question and its options in Telugu. Everything else stays as in the template, in English: column names, Type, <b>Answer:</b> B, True / False and <b>Explanation:</b>.</>}</span>
                </p>
              )}
              </div>
              <div className="tpl-panel rounded-2xl border border-pen/15 p-5">
                <p className="text-[12.5px] font-semibold text-ink-3">Template for this paper</p>
                <p className="mt-1 text-[15px] font-bold leading-snug text-ink" data-testid="template-for">{quizOnly ? `${joinNames(pools.map((p) => QUIZ_POOL_NAMES[p]))}: ${QUIZ_KIND_NAMES.single}` : kindName(tplKind)} · {TEMPLATE_LANGS.find((x) => x.id === tplLang)?.label}</p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                {TEMPLATE_FORMATS.map((f) => {
                  const blocked = f.id === 'pdf' && tplLang !== 'en';
                  return (
                    <Button key={f.id} size="sm" variant="secondary" className="tpl-chip" disabled={blocked || !!tplBusy} loading={tplBusy === f.id}
                      title={blocked ? 'PDF templates are English only: the built-in PDF fonts have no Telugu letters.' : undefined}
                      icon={<LuDownload className="h-3.5 w-3.5" />} onClick={() => downloadTemplate(f.id)} aria-label={`Download ${f.label} template`}>
                      {f.label.split(' ')[0]}
                    </Button>
                  );
                })}
                </div>
                {tplLang !== 'en' && <p className="mt-3 text-[12px] text-ink-3">PDF is English only. For Telugu use Word, Excel, CSV, JSON or text.</p>}
                {!quizOnly && <button type="button" onClick={() => setTemplate('paper')} className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-pen hover:underline"><LuDownload className="h-3.5 w-3.5" />All types and languages</button>}
              </div>
            </div>
          </section>

          {/* The paper */}
          <section className="rounded-2xl border border-line/80 bg-surface shadow-card">
            <div className="p-5 sm:p-6">
              <h2 className="mb-4 font-display text-[19px] font-semibold text-ink">Add the paper</h2>
                <DropZone label={premium ? 'Premium mock paper' : 'Question paper'} required accept={paperFormats} hint={paperLang === 'en' ? 'Excel, CSV, PDF, Word, JSON or text, up to 20 MB' : `One Word, Excel, CSV, JSON or text file ${paperLang === 'te' ? 'written in Telugu' : 'with English and Telugu'}, up to 20 MB`} file={paper}
                  onFile={(f) => pick('paper', f)} onClear={() => setPaper(null)} onTemplate={() => setTemplate('paper')} icon={<LuFileText className="h-5 w-5" />} />
              <div className="mt-4 flex flex-wrap gap-2 text-[12.5px]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-ink-2"><LuClock className="h-3.5 w-3.5 text-pen" />10 minutes per test, set automatically</span>
                {hasTests && <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-ink-2"><LuLayers className="h-3.5 w-3.5 text-pen" />Split into tests of {QUESTIONS_PER_TEST} questions</span>}
              </div>
              {fileError && <p className="mt-4 flex items-center gap-2 rounded-xl bg-wrong-50 p-3 text-sm text-wrong"><LuCircleAlert className="h-4 w-4" />{fileError}</p>}
              <details className="group mt-4 rounded-xl border border-line bg-paper/60 px-4 py-3 text-[13px] leading-relaxed text-ink-2">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-ink"><LuInfo className="h-4 w-4 text-pen" />How to write a Word, PDF or text paper<LuChevronDown className="ml-auto h-4 w-4 text-ink-3 transition-transform group-open:rotate-180" /></summary>
                <p className="mt-2">Number each question (1. …), tag its type ([True or false]), put options on their own lines (A) … B) …) and add a line such as “Answer: B”. Excel, CSV and JSON follow the template’s columns. You can check, retype and fix every question before it is saved.</p>
              </details>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
              <p className="hidden text-[13px] text-ink-3 sm:block">{!dests.length ? 'Tick at least one place for the questions to continue.' : paper ? 'Next, you’ll check every question before it’s saved.' : 'Add the question paper to continue.'}</p>
              <Button variant="brand" size="lg" className="w-full sm:w-auto" disabled={!paper || !dests.length} onClick={() => setStep('uploading')} icon={<LuCloudUpload className="h-4 w-4" />}>Upload and preview</Button>
            </div>
          </section>
        </div>
      )}

      {(step === 'uploading' || step === 'extracting') && paper && (
        <Card className="mx-auto max-w-xl p-6 sm:p-8">
          <div className="space-y-2">
            {[paper].filter(Boolean).map((f) => (
              <div key={f!.name} className="flex items-center gap-3"><LuFileText className="h-7 w-7 text-pen" /><div className="min-w-0"><p className="truncate font-semibold">{f!.name}</p><p className="text-[12.5px] text-ink-3">{fileSize(f!.size)}</p></div></div>
            ))}
          </div>
          <div className="mt-6">
            <div className="mb-2 flex justify-between text-[13px]"><span className="text-ink-2">{step === 'uploading' ? 'Uploading' : 'Uploaded'}</span><span className="tabular text-ink-3">{Math.round(step === 'uploading' ? progress : 100)}%</span></div>
            <Progress value={step === 'uploading' ? progress : 100} label="Upload progress" />
          </div>
          {step === 'extracting' && (
            <ul className="mt-6 space-y-2.5" aria-live="polite">
              {stages.map((s, i) => (
                <li key={s} className={cn('flex items-center gap-2.5 text-sm', i < stage ? 'text-ink' : i === stage ? 'text-ink-2' : 'text-ink-4')}>
                  {i < stage ? <LuCircleCheck className="h-4 w-4 text-ok" /> : i === stage ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-pen border-t-transparent" /> : <span className="h-4 w-4 rounded-full border border-line-strong" />}
                  {s}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {step === 'review' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-4">
            {/* Summary */}
            <section className="review-hero rounded-2xl border border-pen/15 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-ink-3">{joinNames(dests.map(destinationName))}</p>
                  <h2 className="mt-0.5 font-display text-[22px] font-semibold leading-tight text-ink"><span className="tabular">{rows.length}</span> questions from <span className="break-all">{paper?.name}</span></h2>
                </div>
                {!quizOnly && <div className="flex items-center gap-2">
                  <label htmlFor="per-test" className="text-[13px] font-semibold text-ink-2">Split into</label>
                  <div className="w-44"><Select id="per-test" className="select-premium" value={perTest} onChange={(e) => setPerTest(Number(e.target.value))}>
                    <option value={0}>One test</option>
                    {rows.length > QUESTIONS_PER_TEST && <option value={QUESTIONS_PER_TEST}>{QUESTIONS_PER_TEST} per test</option>}
                  </Select></div>
                </div>}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setRf({ ...rf, status: rf.status === 'ready' ? 'all' : 'ready' })} className={cn('stat-chip', rf.status === 'ready' && 'is-on')}><LuCircleCheck className="h-4 w-4 text-ok" /><b className="tabular">{valid.length}</b> ready</button>
                {invalid.length > 0 && <button type="button" onClick={() => setRf({ ...rf, status: rf.status === 'fix' ? 'all' : 'fix' })} className={cn('stat-chip is-bad', rf.status === 'fix' && 'is-on')}><LuCircleAlert className="h-4 w-4 text-wrong" /><b className="tabular">{invalid.length}</b> need fixes</button>}
                {toPremium && <Badge tone="marker"><LuCrown className="h-3 w-3" />Premium mock</Badge>}
                {paperLang === 'bilingual' && <Badge tone={teMissing ? 'neutral' : 'right'}><LuLanguages className="h-3 w-3" />{teMissing ? `Telugu missing on ${teMissing}` : 'Telugu on every question'}</Badge>}
                {paperLang === 'te' && <Badge tone="right"><LuLanguages className="h-3 w-3" />Telugu only</Badge>}
                {pools.map((p) => <Badge key={p} tone="pen">{destinationName(p)}</Badge>)}
              </div>
              {saved.length > 0 && (
                <div className="mt-4 rounded-xl border border-pen/25 bg-surface p-3 text-[13px] text-ink-2">
                  <p className="font-bold text-ink"><span className="tabular">{saved.length}</span> {saved.length > 1 ? 'questions are' : 'question is'} already in the question bank</p>
                  <p className="mt-0.5">Found in: {savedIn.map(([name, n]) => `${name} (${n})`).join(', ')}.</p>
                  <p className="mt-0.5 text-ink-3">{savedOnlyBank ? 'Nothing changes for them.' : 'The saved questions are used here too. They stay in their category, and no second copy is made.'}</p>
                </div>
              )}
            </section>

            {/* Filters, like the question bank */}
            <div className="review-filters sticky top-2 z-10 grid grid-cols-2 gap-2 rounded-2xl border border-line/80 bg-surface/95 p-2 shadow-card backdrop-blur md:grid-cols-[1.6fr_1fr_1fr_auto]">
              <div className="col-span-2 md:col-span-1"><Input value={rf.query} onChange={(e) => setRf({ ...rf, query: e.target.value })} placeholder="Search questions or options" leading={<LuSearch className="h-4 w-4" />} aria-label="Search uploaded questions" /></div>
              <Select aria-label="Status filter" value={rf.status} onChange={(e) => setRf({ ...rf, status: e.target.value as typeof rf.status })}>
                <option value="all">All questions</option><option value="fix">Need fixes</option><option value="ready">Ready</option>
              </Select>
              <Select aria-label="Type filter" value={rf.type} onChange={(e) => setRf({ ...rf, type: e.target.value as typeof rf.type })}>
                <option value="all">All types</option>{[...new Set(rows.map((x) => x.type))].map((t) => <option key={t} value={t}>{typeName(t)}</option>)}
              </Select>
              <Button variant="ghost" size="sm" className="col-span-2 md:col-span-1 md:self-center" onClick={() => setClosed(closed.size ? new Set() : new Set(groups.map((g) => g.index)))}>{closed.size ? 'Expand all' : 'Collapse all'}</Button>
            </div>

            {groups.map((g) => {
              const bad = g.rows.filter(({ r }) => r.errors.length).length;
              const shown = g.rows.filter(({ r }) => rowShown(r)).length;
              const open = !closed.has(g.index);
              if (!shown && (rf.query || rf.status !== 'all' || rf.type !== 'all')) return null;
              return (
                <section key={g.index} className="overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-card">
                  <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                    <button type="button" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} test ${g.index + 1}`} onClick={() => setClosed((c) => { const x = new Set(c); if (x.has(g.index)) x.delete(g.index); else x.add(g.index); return x; })}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white transition-transform">
                      <LuChevronDown className={cn('h-4 w-4 transition-transform duration-200', !open && '-rotate-90')} />
                    </button>
                    <div className="min-w-[200px] flex-1">
                      <Input value={names[g.index] ?? ''} disabled={bankOnly} onChange={(e) => setNames((n) => n.map((x, k) => (k === g.index ? e.target.value : x)))}
                        aria-label={`Name for test ${g.index + 1}`} className="h-10 border-transparent bg-paper font-bold hover:border-line focus:bg-surface" />
                    </div>
                    <span className="rounded-full bg-paper px-3 py-1 text-[12.5px] font-semibold text-ink-2"><span className="tabular">{g.rows.length}</span> questions</span>
                    {bad > 0 && <span className="rounded-full bg-wrong-50 px-3 py-1 text-[12.5px] font-semibold text-wrong"><span className="tabular">{bad}</span> to fix</span>}
                    <span className="flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-[12.5px] font-semibold text-ink-2" aria-label={`Time limit for test ${g.index + 1}`}>
                      <LuClock className="h-3.5 w-3.5 text-pen" /><span className="tabular">{testMinutes()} min</span>
                    </span>
                    <Button size="sm" variant="secondary" icon={<LuEye className="h-4 w-4" />} onClick={() => setPreview(g.index)}>Preview</Button>
                  </div>
                  {open && <div className="border-t border-line/70">
                  {!noTags && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-line/70 bg-paper/70 px-4 py-2 sm:px-5">
                      <span className="text-[12.5px] font-semibold text-ink-3">Set for every question in this test:</span>
                      <TagPickers categoryId={categoryId} label={`all questions in test ${g.index + 1}`}
                        subject={g.rows.every(({ r }) => r.subject === g.rows[0]?.r.subject) ? g.rows[0]?.r.subject ?? GENERAL : GENERAL}
                        difficulty={g.rows.every(({ r }) => r.difficulty === g.rows[0]?.r.difficulty) ? g.rows[0]?.r.difficulty ?? 'general' : 'general'}
                        onChange={(t) => setGroupTags(g.index, t)} />
                    </div>
                  )}
                  <ul className="divide-y divide-line">
                    {g.rows.filter(({ r }) => rowShown(r)).map(({ r, i }) => {
                      const open = openRows.has(r.number);
                      return (
                        <li key={r.number} className={cn('review-row flex items-start gap-3 px-4 py-4 sm:px-5', r.errors.length && 'bg-wrong-50/40')}>
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[12.5px] font-bold tabular text-ink-2">{r.number}</span>
                          <div className="min-w-0 flex-1">
                            {open
                              ? <RowEditor r={r} quiz={quizOnly} onChange={(patch) => update(i, patch)} onRetype={(t) => retype(i, t)} />
                              : <RowSummary r={r} quiz={quizOnly} />}
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                              {!noTags && !r.saved && <TagPickers categoryId={categoryId} subject={r.subject ?? GENERAL} difficulty={r.difficulty ?? 'general'} label={`question ${r.number}`}
                                onChange={(t) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...t } : x)))} />}
                              {r.te && !r.te.text.trim() && <Badge tone="outline">Telugu missing</Badge>}
                              {r.answer && <Badge tone={r.answerSource === 'manual' ? 'violet' : 'neutral'}>
                                {quizOnly && r.options.length === 1 ? 'Answer' : `Answer ${answerLabel(r)}`} {r.answerSource === 'manual' ? 'set by you' : 'from paper'}
                              </Badge>}
                              {r.saved && !r.errors.length && <span className="inline-flex items-center gap-1 font-semibold text-pen"><LuInfo className="h-3.5 w-3.5" />Already in the question bank: {r.saved.where}</span>}
                              {r.errors.map((e) => <span key={e} className="inline-flex items-center gap-1 font-semibold text-wrong"><LuCircleAlert className="h-3.5 w-3.5" />{e}</span>)}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col gap-1">
                            <Button size="icon-sm" variant="ghost" aria-label={open ? 'Done editing' : `Edit question ${r.number}`} onClick={() => toggleRow(r.number)}>
                              {open ? <LuCheck className="h-4 w-4" /> : <LuPencil className="h-4 w-4" />}
                            </Button>
                            <Button size="icon-sm" variant="danger-ghost" aria-label={`Remove question ${r.number}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><LuTrash2 className="h-4 w-4" /></Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  </div>}
                </section>
              );
            })}
            {groups.every((g) => !g.rows.some(({ r }) => rowShown(r))) && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-[14px] text-ink-3">No questions match these filters. <button type="button" className="font-semibold text-pen hover:underline" onClick={() => setRf({ query: '', status: 'all', type: 'all' })}>Clear filters</button></p>}
          </div>

          <aside>
            <Card className="overflow-hidden rounded-2xl xl:sticky xl:top-6">
              <CardHeader title="Import" />
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-3 rounded-xl bg-paper p-3">
                  {category && <CategoryGlyph icon={category.icon} />}
                  <div className="min-w-0 text-[13px]"><p className="font-bold text-ink">{kidsOnly ? 'Kids quiz' : category?.name}</p><p className="text-ink-3">{premiumOnly ? 'Premium mocks are filed here' : pools.length ? 'The questions are filed here' : 'Sorting saves as a draft until you publish'}</p></div>
                  <Button size="sm" variant="ghost" className="ml-auto" icon={<LuFolderTree className="h-4 w-4" />} onClick={() => setStep('setup')}>Change</Button>
                </div>
                {pools.length > 0 && (
                  <p className="rounded-xl border border-pen/30 bg-pen-50/60 p-3 text-[13px] text-ink-2">
                    <span className="block font-bold text-ink">Adds to {joinNames(pools.map((p) => QUIZ_NAMES[p]))}</span>
                    {pools.includes('today') && 'In Today’s quiz they show first today, then join the daily mix. A signed-in student never gets a question they’ve already answered. '}
                    {pools.some((p) => p !== 'today') && `In ${joinNames(pools.filter((p) => p !== 'today').map((p) => QUIZ_NAMES[p]))} they appear straight away, with the answer shown after 10 seconds. `}
                    They also go into the question bank.
                  </p>
                )}
                {!quizOnly && <div className="space-y-2" role="radiogroup" aria-label="Import as">
                  {[[false, `Create ${groups.length} ${publishNow ? '' : 'draft '}${premium ? 'Premium mock' : 'test'}${groups.length > 1 ? 's' : ''}${extraMock ? ' and 1 Premium mock' : ''}`, 'Questions also go into the question bank.'], [true, pools.length ? 'No tests' : 'Question bank only', pools.length ? 'Add to the quizzes and the question bank only.' : 'Add questions without creating tests.']].map(([val, label, text]) => (
                    <button key={String(val)} role="radio" aria-checked={bankOnly === val} onClick={() => setBankOnly(val as boolean)}
                      className={cn('flex w-full items-start gap-3 rounded-xl border p-3 text-left', bankOnly === val ? 'border-pen bg-pen-50/60' : 'border-line hover:border-line-strong')}>
                      <span className={cn('mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border-[1.5px]', bankOnly === val ? 'border-pen' : 'border-ink-4')}>{bankOnly === val && <span className="h-2 w-2 rounded-full bg-pen" />}</span>
                      <span><span className="block text-sm font-bold">{label as string}</span><span className="block text-[12.5px] text-ink-3">{text as string}</span></span>
                    </button>
                  ))}
                </div>}
                {extraMock && !bankOnly && (
                  <Field label="Name of the Premium mock" hint={`One mock with every question, priced at ${inr(lookup.settings().premiumMockPrice)}.`}>{(p) => (
                    <Input {...p} value={mockName} placeholder={mockDefault} onChange={(e) => setMockName(e.target.value)} />
                  )}</Field>
                )}
                {invalid.length > 0 && <Checkbox checked={skipInvalid} onChange={setSkipInvalid} label={`Skip the ${invalid.length} questions that need fixes`} />}
                {!bankOnly && !quizOnly && <Checkbox checked={publishNow} onChange={setPublishNow} label="Publish the tests now, so students see them in Explore" />}
                <Button block size="lg" variant="brand" loading={importing} disabled={valid.length === 0} onClick={confirmImport}>Import {valid.length} questions</Button>
                <Button block variant="ghost" onClick={reset}>Start over</Button>
              </div>
            </Card>
          </aside>
        </div>
      )}

      {step === 'done' && result && (
        <Card className="mx-auto max-w-xl p-8">
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 animate-fill items-center justify-center rounded-full bg-ok text-white"><LuCircleCheck className="h-7 w-7" /></span>
            <h2 className="mt-5 font-display text-2xl font-semibold">{pools.length ? `${result.count} questions added to ${joinNames(pools.map((p) => QUIZ_NAMES[p]))}` : `${result.count} questions imported`}</h2>
            <p className="mt-2 text-ink-3">
              {result.skipped ? `${result.skipped} questions with problems were skipped. ` : ''}
              {result.reused ? `${result.reused} of them were already in the question bank, so they weren’t saved again. ` : ''}
              {result.tests.length
                ? result.tests[0].status === 'published'
                  ? `${madeTests} published${toCategory ? ` (category tests are under ${category?.name})` : ''}. Students can find ${result.tests.length > 1 ? 'them' : 'it'} in Explore now.`
                  : `${madeTests} created as ${result.tests.length > 1 ? 'drafts' : 'a draft'}${toCategory ? ` (category tests are under ${category?.name})` : ''}. Review, price and publish ${result.tests.length > 1 ? 'them' : 'it'} when ready.`
                : 'They’re in the question bank, ready to add to any test.'}
              {!premium && !pools.length && ' Subcategories and levels are saved as drafts: publish them from the question bank.'}
              {pools.length > 0 && ' You can edit or remove them in the question bank.'}
            </p>
          </div>
          {result.tests.length > 0 && (
            <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
              {result.tests.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate font-bold">{t.title}</p><p className="text-[12.5px] text-ink-3">{t.questionIds.length} questions, {testMinutes(t)} min, {t.status === 'published' ? 'published' : 'draft'}</p></div>
                  <Button size="sm" variant="ghost" onClick={() => navigate(`/admin/tests/${t.id}/preview`)}>Preview</Button>
                  <Button size="sm" variant="secondary" onClick={() => navigate(`/admin/tests/${t.id}/edit`)}>Edit</Button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button variant="secondary" onClick={() => navigate(result.tests.length ? '/admin/tests' : pools.length ? ({ today: '/quiz', quiz: '/play', kids: '/kids' } as const)[pools[0]] : '/admin/questions')}>{result.tests.length ? 'Go to tests' : pools.length ? `Open ${QUIZ_NAMES[pools[0]]}` : 'Open question bank'}</Button>
            <Button onClick={reset}>Upload another paper</Button>
          </div>
        </Card>
      )}

      {preview !== null && groups[preview] && (
        <Modal open onClose={() => setPreview(null)} size="lg" title={names[preview] || defaultName(preview)}
          description={`${premium ? 'Premium mock' : category?.name}, ${groups[preview].rows.length} questions, ${testMinutes()} minutes. Correct answers are shown.`}
          footer={<Button onClick={() => setPreview(null)}>Close preview</Button>}>
          {paperLang === 'bilingual' && <Tabs size="sm" className="mb-4 w-fit" value={previewLang} onChange={setPreviewLang} aria-label="Preview language" items={[{ value: 'en', label: 'English' }, { value: 'te', label: 'తెలుగు' }]} />}
          <ol className="space-y-6">
            {groups[preview].rows.map(({ r }, k) => {
              const q = preview_(toQuestion(r, categoryId), k);
              return (
                <li key={r.number} className="rounded-2xl border border-line p-4">
                  <p className="mb-3 flex items-center gap-2 text-[13px] font-bold">Question {k + 1}{r.errors.length > 0 && <Badge tone="wrong">Needs fixes</Badge>}</p>
                  <QuestionStem question={q} compact lang={previewLang} />
                  <div className="mt-4"><OptionList question={q} selected={[]} mode="preview" lang={previewLang} /></div>
                  {r.explanation && <p className="mt-3 rounded-xl bg-marker-50 p-3 text-[13.5px] text-ink-2"><span className="font-bold">Explanation. </span>{r.explanation}</p>}
                </li>
              );
            })}
          </ol>
        </Modal>
      )}

      {template && <TemplateModal initialKind={tplKind} initialLang={tplLang} onClose={() => setTemplate(null)} />}
    </>
  );
}
