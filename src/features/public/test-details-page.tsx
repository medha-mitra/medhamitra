import { LuArrowLeft, LuClock, LuListChecks, LuAward, LuMinus, LuStar, LuUsers, LuLock, LuCircleCheck, LuLanguages, LuCrown } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { lookup, resultService, testService } from '@/services';
import { formatDate, inr, num, difficultyLabel, testMinutes } from '@/lib/utils';
import { trialDaysLeft } from '@/lib/access';
import { LANGS, langName } from '@/lib/lang';
import { NotAvailable } from '@/components/language-buttons';
import { sectionLabel } from '@/lib/sections';
import { Badge, Button, EmptyState, ButtonLink, Skeleton } from '@/components/ui';
import { CategoryGlyph, DifficultyMeter } from '@/components/brand';
import { PageContainer } from '@/components/layout/site-layout';
import { AttemptLine, TestCard } from '@/components/test-card';
import { Leaderboard } from '@/features/study/leaderboard';
import { useStartTest } from '@/features/examination/start-test';

const typeLabels: Record<string, string> = {
  single: 'Single answer', multiple: 'Multiple correct', truefalse: 'True or false', image: 'Image-based',
  passage: 'Passage-based', assertion: 'Assertion and reason', match: 'Match the following',
};

export function TestDetailsPage({ id }: { id: string }) {
  const { user } = useSession();
  const start = useStartTest();
  const { data, loading } = useQuery(() => testService.getTest(id), [id]);
  const related = useQuery(() => data ? testService.listTests({ categories: [data.test.categoryId] }) : Promise.resolve([]), [data?.test.categoryId]);

  if (loading) {
    return <PageContainer className="py-12"><Skeleton className="h-5 w-40" /><Skeleton className="mt-6 h-12 w-2/3" /><Skeleton className="mt-4 h-5 w-1/2" /><Skeleton className="mt-10 h-64 w-full" /></PageContainer>;
  }
  if (!data || data.test.status !== 'published') {
    return <PageContainer className="py-20"><EmptyState title="This test isn’t available" description="It may have been unpublished or removed." action={<ButtonLink to="/explore">Explore tests</ButtonLink>} /></PageContainer>;
  }

  const { test, category, questions } = data;
  const check = resultService.checkStart(user?.id ?? null, test.id);
  const summary = resultService.attemptSummary(user?.id, test.id);
  const totalMarks = questions.length * test.marksPerQuestion;
  const types = [...new Set(questions.map((q) => q.type))];
  const section = lookup.section(test);
  const langs = lookup.langCounts(test);
  const inTest = test.questionIds.length;
  const premium = test.kind === 'premium';

  let access: { title: string; text: string; tone: 'pen' | 'marker' | 'right' };
  if (check.ok && check.via === 'privileged') access = { title: 'Free for you, for life', text: 'Your privileged login opens every test, including paid tests and the Premium Mock, with unlimited attempts and nothing to pay.', tone: 'right' };
  else if (check.ok && check.via === 'purchased') access = { title: 'You own this test', text: 'Attempt it as many times as you like.', tone: 'right' };
  else if (check.ok && check.via === 'trial' && user) access = { title: 'Open during your free trial', text: `${trialDaysLeft(user)} days left. After ${formatDate(user.trialEndsAt)}, buy it once for ${inr(test.price)} to keep unlimited attempts.`, tone: 'pen' };
  else if (check.ok && check.via === 'free-test') access = { title: 'Free test', text: 'Unlimited attempts, always.', tone: 'right' };
  else if (!user) access = test.price > 0
    ? { title: `${inr(test.price)} one-time`, text: `Or sign up: every test is open for your first ${lookup.settings().trialDays} days.`, tone: 'marker' }
    : { title: 'Free with an account', text: `Sign up free. Free tests have unlimited attempts, and every paid test is open for your first ${lookup.settings().trialDays} days.`, tone: 'pen' };
  else access = { title: `${inr(test.price)} one-time`, text: 'Your free trial has ended. Buy once for unlimited attempts.', tone: 'marker' };

  const cta = !check.ok && check.reason === 'needs-purchase' ? `Buy for ${inr(test.price)}` : !user ? 'Log in to start' : summary.count ? 'Retake test' : 'Start test';

  return (
    <>
    <section className="art-page-header relative border-b border-line">
      <PageContainer className="relative pb-14 pt-8 sm:pb-16 sm:pt-10">
        <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />All tests</Link>
        <div className="mt-6 max-w-3xl lg:max-w-[calc(100%-400px)]">
          <div className="flex flex-wrap items-center gap-2.5 text-sm font-semibold text-ink-3">
            {premium ? <><LuCrown className="h-5 w-5 text-marker" /><span className="text-marker-ink">Premium Preparation Mock</span></> : <>
              {category && <CategoryGlyph icon={category.icon} size="sm" />}
              {category && <Link to={`/categories/${category.id}`} className="hover:text-ink">{category.name}</Link>}
              {sectionLabel(section) && <><span className="text-ink-4">/</span><span>{sectionLabel(section)}</span></>}
            </>}
            {test.featured && <Badge tone="outline" className="ml-1">Featured</Badge>}
          </div>
          <h1 className="mt-4 font-display text-[32px] font-semibold leading-[1.06] tracking-[-0.015em] sm:text-[46px]">{test.title}</h1>
          <p className="mt-4 max-w-2xl text-[16.5px] leading-relaxed text-ink-3">{test.description}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-ink-3">
            <span className="inline-flex items-center gap-1.5"><LuUsers className="h-4 w-4" />{num(test.attempts)} attempts</span>
            {test.rating > 0 && <span className="inline-flex items-center gap-1.5"><LuStar className="h-4 w-4 fill-marker text-marker" />{test.rating.toFixed(1)} rating</span>}
            {section.difficulty !== 'general' && <span className="inline-flex items-center gap-1.5 rounded-md bg-sunken px-2 py-0.5"><DifficultyMeter level={section.difficulty} /></span>}
            <span className="inline-flex items-center gap-1.5"><LuLanguages className="h-4 w-4" />{LANGS.map((l, i) => <span key={l} className={langs[l] ? '' : 'text-ink-4'}>{i > 0 && ' · '}<span lang={l}>{langName[l]}</span>{langs[l] ? langs[l] < inTest && ` (${langs[l]} of ${inTest})` : <> <NotAvailable /></>}</span>)}</span>
          </div>
          <AttemptLine testId={test.id} className="mt-4 text-[14px]" />
        </div>
      </PageContainer>
    </section>
    <PageContainer className="pb-8 sm:pb-12">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 pt-8">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: LuListChecks, label: 'Questions', value: questions.length },
              { icon: LuClock, label: 'Duration', value: `${testMinutes(test)} min` },
              { icon: LuAward, label: 'Total marks', value: totalMarks },
              { icon: LuMinus, label: 'Negative marking', value: 'None' },
            ].map(({ icon: I, label, value }) => (
              <div key={label} className="rounded-2xl border border-line/80 bg-surface p-4 shadow-card">
                <dt className="flex items-center gap-2 text-[13px] font-medium text-ink-3"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-pen-50 text-pen"><I className="h-4 w-4" /></span>{label}</dt>
                <dd className="mt-2.5 font-display text-[26px] font-semibold tracking-[-0.015em] tabular">{value}</dd>
              </div>
            ))}
          </dl>

          <section className="mt-6 rounded-2xl border border-line/80 bg-surface p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em]">Before you begin</h2>
            <ol className="mt-4 space-y-3">
              {test.instructions.map((ins, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink-2">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-pen-50 text-[12px] font-bold text-pen-700">{i + 1}</span>
                  {ins}
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-6 rounded-2xl border border-line/80 bg-surface p-6 shadow-card">
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em]">What’s inside</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {section.difficulty !== 'general' && <Badge tone="outline"><DifficultyMeter level={section.difficulty} showLabel={false} />{difficultyLabel[section.difficulty]}</Badge>}
              {types.map((t) => <Badge key={t} tone="outline">{typeLabels[t]}</Badge>)}
              <Badge tone="outline">{test.marksPerQuestion} mark{test.marksPerQuestion > 1 ? 's' : ''} per question</Badge>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:-mt-48 lg:self-start">
          <div className="relative rounded-3xl border border-line/80 bg-surface p-5 shadow-pop sm:p-6">
            <div className="bg-brand-soft -mx-5 -mt-5 mb-5 flex items-center justify-between rounded-t-3xl px-5 py-4 sm:-mx-6 sm:-mt-6 sm:px-6">
              <span className="text-[13px] font-bold text-pen-700">{premium ? 'Premium mock' : test.price ? 'Paid test' : 'Free test'}</span>
              <span className="font-display text-[22px] font-semibold tracking-[-0.01em]">{test.price ? inr(test.price) : '₹0'}</span>
            </div>
            <div className="flex items-start gap-3">
              {access.tone === 'right' ? <LuCircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-ok" /> : access.tone === 'marker' ? <LuLock className="mt-0.5 h-5 w-5 shrink-0 text-marker-ink" /> : <LuCircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-pen" />}
              <div>
                <p className="font-display text-lg font-semibold">{access.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-3">{access.text}</p>
              </div>
            </div>
            <Button block size="lg" variant="brand" className="mt-5" onClick={() => start(test.id)}>{cta}</Button>
            <p className="mt-3 text-center text-[12.5px] text-ink-4">{testMinutes(test)}-minute timer starts when you begin</p>
            {summary.last && (
              <div className="mt-5 border-t border-line pt-4 text-[13px]">
                <div className="flex justify-between text-ink-3"><span>Your attempts</span><span className="font-semibold tabular text-ink">{summary.count}</span></div>
                <div className="mt-1.5 flex justify-between text-ink-3"><span>Last result</span>
                  <Link to={`/results/${summary.last.attemptId}`} className="font-semibold tabular text-pen hover:underline">{summary.last.score}/{summary.last.maxScore} ({summary.last.percentage}%)</Link>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      <section className="mt-14">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.015em]">Leaderboard</h2>
        <p className="mt-1 text-[14.5px] text-ink-3">Top scorers on this test.</p>
        <Leaderboard testId={test.id} limit={5} className="mt-4 max-w-2xl" />
      </section>
      {related.data && related.data.filter((t) => t.id !== test.id).length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-[24px] font-semibold tracking-[-0.015em]">More in {category?.name}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.data.filter((t) => t.id !== test.id).slice(0, 3).map((t) => <TestCard key={t.id} test={t} category={category} />)}
          </div>
        </section>
      )}
    </PageContainer>
    </>
  );
}
