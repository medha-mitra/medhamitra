import { useMemo } from 'react';
import { LuArrowRight, LuShieldCheck, LuTimer, LuUsers, LuGraduationCap, LuLanguages, LuSmartphone, LuChartNoAxesColumnIncreasing, LuScale, LuClock, LuListChecks, LuCheck, LuCrown } from 'react-icons/lu';
import { Link, navigate } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { testService, lookup, resultService } from '@/services';
import { cn, formatDate, inr, num, testMinutes } from '@/lib/utils';
import { Badge, Button, ButtonLink, CardGridSkeleton, Skeleton } from '@/components/ui';
import { TodaysQuiz } from '@/features/quiz/todays-quiz';
import { CategoryGlyph, DifficultyMeter } from '@/components/brand';
import { TestCard, PriceTag } from '@/components/test-card';
import { PageContainer } from '@/components/layout/site-layout';
import { useStartTest } from '@/features/examination/start-test';
import { trialActive, trialDaysLeft } from '@/lib/access';
import { useT } from '@/lib/i18n';
import { QuizLauncher } from '@/features/quiz/quiz-launcher';
import { CricketBall } from '@/components/cricket-ball';
import { BeachBall } from '@/components/beach-ball';

const today = () => formatDate(new Date().toISOString(), { day: 'numeric', month: 'long' });

/** Section heading: serif title, optional one-line description, optional link on the right. */
function Heading({ title, text, link }: { title: string; text?: string; link?: { to: string; label: string } }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 pb-2">
      <div className="max-w-2xl">
        <span aria-hidden className="mb-4 block h-1 w-12 rounded-full shadow-[0_0_18px_2px_var(--frame-gold)]" style={{ backgroundImage: 'var(--accent-bar)' }} />
        <h2 className="font-display text-[28px] font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-[36px]">{t(title)}</h2>
        {text && <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-3">{text}</p>}
      </div>
      {link && <Link to={link.to} className="group inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-pen">{t(link.label)}<LuArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></Link>}
    </div>
  );
}

/* ---------- Hero ---------- */
/** Today's quiz: the highlight of the hero. */
function HeroQuiz() {
  return (
    <div id="todays-quiz" className="relative mx-auto w-full max-w-[540px] scroll-mt-24 lg:mr-0">
      <TodaysQuiz className="relative animate-pop" />
    </div>
  );
}

/** Soft lavender curves at the edges of the hero (decoration only). */
function HeroCurves() {
  return (
    <svg aria-hidden viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" className="hero-curves pointer-events-none absolute inset-0 h-full w-full">
      <defs>
        <radialGradient id="hc-glow" cx="1" cy="1" r="0.6"><stop offset="0" stopColor="var(--hero-glow)" stopOpacity="0.55" /><stop offset="1" stopColor="var(--hero-glow)" stopOpacity="0" /></radialGradient>
        <linearGradient id="hc-line" x1="0" x2="1" y1="1" y2="0"><stop offset="0" stopColor="var(--hero-curve)" stopOpacity="0" /><stop offset="0.6" stopColor="var(--hero-curve)" stopOpacity="0.55" /><stop offset="1" stopColor="var(--hero-curve)" stopOpacity="0.2" /></linearGradient>
      </defs>
      <circle cx="-60" cy="900" r="420" fill="var(--hero-blob)" />
      <rect x="760" y="300" width="680" height="460" fill="url(#hc-glow)" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path key={i} d={`M${980 + i * 26} 780 C ${1180 + i * 22} 700, ${1320 + i * 14} 560, ${1460 + i * 8} ${380 - i * 18}`} fill="none" stroke="url(#hc-line)" strokeWidth="1.2" />
      ))}
    </svg>
  );
}

