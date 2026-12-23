import { useMemo, useState } from 'react';
import { LuArrowLeft, LuRotateCcw, LuCheck, LuX, LuMinus, LuLightbulb, LuClock, LuTrophy, LuLanguages } from 'react-icons/lu';
import type { Lang, QuestionOutcome, Result } from '@/types';
import { hasTelugu, langName } from '@/lib/lang';
import { BookmarkButton, ReportButton } from '@/features/study/study-actions';
import { Leaderboard } from '@/features/study/leaderboard';
import { Link } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { lookup, resultService } from '@/services';
import { cn, formatDate, formatDateTime, minutesLabel, num } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, CardHeader, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { Donut, LineChart, RankBars, ScoreRing } from '@/components/charts';
import { PageContainer } from '@/components/layout/site-layout';
import { OptionList, QuestionStem } from '@/features/examination/question-view';
import { useStartTest } from '@/features/examination/start-test';

const outcomeStyle: Record<QuestionOutcome, { label: string; tone: 'right' | 'wrong' | 'neutral'; icon: typeof LuCheck; dot: string }> = {
  correct: { label: 'Correct', tone: 'right', icon: LuCheck, dot: 'border-ok bg-ok text-white' },
  incorrect: { label: 'Incorrect', tone: 'wrong', icon: LuX, dot: 'border-wrong bg-wrong text-white' },
  unattempted: { label: 'Not attempted', tone: 'neutral', icon: LuMinus, dot: 'border-line-strong bg-surface text-ink-3' },
};

function verdict(p: number) {
  if (p >= 85) return 'Excellent work.';
  if (p >= 65) return 'Strong attempt.';
  if (p >= 45) return 'Good progress.';
  return 'Keep practising.';
}

export function ResultPage({ attemptId }: { attemptId: string }) {
  const { user } = useSession();
  const { data, loading } = useQuery(() => resultService.getResult(attemptId, user!.id), [attemptId, user?.id]);
  if (loading) return <PageContainer className="py-12"><Skeleton className="h-6 w-48" /><Skeleton className="mt-6 h-56 w-full" /><Skeleton className="mt-6 h-96 w-full" /></PageContainer>;
  if (!data) return <PageContainer className="py-20"><EmptyState title="Result not found" description="This attempt doesn’t exist or belongs to another account." action={<ButtonLink to="/results">All results</ButtonLink>} /></PageContainer>;
  return <ResultView key={attemptId} result={data.result} attemptNumber={data.attemptNumber} totalAttempts={data.totalAttempts} />;
}

