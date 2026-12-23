import { useMemo, useState } from 'react';
import { LuClipboardList, LuRotateCcw } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { lookup, paymentService, resultService, testService } from '@/services';
import { formatDate, inr } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, CardGridSkeleton, EmptyState, PageHeader, RowsSkeleton, Tabs } from '@/components/ui';
import { CategoryGlyph } from '@/components/brand';
import { TestCard } from '@/components/test-card';
import { PageContainer } from '@/components/layout/site-layout';
import { useStartTest } from '@/features/examination/start-test';

type Tab = 'attempted' | 'purchased' | 'free';

export function MyTestsPage() {
  const { user } = useSession();
  const start = useStartTest();
  const [tab, setTab] = useState<Tab>('attempted');
  const results = useQuery(() => resultService.listUserResults(user!.id), [user!.id]);
  const purchases = useQuery(() => paymentService.listPurchases(user!.id), [user!.id]);
  const tests = useQuery(() => testService.listTests({ access: 'free' }), []);
  const cats = lookup.categories();

  const attempted = useMemo(() => {
    const m = new Map<string, { testId: string; title: string; categoryId: string; attempts: number; best: number; last: string; lastId: string }>();
    for (const { result: r } of results.data ?? []) {
      const e = m.get(r.test.id);
      if (!e) m.set(r.test.id, { testId: r.test.id, title: r.test.title, categoryId: r.test.categoryId, attempts: 1, best: r.percentage, last: r.attempt.submittedAt, lastId: r.attempt.id });
      else { e.attempts++; e.best = Math.max(e.best, r.percentage); }
    }
    return [...m.values()];
  }, [results.data]);
  const tried = new Set(attempted.map((a) => a.testId));
  const freeUntried = (tests.data ?? []).filter((t) => !tried.has(t.id));
  const boughtTests = (purchases.data ?? []).filter((p) => p.kind === 'test');

  return (
    <>
    <PageHeader crumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'My tests' }]} title="My tests"
      description="Tests you’ve attempted, tests you own and free tests still waiting for you."
      actions={<ButtonLink to="/explore" variant="brand">Find a new test</ButtonLink>} />
    <PageContainer className="py-8 sm:py-10">
      <Tabs variant="underline" value={tab} onChange={setTab} items={[
        { value: 'attempted', label: 'Attempted', count: attempted.length },
        { value: 'purchased', label: 'Purchased', count: boughtTests.length },
        { value: 'free', label: 'Free to try', count: freeUntried.length },
      ]} />

      <div className="mt-6">
        {tab === 'attempted' && (results.loading ? <Card><RowsSkeleton /></Card> : attempted.length === 0 ? (
          <EmptyState icon={<LuClipboardList className="h-5 w-5" />} title="You haven’t attempted a test yet" description="Start with a free test. Your scores will collect here." action={<ButtonLink to="/explore">Explore tests</ButtonLink>} />
        ) : (
          <Card>
            <ul className="divide-y divide-line">
              {attempted.map((a) => {
                const cat = cats.find((c) => c.id === a.categoryId);
                return (
                  <li key={a.testId} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {cat && <CategoryGlyph icon={cat.icon} />}
                      <div className="min-w-0">
                        <Link to={`/tests/${a.testId}`} className="block truncate font-medium text-ink hover:text-pen">{a.title}</Link>
                        <p className="text-[13px] text-ink-3">Attempted {a.attempts} {a.attempts > 1 ? 'times' : 'time'}, last on {formatDate(a.last)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-[52px] sm:pl-0">
                      <span className="text-sm text-ink-3">Best <span className="font-display text-lg font-semibold text-ink tabular">{Math.round(a.best)}%</span></span>
                      <ButtonLink to={`/results/${a.lastId}`} size="sm" variant="ghost">Last result</ButtonLink>
                      <Button size="sm" variant="secondary" icon={<LuRotateCcw className="h-3.5 w-3.5" />} onClick={() => start(a.testId)}>Retake</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}

        {tab === 'purchased' && (purchases.loading ? <Card><RowsSkeleton /></Card> : boughtTests.length === 0 ? (
          <EmptyState title="No purchased tests" description={`Buy a paid test once and take it as many times as you like. Paid tests cost ₹${lookup.settings().paidTestPrice}; the Premium Mock is ₹${lookup.settings().premiumMockPrice}.`} action={<ButtonLink to="/explore">See paid tests</ButtonLink>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {boughtTests.map((p) => p.test && (
              <div key={p.id}>
                <TestCard test={p.test} category={cats.find((c) => c.id === p.test!.categoryId)} owned />
                <p className="mt-2 px-1 text-[12.5px] text-ink-4">Bought {formatDate(p.createdAt)} for {inr(p.amount)}</p>
              </div>
            ))}
          </div>
        ))}

        {tab === 'free' && (tests.loading ? <CardGridSkeleton /> : freeUntried.length === 0 ? (
          <EmptyState title="You’ve tried every free test" description="Retake any of them as often as you like, or try a paid test." action={<ButtonLink to="/explore">Explore tests</ButtonLink>} />
        ) : (
          <>
            <p className="mb-4"><Badge tone="right">Free tests: unlimited attempts</Badge></p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {freeUntried.map((t) => <TestCard key={t.id} test={t} category={cats.find((c) => c.id === t.categoryId)} />)}
            </div>
          </>
        ))}
      </div>
    </PageContainer>
    </>
  );
}
