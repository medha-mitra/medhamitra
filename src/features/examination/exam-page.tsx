import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LuChevronLeft, LuChevronRight, LuBookmark, LuBookmarkCheck, LuClock, LuGrid3X3, LuX, LuEraser, LuCircleAlert, LuListChecks, LuAward,
  LuLanguages, LuEye, LuCheck,
} from 'react-icons/lu';
import type { Lang, Question, Test } from '@/types';
import { TYPE_TITLES_TE } from '@/lib/question-types';
import { clearExamSession, loadExamSession, saveExamSession, type ExamSession } from '@/lib/exam-session';
import { ReportButton } from '@/features/study/study-actions';
import { useT } from '@/lib/i18n';
import { inLanguage, LANGS, langName, langNameEn, lastLanguage, otherLang, rememberLanguage } from '@/lib/lang';
import { NotAvailable, pickLanguage } from '@/components/language-buttons';
import { navigate } from '@/app/router';
import { useCountdown, useQuery, useSession } from '@/hooks';
import { lookup, resultService, testService } from '@/services';
import { clock, cn, testMinutes } from '@/lib/utils';
import { Badge, Button, ButtonLink, ConfirmDialog, EmptyState, Modal, Sheet, Skeleton, Spinner, useToast } from '@/components/ui';
import { Logo, LotusMark } from '@/components/brand';
import { OptionList, QuestionStem, questionTypeLabel } from './question-view';

type Status = 'answered' | 'unanswered' | 'unvisited' | 'review' | 'answered-review';

function statusOf(qid: string, answers: Record<string, string[]>, marked: Set<string>, visited: Set<string>): Status {
  const a = (answers[qid] ?? []).length > 0;
  if (marked.has(qid)) return a ? 'answered-review' : 'review';
  if (a) return 'answered';
  return visited.has(qid) ? 'unanswered' : 'unvisited';
}

// Standard Indian exam palette: green answered, red not answered, grey not visited, purple marked.
const paletteStyle: Record<Status, string> = {
  answered: 'border-ok bg-ok text-white',
  unanswered: 'border-wrong bg-wrong text-white',
  unvisited: 'border-line-strong bg-sunken text-ink-2',
  review: 'border-review bg-review text-white',
  'answered-review': 'border-review bg-review text-white',
};

const legend: { s: Status; label: string }[] = [
  { s: 'answered', label: 'Answered' },
  { s: 'unanswered', label: 'Not answered' },
  { s: 'unvisited', label: 'Not visited' },
  { s: 'review', label: 'Marked for review' },
  { s: 'answered-review', label: 'Answered and marked' },
];