function ResultView({ result: r, attemptNumber, totalAttempts }: { result: Result; attemptNumber: number; totalAttempts: number }) {
  const start = useStartTest();
  const settings = lookup.settings();
  // Results open in the language the test was taken in; students can switch.
  const [lang, setLang] = useState<Lang>(r.attempt.language ?? 'en');
  const teCount = r.perQuestion.filter((p) => hasTelugu(p.question)).length;

  return (
    <PageContainer className="py-8 sm:py-12">
      <Link to="/results" className="inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />All results</Link>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-ink-3">
            Attempt {attemptNumber} of {totalAttempts} · {formatDateTime(r.attempt.submittedAt)}{r.attempt.autoSubmitted && ', submitted when time ran out'}
          </p>
          <h1 className="mt-1 font-display text-[28px] font-semibold leading-tight tracking-[-0.015em] sm:text-[36px]">{r.test.title}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<LuRotateCcw className="h-4 w-4" />} onClick={() => start(r.test.id)}>Retake test</Button>
          <ButtonLink to="/explore">Find next test</ButtonLink>
        </div>
      </div>

      {/* Score summary */}
      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="bg-hero relative flex flex-col items-center gap-6 overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:flex-row sm:p-8">
          <div className="bg-grid absolute inset-0" aria-hidden />
          <div className="relative"><ScoreRing dark value={r.percentage} size={152} stroke={12} label={<>
            <span className="font-display text-[36px] font-semibold leading-none tracking-[-0.01em] tabular">{r.score}</span>
            <span className="mt-1 text-[13px] text-white/60">of {r.maxScore} marks</span>
          </>} /></div>
          <div className="relative text-center sm:text-left">
            <p className="font-display text-[26px] font-semibold tracking-[-0.015em]">{verdict(r.percentage)}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-white/70">
              You scored {r.percentage}% with {r.accuracy}% accuracy on the questions you attempted.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm font-semibold sm:justify-start">
              {settings.showLeaderboards && <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1"><LuTrophy className="h-4 w-4 text-marker" />{r.percentile} percentile</span>}
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1"><LuClock className="h-4 w-4 text-white/70" />{minutesLabel(r.attempt.timeTakenSec)}</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {([['Correct', r.correct, 'text-ok', `+${num(r.correct * r.test.marksPerQuestion)} marks`],
            ['Incorrect', r.incorrect, 'text-wrong', 'No penalty'],
            ['Not attempted', r.unattempted, 'text-ink-2', '0 marks'],
            ['Accuracy', `${r.accuracy}%`, 'text-ink', `${r.correct} of ${r.correct + r.incorrect} attempted`]] as const).map(([l, v, c, s]) => (
            <Card key={l} className="p-4">
              <p className="text-[13px] text-ink-3">{l}</p>
              <p className={cn('mt-1.5 font-display text-[28px] font-semibold leading-none tabular', c)}>{v}</p>
              <p className="mt-1.5 text-[12.5px] text-ink-4">{s}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Answer map — outcome per question */}
      <Card className="mt-4 p-5">
        <p className="text-sm font-medium text-ink">Question by question</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {r.perQuestion.map((p, i) => (
            <a key={p.question.id} href={`#q-${i + 1}`}
              onClick={(e) => { e.preventDefault(); document.getElementById(`q-${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
              title={`Question ${i + 1}: ${outcomeStyle[p.outcome].label}`}
              className={cn('flex h-9 w-9 items-center justify-center rounded-xl border text-[13px] font-bold tabular hover:ring-2 hover:ring-ink/20', outcomeStyle[p.outcome].dot)}>
              {i + 1}
            </a>
          ))}
        </div>
      </Card>

      <PerformanceCharts r={r} />

      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold tracking-[-0.01em]">Leaderboard</h2>
        <p className="mt-1 text-[14.5px] text-ink-3">Ranked by each student’s best score on this test, then by time taken.</p>
        <Leaderboard testId={r.test.id} className="mt-4" />
      </section>

      <DetailedReview r={r} lang={lang} onLang={setLang} teCount={teCount} showExplanations={settings.showExplanations} />
    </PageContainer>
  );
}

function PerformanceCharts({ r }: { r: Result }) {
  const { user } = useSession();
  const history = useQuery(() => resultService.listUserResults(user!.id), [user?.id]);
  const bySubject = useMemo(() => {
    const m = new Map<string, { c: number; n: number }>();
    for (const p of r.perQuestion) {
      const cat = lookup.category(p.question.categoryId)?.name ?? 'Other';
      const e = m.get(cat) ?? { c: 0, n: 0 };
      e.n += 1; if (p.outcome === 'correct') e.c += 1;
      m.set(cat, e);
    }
    return [...m.entries()].map(([label, e]) => ({ label, value: Math.round((e.c / e.n) * 100) })).sort((a, b) => b.value - a.value);
  }, [r]);
  const trend = (history.data ?? []).slice(0, 8).reverse();

  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl font-semibold tracking-[-0.01em]">Performance</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Answer breakdown" />
          <div className="p-5">
            <Donut size={140} data={[
              { label: 'Correct', value: r.correct, color: 'var(--color-ok)' },
              { label: 'Incorrect', value: r.incorrect, color: 'var(--color-wrong)' },
              { label: 'Not attempted', value: r.unattempted, color: 'var(--color-line-strong)' },
            ]} centre={<><span className="font-display text-xl font-semibold tabular">{r.correct}/{r.perQuestion.length}</span><span className="text-[12px] text-ink-3">correct</span></>} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Accuracy by subject" description="Share of questions answered correctly" />
          <div className="p-5"><RankBars items={bySubject} format={(v) => `${v}%`} /></div>
        </Card>
        <Card>
          <CardHeader title="Your score trend" description="Percentage across recent attempts" />
          <div className="p-5">
            {trend.length > 1
              ? <LineChart height={180} labels={trend.map((t) => formatDate(t.result.attempt.submittedAt, { day: 'numeric', month: 'short' }))} series={[{ name: 'Score', values: trend.map((t) => t.result.percentage) }]} format={(v) => `${v}%`} area />
              : <p className="py-10 text-center text-sm text-ink-3">Take another test to see your trend.</p>}
          </div>
        </Card>
      </div>
    </section>
  );
}

function DetailedReview({ r, lang, onLang, teCount, showExplanations }: {
  r: Result; lang: Lang; onLang: (l: Lang) => void; teCount: number; showExplanations: boolean;
}) {
  const teluguOnly = lookup.teluguOnlyTest(r.test.categoryId, r.perQuestion.map((p) => p.question));
  const [filter, setFilter] = useState<'all' | QuestionOutcome>('all');
  const items = r.perQuestion.map((p, i) => ({ ...p, n: i + 1 })).filter((p) => filter === 'all' || p.outcome === filter);
  return (
    <section className="mt-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-2xl font-semibold tracking-[-0.01em]">Answer review</h2>
        {/* Telugu category tests are Telugu only: no language switch. */}
        {!teluguOnly && <div className="flex flex-wrap items-center gap-2">
          <LuLanguages className="h-4 w-4 text-ink-3" aria-hidden />
          <Tabs value={lang} onChange={onLang} size="sm" aria-label="Review language" items={[
            { value: 'en', label: 'English' },
            { value: 'te', label: langName.te },
          ]} />
        </div>}
      </div>
      {!teluguOnly && lang === 'te' && teCount < r.perQuestion.length && (
        <p className="mt-3 rounded-lg bg-sunken px-3.5 py-2.5 text-[13.5px] text-ink-2">
          {teCount === 0 ? 'Telugu hasn’t been added for these questions yet, so they show in English.' : `Telugu is available for ${teCount} of ${r.perQuestion.length} questions. The rest show in English.`}
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <Tabs value={filter} onChange={setFilter} size="sm" items={[
          { value: 'all', label: 'All', count: r.perQuestion.length },
          { value: 'correct', label: 'Correct', count: r.correct },
          { value: 'incorrect', label: 'Incorrect', count: r.incorrect },
          { value: 'unattempted', label: 'Skipped', count: r.unattempted },
        ]} />
      </div>
      <div className="mt-5 space-y-4">
        {items.length === 0 && <EmptyState title="No questions in this group" description="Choose another filter to keep reviewing." />}
        {items.map((p) => {
          const o = outcomeStyle[p.outcome];
          const Icon = o.icon;
          return (
            <Card key={p.question.id} id={`q-${p.n}`} className="scroll-mt-24 p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-semibold text-ink">Question {p.n}</span>
                <Badge tone={o.tone}><Icon className="h-3.5 w-3.5" />{o.label}</Badge>
                <span className="ml-auto flex items-center gap-1"><BookmarkButton questionId={p.question.id} /><ReportButton questionId={p.question.id} testId={r.test.id} /></span>
                <span className={cn('font-medium tabular', p.marks > 0 ? 'text-ok' : p.marks < 0 ? 'text-wrong' : 'text-ink-3')}>
                  {p.marks > 0 ? `+${p.marks}` : p.marks} marks
                </span>
              </div>
              <QuestionStem question={p.question} compact lang={lang} />
              <div className="mt-5"><OptionList question={p.question} selected={p.selected} mode="review" lang={lang} /></div>
              {showExplanations && p.question.explanation && (
                <div className="mt-5 flex gap-3 rounded-lg bg-marker-50 p-4">
                  <LuLightbulb className="mt-0.5 h-5 w-5 shrink-0 text-marker-ink" />
                  <div className="text-[14.5px] leading-relaxed text-ink-2"><span className="font-semibold text-ink">Explanation. </span>{p.question.explanation}</div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}