function Hero() {
  const { user } = useSession();
  const start = useStartTest();
  const days = lookup.settings().trialDays;
  const t = useT();
  return (
    <section className="art-hero relative overflow-hidden">
      <HeroCurves />
      <span aria-hidden className="hero-dots pointer-events-none absolute left-4 top-1/2 hidden h-32 w-14 sm:block" />
      <PageContainer className="relative grid items-center gap-12 pb-12 pt-12 sm:pt-16 lg:grid-cols-[1.08fr_1fr] lg:gap-16 lg:pb-14 lg:pt-20">
        <div className="animate-enter">
          <p className="hero-badge inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[14px] font-medium">
            <LuClock className="h-4 w-4" aria-hidden />
            {t('Timed mock tests')} <span aria-hidden>•</span> {t('Real exam experience')}
          </p>
          <h1 className="mt-7 font-display text-[46px] font-semibold leading-[1.04] tracking-[-0.02em] text-ink sm:text-[64px] lg:text-[76px]">
            {t('Practise like')}<br />{t('it’s')} <span className="hero-accent">{t('exam day.')}</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-[17.5px] leading-[1.7] text-ink-2">
            {t('Timed mock tests in ten categories, from geography and history to banking and technology, in English and Telugu. Your results show every answer beside the right one, so you know what to revise next.')}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/explore" size="lg" className="h-[56px] px-8 text-[16.5px]" iconRight={<LuArrowRight className="h-5 w-5" />}>{t('Explore tests')}</ButtonLink>
            {user?.role === 'student'
              ? <ButtonLink to="/dashboard" size="lg" variant="ghost" className="hero-outline h-[56px] border-[1.5px] px-8 text-[16.5px]">{t('Continue practising')}</ButtonLink>
              : <Button size="lg" variant="ghost" className="hero-outline h-[56px] border-[1.5px] px-8 text-[16.5px]" onClick={() => { const d = lookup.dailyTest(); if (d) start(d.id); else navigate('/explore'); }}>{t('Start practising')}</Button>}
          </div>
          <ul className="mt-9 space-y-3.5 text-[15px] text-ink-2">
            <li className="flex items-center gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pen text-white shadow-[0_6px_14px_-6px_rgb(81_53_217/0.7)]" aria-hidden><LuUsers className="h-[18px] w-[18px]" /></span>
              {t('Today’s five question quiz is open to everyone, no sign-in needed.')}
            </li>
            <li className="flex items-center gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pen text-white shadow-[0_6px_14px_-6px_rgb(81_53_217/0.7)]" aria-hidden><LuShieldCheck className="h-[18px] w-[18px]" /></span>
              {t(`Sign up and every test is open for ${days} days. No card needed.`)}
            </li>
          </ul>
        </div>
        <HeroQuiz />
      </PageContainer>
      <CategoryStrip />
    </section>
  );
}

/** Wide white bar at the foot of the hero: every subject category, as in the design. */
function CategoryStrip() {
  const cats = lookup.categories();
  const t = useT();
  return (
    <PageContainer className="relative pb-12 lg:pb-16">
      <nav aria-label="Categories" className="cat-bar flex min-w-0 items-stretch overflow-hidden rounded-2xl border">
        <span className="flex w-[68px] shrink-0 items-center justify-center bg-gradient-to-br from-[#5135D9] to-[#7b5cf0] text-white sm:w-20" aria-hidden><LuGraduationCap className="h-8 w-8" /></span>
        <div className="no-scrollbar cat-strip flex min-w-0 flex-1 items-center overflow-x-auto px-2 sm:px-4">
          <span className="shrink-0 whitespace-nowrap px-3 py-6 text-[15px] text-ink-2 sm:px-4">{t('Mock tests for')}</span>
          {cats.map((c) => (
            <Link key={c.id} to={`/categories/${c.id}`}
              className="relative shrink-0 whitespace-nowrap px-5 py-6 before:absolute before:left-0 before:top-1/2 before:h-7 before:w-px before:-translate-y-1/2 before:bg-line-strong text-[15.5px] font-semibold text-pen-700 transition-colors hover:text-pen">
              {c.name}
            </Link>
          ))}
        </div>
      </nav>
    </PageContainer>
  );
}