export function ExamPage({ testId }: { testId: string }) {
  const { user } = useSession();
  const { data, loading } = useQuery(() => testService.getTest(testId), [testId]);
  // A test left unfinished (refresh, closed tab, lost connection) picks up where it stopped.
  const [saved, setSaved] = useState<ExamSession | null>(() => (user ? loadExamSession(user.id, testId) : null));
  const [step, setStep] = useState<'language' | 'rules'>('language');
  const [lang, setLang] = useState<Lang>(() => saved?.lang ?? (user ? lastLanguage(user.id, testId) : 'en'));
  const [paper, setPaper] = useState<{ sittingId?: string; startMs: number; questions: Question[]; lang: Lang } | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allowed] = useState(() => resultService.checkStart(user?.id ?? null, testId));

  // Resume: ask the server for the same questions the student started with, even if they were edited since.
  const resume = useCallback(async (s: ExamSession, fallback: Question[]) => {
    setError(null);
    try {
      const questions = s.sittingId ? await resultService.resumeTest(s.sittingId) : fallback.filter((q) => inLanguage(q, s.lang));
      if (questions?.length) return setPaper({ sittingId: s.sittingId, startMs: s.startMs, questions, lang: s.lang });
      clearExamSession(user!.id, testId); setSaved(null);
    } catch (e) { setError((e as Error).message); }
  }, [user, testId]);
  const ready = !!data;
  useEffect(() => { if (ready && saved && !paper) void resume(saved, data!.questions); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = async (l: Lang) => {
    if (starting) return;
    setStarting(true); setError(null);
    try {
      const p = await resultService.startTest(testId, l);
      rememberLanguage(user!.id, testId, l);
      setPaper({ ...p, lang: l });
    } catch (e) { setError((e as Error).message); }
    finally { setStarting(false); }
  };

  // Once the test is running, nothing that changes in the background touches it.
  if (paper && data) return <ExamRunner test={data.test} questions={paper.questions} sittingId={paper.sittingId} startedMs={paper.startMs} userId={user!.id} lang={paper.lang} resume={saved} />;
  if (loading) return <div className="mx-auto max-w-2xl px-5 py-20"><Skeleton className="h-8 w-2/3" /><Skeleton className="mt-6 h-48 w-full" /></div>;
  if (!data) return <div className="mx-auto max-w-xl px-5 py-24"><EmptyState title="Test not found" action={<ButtonLink to="/explore">Explore tests</ButtonLink>} /></div>;
  if (saved) {
    return error
      ? <div className="mx-auto max-w-xl px-5 py-24"><EmptyState title="Couldn’t reopen your test" description={`${error} Your answers are saved in this browser.`} action={<Button onClick={() => void resume(saved, data.questions)}>Try again</Button>} /></div>
      : <div className="mx-auto max-w-2xl px-5 py-20"><Skeleton className="h-8 w-2/3" /><Skeleton className="mt-6 h-48 w-full" /></div>;
  }
  if (!allowed.ok) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24">
        <EmptyState title={allowed.reason === 'login' ? 'Log in to take this test' : 'Buy this test to take it'}
          description={allowed.reason === 'login' ? `Tests need a free account. New accounts get ${lookup.settings().trialDays} days with every test open.` : 'Your free trial has ended. Buy the test once for unlimited attempts.'}
          action={<ButtonLink to={`/tests/${testId}`}>Back to test details</ButtonLink>} />
      </div>
    );
  }
  const counts = lookup.langCounts(data.test);
  const chosen = pickLanguage(lang, counts);
  if (step === 'language') {
    return <LanguageStep test={data.test} counts={counts} total={data.test.questionIds.length} value={chosen} onChange={setLang} onContinue={() => { setLang(chosen); setStep('rules'); }} />;
  }
  return <ExamIntro test={data.test} count={counts[chosen]} lang={chosen} starting={starting} error={error} onChangeLang={() => setStep('language')} onStart={() => void begin(chosen)} />;
}

