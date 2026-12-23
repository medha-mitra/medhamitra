import { useMemo } from 'react';
import { LuArrowRight, LuCalendar, LuCrown, LuHourglass, LuTarget, LuMapPin, LuClipboardCheck, LuTrendingUp, LuFlame, LuCheck } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { lookup, paymentService, resultService, studyService, testService } from '@/services';
import { cn, formatDate, inr } from '@/lib/utils';
import { trialActive, trialDaysLeft, userTypeLabel, userTypeOf } from '@/lib/access';
import type { User } from '@/types';
import { Avatar, Badge, ButtonLink, Card, CardHeader, CardGridSkeleton, EmptyState, Progress, RowsSkeleton, Stat } from '@/components/ui';
import { LineChart, RankBars } from '@/components/charts';
import { TestCard } from '@/components/test-card';
import { PageContainer } from '@/components/layout/site-layout';
import { TodaysQuiz } from '@/features/quiz/todays-quiz';

const typeTone = { registered: 'pen', paid: 'right', privileged: 'marker' } as const;

/** Day streak with the last seven days, and whether today's test is done. */
function StreakCard({ userId, className }: { userId: string; className?: string }) {
  const st = studyService.streak(userId);
  return (
    <Card className={cn('flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5', className)}>
      <div className="flex items-center gap-4">
        <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', st.days ? 'bg-marker text-[#15192b] shadow-[0_0_24px_-4px_var(--frame-gold)]' : 'bg-sunken text-ink-3')}><LuFlame className="h-6 w-6" /></span>
        <div>
          <p className="font-display text-[26px] font-semibold leading-none tabular">{st.days} <span className="text-[15px] font-medium text-ink-3">day streak</span></p>
          <p className="mt-1.5 text-[13px] text-ink-3">{st.doneToday ? 'Today’s goal is done. Come back tomorrow to keep it going.' : st.days ? 'Take one test today to keep your streak.' : 'Take one test a day to start a streak.'}</p>
        </div>
      </div>
      <ol className="flex gap-1.5 sm:ml-auto" aria-label="Last seven days">
        {st.week.map((d, i) => (
          <li key={i} className="flex flex-col items-center gap-1">
            <span className={cn('flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-bold', d.done ? 'bg-marker text-[#15192b]' : i === 6 ? 'border-2 border-dashed border-marker/70 text-ink-3' : 'bg-sunken text-ink-4')}>{d.done ? <LuCheck className="h-4 w-4" aria-label="Test taken" /> : ''}</span>
            <span className="text-[11px] text-ink-3" aria-hidden>{d.day}</span>
          </li>
        ))}
      </ol>
      {!st.doneToday && lookup.dailyTest() && <ButtonLink to={`/tests/${lookup.dailyTest()!.id}`} size="sm" className="sm:ml-2">Today’s Daily Mix</ButtonLink>}
    </Card>
  );
}

/** What this student can take right now: lifetime, trial days left, or free + owned tests. */
export function AccessCard({ user: u, className }: { user: User; className?: string }) {
  const s = lookup.settings();
  const owned = lookup.ownedTestIds(u.id).size;
  if (u.privileged) {
    return (
      <Card className={cn('p-4 sm:p-5', className)}>
        <p className="flex items-center gap-1.5 text-[13px] text-ink-3"><LuCrown className="h-4 w-4 text-marker" />Your access</p>
        <p className="mt-2 font-display text-[26px] font-semibold leading-none">Lifetime, every test</p>
        <p className="mt-2 text-[13px] text-ink-3">Privileged login: unlimited attempts on free, paid and premium tests.</p>
      </Card>
    );
  }
  if (trialActive(u)) {
    const left = trialDaysLeft(u);
    return (
      <Card className={cn('p-4 sm:p-5', className)}>
        <p className="flex items-center gap-1.5 text-[13px] text-ink-3"><LuHourglass className="h-4 w-4 text-pen" />Free trial</p>
        <p className="mt-2 font-display text-[26px] font-semibold leading-none">{left} {left === 1 ? 'day' : 'days'} left</p>
        <Progress className="mt-3" value={((s.trialDays - left) / s.trialDays) * 100} label="Trial days used" />
        <p className="mt-2 text-[13px] text-ink-3">Every test is open, as many times as you like, until {formatDate(u.trialEndsAt)}.</p>
      </Card>
    );
  }
  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <p className="flex items-center gap-1.5 text-[13px] text-ink-3"><LuHourglass className="h-4 w-4 text-ink-4" />Trial ended {formatDate(u.trialEndsAt)}</p>
      <p className="mt-2 font-display text-[26px] font-semibold leading-none">Free tests: unlimited</p>
      <p className="mt-2 text-[13px] text-ink-3">{owned ? `Plus ${owned} paid test${owned > 1 ? 's' : ''} you own, with unlimited attempts.` : 'Buy any paid test once for unlimited attempts.'}</p>
    </Card>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  const { user } = useSession();
  const u = user!;
  const results = useQuery(() => resultService.listUserResults(u.id), [u.id]);
  const tests = useQuery(() => testService.listTests({ sort: 'popular' }), []);
  const purchases = useQuery(() => paymentService.listPurchases(u.id), [u.id]);
  const settings = lookup.settings();
  const cats = lookup.categories();

  const list = results.data ?? [];
  const avg = list.length ? Math.round(list.reduce((n, r) => n + r.result.percentage, 0) / list.length) : 0;
  const best = list.reduce((m, r) => Math.max(m, r.result.percentage), 0);
  const type = userTypeOf(u, lookup.purchases());
  const triedIds = new Set(list.map((r) => r.result.test.id));
  const owned = lookup.ownedTestIds(u.id);

  const subjects = useMemo(() => {
    const m = new Map<string, { c: number; n: number }>();
    for (const { result } of list) for (const p of result.perQuestion) {
      const name = cats.find((c) => c.id === p.question.categoryId)?.name ?? 'Other';
      const e = m.get(name) ?? { c: 0, n: 0 }; e.n++; if (p.outcome === 'correct') e.c++; m.set(name, e);
    }
    return [...m.entries()].filter(([, e]) => e.n >= 2).map(([label, e]) => ({ label, value: Math.round((e.c / e.n) * 100) })).sort((a, b) => b.value - a.value).slice(0, 5);
  }, [list, cats]);

  const recommended = useMemo(() => {
    const weak = subjects.at(-1)?.label;
    const weakCat = cats.find((c) => c.name === weak)?.id;
    return (tests.data ?? []).filter((t) => !triedIds.has(t.id)).sort((a, b) => Number(b.categoryId === weakCat) - Number(a.categoryId === weakCat)).slice(0, 3);
  }, [tests.data, subjects, cats, triedIds]);
  const available = (tests.data ?? []).filter((t) => t.price === 0 && !triedIds.has(t.id) && !recommended.includes(t)).slice(0, 3);
  const trend = [...list].reverse().slice(-8);

  return (
    <PageContainer className="py-8 sm:py-10">
      <div className="bg-hero relative overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:p-9">
        <div className="bg-grid absolute inset-0" aria-hidden />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-white/60">{formatDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1 className="mt-1 font-display text-[30px] font-semibold tracking-[-0.015em] sm:text-[40px]">{greeting()}, {u.name.split(' ')[0]}.</h1>
            <p className="mt-1.5 max-w-xl text-[15.5px] text-white/70">{list.length ? `You’ve completed ${list.length} test${list.length === 1 ? "" : "s"} with an average of ${avg}%. Pick up with a recommendation below.` : 'Start your first test to see your progress here.'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/tests/t24" variant="glass">Today’s Daily Mix</ButtonLink>
            <ButtonLink to="/explore" variant="brand" iconRight={<LuArrowRight className="h-4 w-4" />}>Find a test</ButtonLink>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          <AccessCard user={u} className="col-span-2" />
          <StreakCard userId={u.id} className="col-span-2 md:order-last md:col-span-4" />
          <Stat label="Tests completed" value={results.data ? list.length : '–'} icon={<LuClipboardCheck className="h-4 w-4" />} />
          <Stat label="Average score" value={results.data ? `${avg}%` : '–'} sub={list.length ? `Best ${best}%` : undefined} icon={<LuTrendingUp className="h-4 w-4" />} />
        </div>
        <Card className="flex items-center gap-4 p-4 sm:p-5">
          <Avatar name={u.name} size={52} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold">{u.name}</p><Badge tone={typeTone[type]}>{userTypeLabel[type]}</Badge></div>
            <div className="mt-1 space-y-0.5 text-[13px] text-ink-3">
              {u.targetExam && <p className="flex items-center gap-1.5"><LuTarget className="h-3.5 w-3.5" />{u.targetExam}</p>}
              <p className="flex items-center gap-1.5"><LuMapPin className="h-3.5 w-3.5" />{u.city}</p>
              <p className="flex items-center gap-1.5"><LuCalendar className="h-3.5 w-3.5" />Joined {formatDate(u.joinedAt)}</p>
            </div>
          </div>
          <Link to="/profile" className="self-start text-[13px] font-medium text-pen hover:underline">Edit</Link>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="Recent performance" description="Score on each of your recent tests" />
          <div className="p-5 pt-4">
            {results.loading ? <div className="skeleton h-[200px] rounded-lg" />
              : trend.length > 1 ? <LineChart height={210} labels={trend.map((r) => formatDate(r.result.attempt.submittedAt, { day: 'numeric', month: 'short' }))}
                  series={[{ name: 'Score', values: trend.map((r) => r.result.percentage) }]} format={(v) => `${v}%`} area />
              : <p className="py-16 text-center text-sm text-ink-3">Complete two tests to see a trend.</p>}
          </div>
        </Card>
        <Card>
          <CardHeader title="Subject strengths" description="Accuracy across all attempts" />
          <div className="p-5 pt-4">{subjects.length ? <RankBars items={subjects} format={(v) => `${v}%`} /> : <p className="py-16 text-center text-sm text-ink-3">Your strengths appear after a few tests.</p>}</div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Recent attempts" action={<Link to="/results" className="text-sm font-medium text-pen hover:underline">All results</Link>} />
        {results.loading ? <RowsSkeleton rows={3} /> : list.length === 0 ? (
          <div className="p-5"><EmptyState title="No attempts yet" description="Your results will appear here after your first test." action={<ButtonLink to="/tests/t24">Try the Daily Mix</ButtonLink>} /></div>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {list.slice(0, 4).map(({ result: r }) => (
              <li key={r.attempt.id}>
                <Link to={`/results/${r.attempt.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-paper">
                  <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] font-display text-[14px] font-semibold tabular',
                    r.percentage >= 70 ? 'border-ok text-ok' : r.percentage >= 45 ? 'border-pen text-pen' : 'border-wrong text-wrong')}>{Math.round(r.percentage)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{r.test.title}</p>
                    <p className="text-[13px] text-ink-3">{formatDate(r.attempt.submittedAt)}, {r.score}/{r.maxScore} marks</p>
                  </div>
                  <LuArrowRight className="h-4 w-4 shrink-0 text-ink-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_1fr]">
        <TodaysQuiz />
        <div>
          <h2 className="font-display text-[24px] font-semibold tracking-[-0.015em]">A quick warm-up</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-3">Today’s quiz is five questions from different subjects. It’s the same for every student today, so you can compare notes with friends.</p>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-3">When you’re warmed up, take a full timed test from the recommendations below.</p>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.015em]">Recommended for you</h2>
        <p className="mt-1 text-[15px] text-ink-3">{subjects.length ? `Picked to strengthen ${subjects.at(-1)!.label}, your lowest-scoring subject.` : 'Popular tests you haven’t tried yet.'}</p>
        {tests.loading ? <CardGridSkeleton count={3} className="mt-5" /> : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((t) => <TestCard key={t.id} test={t} category={cats.find((c) => c.id === t.categoryId)} owned={owned.has(t.id)} />)}
          </div>
        )}
      </section>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="flex items-end justify-between">
            <h2 className="font-display text-[24px] font-semibold tracking-[-0.015em]">Free tests to try</h2>
            <Link to="/explore" className="text-sm font-medium text-pen hover:underline">Browse all</Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {available.slice(0, 2).map((t) => <TestCard key={t.id} test={t} category={cats.find((c) => c.id === t.categoryId)} variant="compact" />)}
          </div>
        </section>
        <section>
          <h2 className="font-display text-[24px] font-semibold tracking-[-0.015em]">Purchased tests</h2>
          <Card className="mt-5">
            {purchases.loading ? <RowsSkeleton rows={2} /> : (purchases.data ?? []).length === 0 ? (
              <div className="p-5 text-center text-sm text-ink-3">
                <p>You haven’t bought any tests yet.</p>
                <p className="mt-1">Paid tests cost {inr(settings.paidTestPrice)}; the Premium Mock is {inr(settings.premiumMockPrice)}.</p>
                <ButtonLink to="/explore" variant="secondary" size="sm" className="mt-4">See paid tests</ButtonLink>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {purchases.data!.map((p) => (
                  <li key={p.id}>
                    <Link to={`/tests/${p.testId}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-paper">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.test?.title}</p>
                        <p className="text-[12.5px] text-ink-3">Unlimited attempts · bought {formatDate(p.createdAt)}</p>
                      </div>
                      <span className="text-sm tabular text-ink-2">{inr(p.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </PageContainer>
  );
}