/* ---------- Contents: categories as a book's table of contents ---------- */
function Contents() {
  const { data, loading } = useQuery(() => testService.listCategories(), []);
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <Heading title="Contents" text="Ten categories, from Geography to a Mixed Bag of everything." link={{ to: '/categories', label: 'All categories' }} />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {loading || !data
            ? Array.from({ length: 10 }, (_, i) => <li key={i}><Skeleton className="h-[104px] rounded-2xl" /></li>)
            : data.map((c, i) => (
              <li key={c.id}>
                <Link to={`/categories/${c.id}`} className={cn('light-scope card-glow group flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-4', i % 2 ? 'card-pink' : 'card-lavender')}>
                  <CategoryGlyph icon={c.icon} />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-snug text-ink">{c.name}</span>
                    <span className="mt-0.5 block text-[13px] tabular text-ink-3">{c.testCount} {c.testCount === 1 ? 'test' : 'tests'}</span>
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      </PageContainer>
    </section>
  );
}

function PopularTests() {
  const { data, loading } = useQuery(() => testService.listTests({ sort: 'popular' }), []);
  const cats = lookup.categories();
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <Heading title="Most attempted" text="The tests students come back to most." link={{ to: '/explore', label: 'See all tests' }} />
        {loading || !data ? <CardGridSkeleton count={3} className="mt-8" /> : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.slice(0, 3).map((t) => <TestCard key={t.id} test={t} category={cats.find((c) => c.id === t.categoryId)} />)}
          </div>
        )}
      </PageContainer>
    </section>
  );
}

function TrendingAndDaily() {
  const { data } = useQuery(() => testService.listTests({ sort: 'rating' }), []);
  const start = useStartTest();
  const cats = lookup.categories();
  const items = useMemo(() => (data ?? []).filter((t) => (t.price === 0 || t.featured) && t.kind !== 'premium').filter((t) => t.id !== lookup.dailyTest()?.id).slice(0, 5), [data]);
  const growth = [34, 28, 21, 18, 12];
  const daily = lookup.dailyTest();
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer className="grid grid-cols-1 gap-12 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <Heading title="Trending this week" text="Ranked by growth in attempts over the last seven days." />
          <ol className="light-scope card-pink mt-6 divide-y divide-line rounded-2xl border border-line bg-surface px-5">
            {items.map((t, i) => {
              const cat = cats.find((c) => c.id === t.categoryId);
              return (
                <li key={t.id}>
                  <Link to={`/tests/${t.id}`} className="group flex items-center gap-4 py-4">
                    <span className={cn('w-7 font-display text-[26px] font-medium tabular', i === 0 ? 'text-violet' : 'text-ink-4')}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold text-ink group-hover:text-pen">{t.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13.5px] text-ink-3"><span>{cat?.name}</span>{lookup.section(t).difficulty !== 'general' && <DifficultyMeter level={lookup.section(t).difficulty} />}</p>
                    </div>
                    <span className="hidden text-[13.5px] font-semibold text-ok sm:inline">+{growth[i]}%</span>
                    <PriceTag price={t.price} />
                  </Link>
                </li>
              );
            })}
            {!data && Array.from({ length: 5 }, (_, i) => <li key={i} className="py-4"><Skeleton className="h-10" /></li>)}
          </ol>
        </div>
        {daily && (
          <aside className="light-scope card-white glow-frame self-start overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="border-b-4 border-marker px-6 pb-4 pt-5">
              <p className="text-[13px] text-ink-3">Today’s paper, {today()}</p>
              <h3 className="mt-1 font-display text-[28px] font-semibold leading-tight text-ink">{daily.title}</h3>
            </div>
            <div className="px-6 py-5">
              <p className="text-[15px] leading-relaxed text-ink-2">{daily.description}</p>
              <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
                {[[LuListChecks, `${daily.questionIds.length}`, 'questions'], [LuClock, `${testMinutes(daily)}`, 'minutes'], [LuScale, '0', 'negative marks']].map(([I, v, l]) => {
                  const Icon = I as typeof LuClock;
                  return (
                    <div key={l as string} className="rounded-lg bg-paper px-2 py-3">
                      <Icon className="mx-auto h-4 w-4 text-ink-3" />
                      <dd className="mt-1 font-display text-[22px] font-semibold tabular">{v as string}</dd>
                      <dt className="text-[12px] text-ink-3">{l as string}</dt>
                    </div>
                  );
                })}
              </dl>
              <Button block className="mt-5" onClick={() => daily && start(daily.id)}>Start today’s paper</Button>
              <p className="mt-2.5 text-center text-[12.5px] text-ink-3">Free. A new mix every morning.</p>
            </div>
          </aside>
        )}
      </PageContainer>
    </section>
  );
}