/** Step 1: choose the test language. Defaults to the language last used for this test. */
function LanguageStep({ test, counts, total, value, onChange, onContinue }: {
  test: Test; counts: Record<Lang, number>; total: number; value: Lang; onChange: (l: Lang) => void; onContinue: () => void;
}) {
  const note = (l: Lang) => (!counts[l] ? `This test has no ${langNameEn[l]} questions yet.` : counts[l] === total ? `All ${total} questions` : `${counts[l]} of ${total} questions are in ${langNameEn[l]}. You get those ${counts[l]}.`);
  return (
    <div className="art-page min-h-screen">
      <header className="flex h-16 items-center justify-between border-b border-line px-5 sm:px-8">
        <Logo />
        <ButtonLink to={`/tests/${test.id}`} variant="ghost" size="sm">Cancel</ButtonLink>
      </header>
      <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
        <p className="text-sm text-ink-3">{test.title}</p>
        <h1 className="mt-2 flex items-center gap-3 font-display text-[30px] font-semibold leading-tight tracking-[-0.015em] sm:text-[36px]">
          <LuLanguages className="h-8 w-8 shrink-0 text-pen" />Choose your test language
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">Every question and option will be in this language. Where a question exists in both, you can glance at the other one during the test.</p>
        <div role="radiogroup" aria-label="Test language" className="mt-8 grid gap-3 sm:grid-cols-2">
          {LANGS.map((l) => {
            const off = !counts[l];
            const on = value === l && !off;
            return (
              <button key={l} role="radio" aria-checked={on} disabled={off} onClick={() => onChange(l)}
                className={cn('flex items-start gap-3 rounded-xl border-2 bg-surface p-4 text-left transition-colors', off ? 'cursor-not-allowed border-dashed border-line-strong bg-sunken' : on ? 'border-pen shadow-card' : 'border-line hover:border-line-strong')}>
                <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-pen bg-pen text-white' : 'border-ink-4')}>
                  {on && <LuCheck className="h-3 w-3" />}
                </span>
                <span className="min-w-0">
                  <span className={cn('flex flex-wrap items-center gap-2 text-[19px] font-bold', off ? 'text-ink-3' : 'text-ink')}><span lang={l}>{langName[l]}</span>{off && <NotAvailable />}</span>
                  {l === 'te' && <span className="block text-[13px] text-ink-3">Telugu</span>}
                  <span className="mt-1.5 block text-[13px] leading-snug text-ink-3">{note(l)}</span>
                </span>
              </button>
            );
          })}
        </div>
        <Button size="lg" className="mt-10 w-full sm:w-auto" disabled={!counts[value]} onClick={onContinue} iconRight={<LuChevronRight className="h-4 w-4" />}>Continue to instructions</Button>
      </main>
    </div>
  );
}