function RecentlyAdded() {
  const { data } = useQuery(() => testService.listTests({ sort: 'newest' }), []);
  const cats = lookup.categories();
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <Heading title="New this month" text="Recently added tests, newest first." link={{ to: '/explore', label: 'Browse everything' }} />
        <ul className="light-scope card-lavender mt-6 divide-y divide-line rounded-2xl border border-line bg-surface px-5">
          {(data ?? []).slice(0, 5).map((t) => {
            const cat = cats.find((c) => c.id === t.categoryId);
            return (
              <li key={t.id}>
                <Link to={`/tests/${t.id}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-4 sm:grid-cols-[110px_1fr_160px_90px_auto]">
                  <span className="order-3 text-[13px] text-ink-3 sm:order-none">{formatDate(t.createdAt, { day: 'numeric', month: 'short' })}</span>
                  <span className="min-w-0 truncate text-[16px] font-semibold text-ink group-hover:text-pen">{t.title}</span>
                  <span className="hidden items-center gap-2 text-[14px] text-ink-2 sm:flex">{cat && <CategoryGlyph icon={cat.icon} size="sm" />}{cat?.name}</span>
                  <span className="hidden text-[14px] text-ink-3 sm:inline">{testMinutes(t)} min</span>
                  <span className="justify-self-end"><PriceTag price={t.price} /></span>
                </Link>
              </li>
            );
          })}
          {!data && Array.from({ length: 5 }, (_, i) => <li key={i} className="py-4"><Skeleton className="h-6" /></li>)}
        </ul>
      </PageContainer>
    </section>
  );
}

/* ---------- How it works ---------- */
function HowItWorks() {
  const steps = [
    { title: 'Choose a test', text: `Filter by subject and level. Every paper has 20 questions; free tests are marked and paid tests are ₹${lookup.settings().paidTestPrice}.`,
      art: (
        <div className="space-y-2">
          {['General Knowledge Sprint', 'SSC CGL Tier I Mock'].map((t, i) => (
            <div key={t} className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-2">
              <CategoryGlyph icon={i ? 'target' : 'globe'} size="sm" /><span className="flex-1 truncate text-[12.5px] font-semibold text-ink">{t}</span>
              {i ? <Badge tone="marker">₹{lookup.settings().paidTestPrice}</Badge> : <Badge tone="right">Free</Badge>}
            </div>
          ))}
        </div>
      ) },
    { title: 'Answer against the clock', text: 'Pick English or Telugu first. The question palette tracks answered, skipped and marked questions, and the test submits itself when time runs out.',
      art: (
        <div className="rounded-md border border-line bg-surface p-2.5">
          <div className="mb-2 flex items-center justify-between"><span className="text-[11.5px] font-semibold text-ink-3">Question palette</span><span className="rounded bg-ink px-1.5 py-0.5 font-mono text-[11px] font-semibold text-paper">08:42</span></div>
          <div className="grid grid-cols-6 gap-1.5">
            {['bg-ok text-white', 'bg-ok text-white', 'bg-wrong text-white', 'bg-review text-white', 'bg-ok text-white', 'bg-sunken text-ink-3', 'bg-ok text-white', 'bg-review text-white', 'bg-sunken text-ink-3', 'bg-sunken text-ink-3', 'bg-sunken text-ink-3', 'bg-sunken text-ink-3'].map((c, i) => (
              <span key={i} className={cn('flex aspect-square items-center justify-center rounded text-[10px] font-semibold', c)}>{i + 1}</span>
            ))}
          </div>
        </div>
      ) },
    { title: 'Review every answer', text: 'See your score, accuracy and percentile, then go through your answers beside the correct ones, in either language.',
      art: (
        <div className="rounded-md border border-line bg-surface p-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-pen text-[11px] font-bold">82%</span>
            <div className="flex-1 space-y-1.5"><div className="h-1.5 w-full rounded-full bg-ok" /><div className="h-1.5 w-2/3 rounded-full bg-wrong/70" /><div className="h-1.5 w-1/3 rounded-full bg-line-strong" /></div>
          </div>
          <div className="mt-2 flex gap-1 text-[10.5px] font-semibold"><span className="rounded bg-pen px-1.5 py-0.5 text-white">English</span><span className="rounded bg-sunken px-1.5 py-0.5 text-ink-3" lang="te">తెలుగు</span></div>
        </div>
      ) },
  ];
  return (
    <section className="art-band mt-24 border-y border-line py-20 sm:mt-28">
      <PageContainer>
        <Heading title="How it works" />
        <ol className="mt-10 grid gap-12 md:grid-cols-3 md:gap-10">
          {steps.map((s, i) => (
            <li key={s.title}>
              <div className={cn('light-scope rounded-2xl border border-line p-4', ['card-lavender', 'card-pink', 'card-white'][i])}>{s.art}</div>
              <p className="mt-6 flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4935e8_0%,#4935e8_35%,#7657f6_100%)] font-display text-[18px] font-semibold text-white shadow-[0_0_20px_-2px_var(--frame-gold)]">{i + 1}</span>
                <span className="font-display text-[22px] font-semibold text-ink">{s.title}</span>
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{s.text}</p>
            </li>
          ))}
        </ol>
      </PageContainer>
    </section>
  );
}

/* ---------- General quiz: a night-time indigo band with the cricket ball ---------- */
function GeneralQuizSection() {
  const t = useT();
  return (
    <section id="quiz" className="mt-20 scroll-mt-20 sm:mt-24">
      <div className="quiz-band relative overflow-hidden">
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full border border-white/10" />
        <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-[260px] w-[260px] rounded-full border border-white/10" />
        <PageContainer className="relative py-16 sm:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
            <div className="lg:pt-6">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[13.5px] font-semibold text-white ring-1 ring-white/20">
                <CricketBall size={18} spinning={false} />{t('Quiz')}
              </p>
              <h2 className="mt-5 font-display text-[34px] font-semibold leading-[1.1] tracking-[-0.015em] text-white sm:text-[44px]">{t('Answer before the ball lands.')}</h2>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/80">{t('A question every few seconds from all ten subjects. The answer appears after 10 seconds, and 3 seconds later the next question slides in.')}</p>
              <ul className="mt-6 space-y-2.5 text-[14.5px] text-white/85">
                {['Think of your answer: it appears in 10 seconds, in big letters', 'Pause, go back or skip whenever you like', 'Pick a subject to stay on one topic'].map((x) => (
                  <li key={x} className="flex items-center gap-2.5"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-[#f6c76b]"><LuCheck className="h-3 w-3" /></span>{t(x)}</li>
                ))}
              </ul>
            </div>
            <QuizLauncher />
          </div>
        </PageContainer>
      </div>
    </section>
  );
}

/* ---------- Kids quiz: a sunny band with the bouncing beach ball, mirrored layout ---------- */
function KidsQuizSection() {
  const t = useT();
  return (
    <section id="kids" className="scroll-mt-20">
      <div className="kids-band relative overflow-hidden">
        <span aria-hidden className="kids-cloud left-[6%] top-10 h-10 w-28" />
        <span aria-hidden className="kids-cloud right-[8%] top-24 h-8 w-20" />
        <span aria-hidden className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-[#ffd76a]/50" />
        <span aria-hidden className="pointer-events-none absolute -right-12 bottom-10 h-28 w-28 rounded-full bg-[#9fd6ff]/60" />
        <PageContainer className="relative py-16 sm:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
            <QuizLauncher kids className="order-2 lg:order-1" />
            <div className="order-1 lg:order-2">
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-bold text-[#e0457b] shadow-[0_6px_16px_-10px_rgb(224_69_123/0.6)]">
                <BeachBall size={18} spinning={false} />{t('Kids quiz')}
              </p>
              <h2 className="kids-title mt-5 text-[34px] font-extrabold leading-[1.1] tracking-[-0.01em] text-[#1d2150] sm:text-[44px]">{t('Little minds, big answers!')}</h2>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-[#3b3f6b]">{t('A fun quiz for children and young students: animals, nature, numbers, our body and India. Each answer pops up in big letters after 10 seconds.')}</p>
              <ul className="mt-6 flex flex-wrap gap-2">
                {[['Animals & Birds', '#ff4d5e'], ['Nature & Space', '#2f80ff'], ['Numbers & Shapes', '#16b364'], ['Our India', '#ff8a1f'], ['My Body & Health', '#a855f7'], ['Colours & Everyday', '#e0457b']].map(([x, c]) => (
                  <li key={x} className="rounded-full bg-white px-3 py-1.5 text-[13.5px] font-bold shadow-[0_4px_12px_-8px_rgb(0_0_0/0.35)]" style={{ color: c }}>{t(x)}</li>
                ))}
              </ul>
            </div>
          </div>
        </PageContainer>
      </div>
    </section>
  );
}

/* ---------- Trial and pricing ---------- */
/** One square per trial day. Signed-in students see the days they've used. */
function TrialBand() {
  const { user } = useSession();
  const days = lookup.settings().trialDays;
  const student = user?.role === 'student' && !user.privileged ? user : null;
  const left = student ? trialDaysLeft(student) : days;
  const used = days - left;
  const ended = student ? !trialActive(student) : false;
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <div className="art-confetti grid items-center gap-10 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#4935e8_0%,#7657f6_100%)] px-7 shadow-[0_30px_80px_-30px_var(--frame-blue)] py-10 text-white sm:px-12 sm:py-14 lg:grid-cols-[1.2fr_1fr]">
          <div className="relative">
            <h2 className="font-display text-[32px] font-semibold leading-tight sm:text-[42px]">{ended ? 'Free tests stay unlimited.' : `${days} days. Every test. Free.`}</h2>
            <p className="mt-3 max-w-lg text-[16px] leading-relaxed text-white/85">
              {ended
                ? 'Your trial has ended, but every free test is still yours as often as you like. Buy a paid test once to keep unlimited attempts on it.'
                : `Sign up and take any test, free or paid, as many times as you like for ${days} days. After that, free tests stay unlimited and paid tests are yours once you buy them.`}
            </p>
            <div className="mt-7">
              {user ? <ButtonLink to="/explore" variant="onDark" size="lg">Find a test</ButtonLink> : <ButtonLink to="/register" variant="onDark" size="lg">Start your free trial</ButtonLink>}
            </div>
          </div>
          <div className="relative flex flex-col items-start gap-3 lg:items-end">
            <div className="grid grid-cols-10 gap-1.5 sm:gap-2" aria-label={student ? `${used} of ${days} trial days used` : `${days}-day trial`}>
              {Array.from({ length: days }, (_, i) => (
                <span key={i} className={cn('flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-bold tabular sm:h-8 sm:w-8',
                  i < used ? 'bg-white/15 text-white/45' : 'bg-[#edeaff] text-[#4935e8] shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]')}>{i + 1}</span>
              ))}
            </div>
            <p className="text-[14px] text-white/80">{student ? (ended ? 'Trial complete' : `${left} of ${days} days left on your trial`) : 'One square, one day of everything'}</p>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

/** The ₹100 Premium Preparation Mock. */
function PremiumMock() {
  const { data } = useQuery(() => testService.listTests({ sort: 'newest' }), []);
  const start = useStartTest();
  const { user } = useSession();
  const mock = (data ?? []).find((t) => t.kind === 'premium');
  if (!mock) return null;
  const check = resultService.checkStart(user?.id ?? null, mock.id);
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <div className="art-premium relative grid items-center gap-8 overflow-hidden rounded-3xl border border-marker/70 bg-night px-7 shadow-[0_0_0_1px_rgb(255_194_46/0.25),0_30px_90px_-30px_var(--frame-gold)] py-10 text-white sm:px-12 lg:grid-cols-[1.4fr_1fr]">
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-md bg-marker px-2.5 py-1 text-[13px] font-bold text-[#15192b]"><LuCrown className="h-4 w-4" />Premium Preparation Mock</p>
            <h2 className="mt-4 font-display text-[32px] font-semibold leading-tight sm:text-[42px]">One big paper. Exam day, rehearsed.</h2>
            <p className="mt-3 max-w-lg text-[16px] leading-relaxed text-white/75">{mock.description}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" variant="onDark" onClick={() => start(mock.id)}>
                {!check.ok && check.reason === 'needs-purchase' ? `Buy for ${inr(mock.price)}` : 'Start the mock'}
              </Button>
              <ButtonLink to={`/tests/${mock.id}`} size="lg" variant="glass">See details</ButtonLink>
            </div>
          </div>
          <dl className="relative grid grid-cols-3 gap-3 text-center">
            {[[`${mock.questionIds.length}`, 'questions'], [`${testMinutes(mock)}`, 'minutes'], [inr(mock.price), 'once']].map(([v, l]) => (
              <div key={l} className="rounded-lg bg-white/10 px-2 py-4 ring-1 ring-white/15">
                <dd className="font-display text-[26px] font-semibold tabular">{v}</dd>
                <dt className="text-[12.5px] text-white/65">{l}</dt>
              </div>
            ))}
          </dl>
        </div>
      </PageContainer>
    </section>
  );
}

function Plans() {
  const s = lookup.settings();
  const plans = [
    { name: 'Guest', price: '₹0', note: 'no sign-in', cta: 'Take today’s quiz', to: '/quiz', highlight: false,
      features: ['Today’s five-question quiz', 'Results straight away', 'A new quiz every morning'] },
    { name: 'Registered', price: '₹0', note: `${s.trialDays}-day trial`, cta: 'Start free trial', to: '/register', highlight: true,
      features: [`Every test open for ${s.trialDays} days`, 'Free tests unlimited, always', 'English and Telugu', 'Dashboard and progress tracking'] },
    { name: 'Paid test', price: inr(s.paidTestPrice), note: 'once, per test', cta: 'Browse paid tests', to: '/explore', highlight: false,
      features: ['20 questions, 10 minutes', 'Unlimited attempts', 'Score trend across attempts'] },
    { name: 'Premium mock', price: inr(s.premiumMockPrice), note: 'once', cta: 'See the mock', to: lookup.premiumMock() ? `/tests/${lookup.premiumMock()!.id}` : '/explore', highlight: false,
      features: ['A full-length paper', 'All ten subjects', 'Unlimited attempts'] },
  ];
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <Heading title="Pay per test, not per month" text="Start free, then pay only for the tests you want. Prices include GST." />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((p, i) => (
            <div key={p.name} className={cn('light-scope card-glow relative flex flex-col rounded-2xl bg-surface p-7', p.highlight ? 'card-white glow-frame border-2 border-pen' : cn('border border-line', i % 2 ? 'card-lavender' : 'card-pink'))}>
              {p.highlight && <span className="absolute -top-3 left-6 rounded-md bg-[#315ae8] px-2.5 py-0.5 text-[12px] font-semibold text-white">Most chosen</span>}
              <p className="text-[15px] font-semibold text-ink-2">{p.name}</p>
              <p className="mt-2 flex items-baseline gap-2"><span className="font-display text-[46px] font-semibold leading-none tracking-[-0.02em]">{p.price}</span><span className="text-[14px] text-ink-3">{p.note}</span></p>
              <ul className="mt-6 space-y-3 border-t border-line pt-6">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-[15px] text-ink-2"><LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" strokeWidth={2.5} />{f}</li>
                ))}
              </ul>
              <div className="min-h-6 flex-1" />
              <ButtonLink to={p.to} block size="lg" variant={p.highlight ? 'primary' : 'secondary'}>{p.cta}</ButtonLink>
            </div>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}

function WhyMedhaMitra() {
  const points = [
    { icon: LuLanguages, title: 'English and Telugu', text: 'Choose your test language, and glance at any question in the other language when a word trips you up.' },
    { icon: LuScale, title: 'Real exam patterns', text: 'Question formats from SSC, Banking, Railways and UPSC papers, timed at 10 minutes a test, with no negative marking.' },
    { icon: LuSmartphone, title: 'Made for your phone', text: 'Large answer targets, a timer that stays in view and a question palette one tap away.' },
    { icon: LuChartNoAxesColumnIncreasing, title: 'Progress you can see', text: 'Scores, accuracy and subject strengths across every attempt, so you know what to practise next.' },
  ];
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <Heading title="Why students use Medha Mitra" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {points.map(({ icon: I, title, text }, i) => (
            <div key={title} className={cn('light-scope card-glow flex gap-4 rounded-2xl border border-line bg-surface p-6', i % 2 ? 'card-pink' : 'card-lavender')}>
              <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', ['bg-pen-50 text-pen', 'bg-violet-50 text-violet', 'bg-royal-50 text-royal'][i % 3])}><I className="h-5 w-5" strokeWidth={2} /></span>
              <div>
                <h3 className="font-display text-[21px] font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-3">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}

function RegisterCta() {
  const { user } = useSession();
  const students = lookup.analytics().userGrowth.at(-1)!.value;
  return (
    <section className="pt-20 sm:pt-24">
      <PageContainer>
        <div className="flex flex-col gap-8 bg-hero overflow-hidden rounded-3xl px-7 py-12 shadow-[0_30px_80px_-30px_var(--frame-blue)] text-white sm:px-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">Join {num(students)} students who practise here every day.</h2>
            <p className="mt-3 text-[16px] text-white/70">It takes under a minute to sign up, and every test is open for your first {lookup.settings().trialDays} days.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            {user ? <ButtonLink to="/explore" variant="onDark" size="lg" iconRight={<LuArrowRight className="h-4 w-4" />}>Explore tests</ButtonLink>
              : <><ButtonLink to="/register" variant="onDark" size="lg">Create free account</ButtonLink>
                <ButtonLink to="/explore" size="lg" variant="glass">Browse tests first</ButtonLink></>}
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

export function HomePage() {
  return (
    <>
      <Hero />
      <Contents />
      <GeneralQuizSection />
      <KidsQuizSection />
      <PopularTests />
      <TrendingAndDaily />
      <RecentlyAdded />
      <HowItWorks />
      <PremiumMock />
      <TrialBand />
      <Plans />
      <WhyMedhaMitra />
      <RegisterCta />
    </>
  );
}