function ExamIntro({ test, count, lang, starting, error, onChangeLang, onStart }: { test: Test; count: number; lang: Lang; starting: boolean; error: string | null; onChangeLang: () => void; onStart: () => void }) {
  return (
    <div className="art-page min-h-screen">
      <header className="flex h-16 items-center justify-between border-b border-line px-5 sm:px-8">
        <Logo />
        <ButtonLink to={`/tests/${test.id}`} variant="ghost" size="sm">Cancel</ButtonLink>
      </header>
      <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
        <p className="text-sm text-ink-3">You’re about to start</p>
        <h1 className="mt-2 font-display text-[30px] font-semibold leading-tight tracking-[-0.015em] sm:text-[38px]">{test.title}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
          <LuLanguages className="h-4 w-4 text-ink-4" />Test language: <span className="font-semibold text-ink">{langNameEn[lang]}</span>
          <button onClick={onChangeLang} className="rounded font-medium text-pen hover:underline">Change</button>
        </p>
        <dl className="mt-8 grid grid-cols-3 border-l border-t border-line">
          {[[LuListChecks, 'Questions', count], [LuClock, 'Time', `${testMinutes(test)} min`], [LuAward, 'Marks', count * test.marksPerQuestion]].map(([I, l, v]) => {
            const Icon = I as typeof LuClock;
            return (
              <div key={l as string} className="border-b border-r border-line bg-surface p-4">
                <dt className="flex items-center gap-1.5 text-[13px] text-ink-3"><Icon className="h-4 w-4" />{l as string}</dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular">{v as string}</dd>
              </div>
            );
          })}
        </dl>
        <ul className="mt-8 space-y-3">
          {test.instructions.map((i) => <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-4" />{i}</li>)}
          <li className="flex gap-3 text-[15px] leading-relaxed text-ink-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-4" />On a keyboard, press A to D to choose an option and the arrow keys to move between questions.</li>
        </ul>
        <p className="mt-6 flex items-center gap-2 rounded-lg bg-ok-50 px-3.5 py-2.5 text-sm text-ok"><LuCheck className="h-4 w-4" />No negative marking. A wrong answer scores zero, so attempt every question.</p>
        {error && <p role="alert" className="mt-6 rounded-lg bg-wrong-50 px-3.5 py-2.5 text-sm text-wrong">The test couldn’t start. {error}</p>}
        <Button size="lg" className="mt-10 w-full sm:w-auto" loading={starting} onClick={onStart}>Begin test, start the {testMinutes(test)}-minute timer</Button>
      </main>
    </div>
  );
}

function ExamRunner({ test, questions, sittingId, startedMs, userId, lang, resume }: { test: Test; questions: Question[]; sittingId?: string; startedMs: number; userId: string; lang: Lang; resume: ExamSession | null }) {
  const toast = useToast();
  const t = useT();
  const [index, setIndex] = useState(() => Math.min(resume?.index ?? 0, questions.length - 1));
  /** Quick view: show the current question in the other language, for reading only. */
  const [peek, setPeek] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Record<string, string[]>>(resume?.answers ?? {});
  const [marked, setMarked] = useState<Set<string>>(new Set(resume?.marked));
  const [visited, setVisited] = useState<Set<string>>(new Set(resume?.visited ?? [questions[0]?.id]));
  const [palette, setPalette] = useState(false);
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [exit, setExit] = useState(false);
  const [submitting, setSubmitting] = useState<null | 'manual' | 'auto'>(null);
  const startMs = useRef(startedMs);
  const startedAt = useRef(new Date(startMs.current).toISOString());
  // The clock never pauses: time left is always counted from the original start.
  const [remaining] = useState(() => Math.max(0, Math.round(testMinutes(test) * 60 - (Date.now() - startMs.current) / 1000)));

  useEffect(() => {
    if (resume) toast({ tone: 'info', title: 'Test resumed', description: 'Your answers were saved. The timer kept running while you were away.' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    saveExamSession(userId, test.id, { startMs: startMs.current, answers, marked: [...marked], visited: [...visited], index, lang, sittingId });
  }, [answers, marked, visited, index, lang, userId, test.id, sittingId]);

  const submit = useCallback(async (auto: boolean) => {
    setConfirm(false);
    setSubmitting(auto ? 'auto' : 'manual');
    try {
      const attempt = await resultService.submitAttempt({
        userId, testId: test.id, startedAt: startedAt.current, answers, marked: [...marked],
        timeTakenSec: Math.min(testMinutes(test) * 60, Math.round((Date.now() - startMs.current) / 1000)), autoSubmitted: auto, language: lang, sittingId, paper: questions,
      });
      clearExamSession(userId, test.id);
      navigate(`/results/${attempt.id}`, { replace: true });
    } catch (e) {
      setSubmitting(null);
      toast({ tone: 'error', title: 'Submission failed', description: `${(e as Error).message} Your answers are still here. Try submitting again.` });
    }
  }, [answers, marked, test, userId, toast, lang, sittingId, questions]);

  const left = useCountdown(remaining, () => submit(true), !submitting);
  const q = questions[index];
  const status = useMemo(() => questions.map((x) => statusOf(x.id, answers, marked, visited)), [questions, answers, marked, visited]);
  const answeredCount = status.filter((s) => s === 'answered' || s === 'answered-review').length;
  const unansweredIdx = status.map((s, i) => (s === 'answered' || s === 'answered-review' ? -1 : i)).filter((i) => i >= 0);

  const go = useCallback((i: number) => {
    if (i < 0 || i >= questions.length) return;
    setDir(i > index ? 1 : -1);
    setIndex(i);
    setVisited((v) => new Set(v).add(questions[i].id));
    setPalette(false);
    setPeek(false);
  }, [index, questions]);

  const toggle = useCallback((optionId: string) => {
    setAnswers((a) => {
      const cur = a[q.id] ?? [];
      const next = q.type === 'multiple' ? (cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId]) : cur[0] === optionId ? [] : [optionId];
      return { ...a, [q.id]: next };
    });
  }, [q]);

  const toggleMark = () => setMarked((m) => { const n = new Set(m); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; });
  const clear = () => setAnswers((a) => ({ ...a, [q.id]: [] }));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (submitting || confirm || exit || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      const idx = ['a', 'b', 'c', 'd', 'e'].indexOf(k);
      if (idx >= 0 && q.options[idx] && !peek) toggle(q.options[idx].id);
      else if (e.key === 'ArrowRight') go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [q, index, toggle, go, submitting, confirm, exit, peek]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!submitting) { e.preventDefault(); } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [submitting]);

  const low = left <= 60;
  const other = otherLang(lang);
  const otherAvailable = inLanguage(q, other);
  const viewLang: Lang = peek && otherAvailable ? other : lang;
  const isMarked = marked.has(q.id);
  const selected = answers[q.id] ?? [];

  const Palette = (
    <div className="exam-palette">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Questions</p>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-3">
          <input type="checkbox" className="accent-[var(--color-pen)]" checked={onlyUnanswered} onChange={(e) => setOnlyUnanswered(e.target.checked)} />
          Unanswered only
        </label>
      </div>
      <ul className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-5">
        {questions.map((x, i) => {
          if (onlyUnanswered && !unansweredIdx.includes(i)) return null;
          return (
            <li key={x.id}><button onClick={() => go(i)} aria-current={i === index ? 'step' : undefined}
              aria-label={`Question ${i + 1}, ${legend.find((l) => l.s === status[i])!.label}`}
              className={cn('relative flex aspect-square w-full items-center justify-center rounded-xl border text-[13.5px] font-bold tabular transition-all hover:scale-105',
                paletteStyle[status[i]], i === index && 'ring-2 ring-pen ring-offset-2 ring-offset-surface')}>
              {i + 1}
              {status[i] === 'answered-review' && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-ok" />}
            </button></li>
          );
        })}
      </ul>
      {onlyUnanswered && unansweredIdx.length === 0 && <p className="mt-3 text-[13px] text-ok">Every question has an answer.</p>}
      <ul className="mt-5 grid grid-cols-1 gap-2 border-t border-line pt-4 text-[12.5px] text-ink-2">
        {legend.map((l) => (
          <li key={l.s} className="flex items-center gap-2">
            <span className={cn('relative h-4 w-4 rounded-md border', paletteStyle[l.s])}>{l.s === 'answered-review' && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-surface bg-ok" />}</span>{l.label}
            <span className="ml-auto tabular text-ink-3">{status.filter((s) => s === l.s).length}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="exam-shell art-page flex min-h-screen flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      {/* Top bar: timer always visible */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface shadow-[0_1px_8px_rgb(14_20_53/0.04)]">
        <div className="mx-auto flex h-14 w-full max-w-[1680px] items-center gap-3 px-3 sm:h-16 sm:px-6 lg:px-8">
          <button onClick={() => setExit(true)} className="rounded-lg p-2 text-ink-3 hover:bg-sunken hover:text-ink" aria-label="Exit test"><LuX className="h-5 w-5" /></button>
          <LotusMark size={34} className="hidden sm:block" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold text-ink sm:text-[15px]">{test.title}</p>
            <p className="text-[12px] text-ink-3 tabular">{answeredCount} of {questions.length} answered</p>
          </div>
          <div role="timer" aria-live={low ? 'assertive' : 'off'} aria-label={`Time left ${clock(left)}`}
            className={cn('flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-[17px] font-bold tabular sm:text-[19px]', low ? 'animate-pulse bg-wrong text-white' : 'bg-night text-white')}>
            <LuClock className="h-4 w-4" />{clock(left)}
          </div>
          <Button size="sm" className="hidden sm:inline-flex" onClick={() => setConfirm(true)}>{t('Submit test')}</Button>
        </div>
        <div className="h-1 bg-sunken"><div className="bg-brand h-full transition-[width] duration-500" style={{ width: `${(answeredCount / questions.length) * 100}%` }} /></div>
      </header>

      {/* Laptop and desktop: the paper fills the screen below the bar (question panel + palette, no page scroll);
          only the question area scrolls if a question is long. Phones scroll as a normal page. */}
      <div className="mx-auto grid w-full max-w-[1680px] flex-1 grid-cols-1 gap-6 px-3 py-5 pb-28 sm:px-6 sm:py-8 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-5 lg:px-8 lg:py-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <main className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
          <div key={q.id} className={cn('exam-paper rounded-2xl border border-line/80 bg-surface p-4 shadow-card sm:p-7 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:p-0', dir === 1 ? 'animate-slide-left' : 'animate-slide-right')}>
            <div className="mb-5 flex flex-wrap items-center gap-2.5 text-[13px] lg:mb-0 lg:border-b lg:border-line/70 lg:px-12 lg:py-4">
              <span className="rounded-full bg-brand px-3 py-1 text-[12.5px] font-bold text-white shadow-[0_4px_12px_-4px_rgb(81_53_217/0.6)]">Question {index + 1}</span><span className="font-semibold text-ink-3">of {questions.length}</span>
              <Badge tone="neutral" className="ml-1">{lang === 'te' ? TYPE_TITLES_TE[q.type] : questionTypeLabel[q.type]}</Badge>
              <span className="ml-auto flex gap-1.5 text-[12px] font-bold"><span className="rounded-md bg-ok-50 px-1.5 py-0.5 text-ok">+{test.marksPerQuestion}</span></span>
            </div>
            <div className="exam-type lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:px-12 lg:py-10 scrollbar-thin">
            {/* The question starts at the top, in a comfortable reading width; long ones scroll. */}
            <div className="lg:w-full lg:max-w-[960px]">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <button onClick={() => setPeek((p) => !p)} aria-pressed={peek && otherAvailable} disabled={!otherAvailable}
                className={cn('inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold transition-colors',
                  !otherAvailable ? 'cursor-not-allowed border-dashed border-line-strong bg-sunken text-ink-4' : peek ? 'border-pen bg-pen text-white' : 'border-line bg-surface text-ink-2 hover:border-pen/50 hover:text-pen')}>
                <LuEye className="h-4 w-4" />{peek && otherAvailable ? `Back to ${langNameEn[lang]}` : <>Quick view in <span lang={other}>{langName[other]}</span></>}
                {!otherAvailable && <NotAvailable />}
              </button>
              {peek && otherAvailable && <p role="status" className="text-[13px] text-ink-3">For reading only. You answer in {langNameEn[lang]}.</p>}
            </div>
            <QuestionStem question={q} lang={viewLang} />
            <div className="mt-6"><OptionList question={q} selected={selected} onToggle={toggle} lang={viewLang} readOnly={peek && otherAvailable} /></div>
            </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line/70 pt-5 lg:mt-0 lg:bg-paper/50 lg:px-12 lg:py-4">
              <Button variant={isMarked ? 'soft' : 'secondary'} size="sm" onClick={toggleMark} aria-pressed={isMarked}
                icon={isMarked ? <LuBookmarkCheck className="h-4 w-4" /> : <LuBookmark className="h-4 w-4" />}
                className={isMarked ? 'bg-review text-white hover:bg-review hover:brightness-110' : ''}>
                {t(isMarked ? 'Marked for review' : 'Mark for review')}
              </Button>
              <Button variant="ghost" size="sm" onClick={clear} disabled={!selected.length} icon={<LuEraser className="h-4 w-4" />}>{t('Clear answer')}</Button>
              <ReportButton questionId={q.id} testId={test.id} />
              <div className="ml-auto hidden gap-2 lg:flex">
                <Button variant="secondary" onClick={() => go(index - 1)} disabled={index === 0} icon={<LuChevronLeft className="h-4 w-4" />}>{t('Previous')}</Button>
                {index < questions.length - 1
                  ? <Button onClick={() => go(index + 1)} iconRight={<LuChevronRight className="h-4 w-4" />}>{t('Next')}</Button>
                  : <Button onClick={() => setConfirm(true)}>Review and submit</Button>}
              </div>
            </div>
          </div>
        </main>
        <aside className="hidden lg:flex lg:min-h-0 lg:flex-col">
          <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line/80 bg-surface shadow-card">
            <div className="exam-palette-wrap min-h-0 flex-1 overflow-y-auto p-5 scrollbar-thin">{Palette}</div>
            <div className="border-t border-line p-5"><Button block size="lg" onClick={() => setConfirm(true)}>{t('Submit test')}</Button></div>
          </div>
        </aside>
      </div>

      {/* Mobile bottom bar: previous / palette / next, all thumb-reachable */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2.5 lg:hidden" aria-label="Question navigation">
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <Button variant="secondary" size="lg" className="w-14 px-0" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous question"><LuChevronLeft className="h-5 w-5" /></Button>
          <Button variant="secondary" size="lg" className="flex-1" onClick={() => setPalette(true)} icon={<LuGrid3X3 className="h-4 w-4" />}>
            <span className="tabular">{index + 1} / {questions.length}</span>
          </Button>
          {index < questions.length - 1
            ? <Button size="lg" className="flex-1" onClick={() => go(index + 1)} iconRight={<LuChevronRight className="h-5 w-5" />}>{t('Next')}</Button>
            : <Button size="lg" className="flex-1" onClick={() => setConfirm(true)}>Submit</Button>}
        </div>
      </nav>

      <Sheet open={palette} onClose={() => setPalette(false)} side="bottom" title="Question palette">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <span className="font-display text-lg font-semibold">Go to question</span>
          <button onClick={() => setPalette(false)} className="rounded-md p-2 text-ink-3 hover:bg-sunken" aria-label="Close palette"><LuX className="h-5 w-5" /></button>
        </div>
        <div className="px-5 py-5">{Palette}</div>
        <div className="border-t border-line p-4"><Button block size="lg" onClick={() => { setPalette(false); setConfirm(true); }}>{t('Submit test')}</Button></div>
      </Sheet>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Submit your test?" size="sm"
        description={`You have ${clock(left)} left. You can’t change answers after submitting.`}
        footer={<>
          <Button variant="secondary" onClick={() => setConfirm(false)}>Keep working</Button>
          <Button data-autofocus onClick={() => submit(false)}>{t('Submit test')}</Button>
        </>}>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[['Answered', answeredCount, 'text-pen'], ['Unanswered', questions.length - answeredCount, 'text-wrong'], ['For review', marked.size, 'text-review']].map(([l, v, c]) => (
            <div key={l as string} className="rounded-lg bg-paper px-2 py-3">
              <dd className={cn('font-display text-2xl font-semibold tabular', c as string)}>{v as number}</dd>
              <dt className="mt-0.5 text-[12px] text-ink-3">{l as string}</dt>
            </div>
          ))}
        </dl>
        {unansweredIdx.length > 0 && (
          <div className="mt-4">
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2"><LuCircleAlert className="h-4 w-4 text-wrong" />Unanswered questions</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {unansweredIdx.map((i) => (
                <button key={i} onClick={() => { setConfirm(false); go(i); }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-wrong/60 text-[13px] font-semibold text-wrong hover:bg-wrong-50">{i + 1}</button>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={exit} onClose={() => setExit(false)} title="Leave this test?" tone="danger" confirmLabel="Leave without submitting"
        description="Your answers won’t be saved and this attempt won’t count. The timer keeps running while this dialog is open."
        onConfirm={() => { clearExamSession(userId, test.id); navigate(`/tests/${test.id}`); }} />

      <Modal open={!!submitting} onClose={() => {}} dismissible={false} size="sm">
        <div className="flex flex-col items-center py-6 text-center">
          <Spinner className="h-8 w-8 text-pen" />
          <p className="mt-4 font-display text-xl font-semibold">{submitting === 'auto' ? 'Time’s up. Submitting your answers' : 'Submitting your answers'}</p>
          <p className="mt-1 text-sm text-ink-3">Calculating your score…</p>
        </div>
      </Modal>
    </div>
  );
}
