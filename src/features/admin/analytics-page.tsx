import { useState } from 'react';
import { useQuery } from '@/hooks';
import { adminService, lookup, resultService } from '@/services';
import { compact, inr, num } from '@/lib/utils';
import { Card, CardHeader, DataTable, RowsSkeleton, Tabs } from '@/components/ui';
import { BarChart, Donut, LineChart, RankBars } from '@/components/charts';
import { DataTransfer } from './data-transfer';
import { AdminHeader } from '@/components/layout/admin-layout';

export function AdminAnalyticsPage() {
  const { data: o } = useQuery(() => adminService.overview(), []);
  const perf = useQuery(() => resultService.testPerformance(), []);
  const [range, setRange] = useState<'7' | '30'>('30');
  const a = lookup.analytics();
  const days = a.attemptsDaily.slice(range === '7' ? -7 : 0);
  const types = adminService.typeCounts();

  return (
    <>
      <AdminHeader title="Analytics" description={'Growth, usage and revenue, counted from your database.'} actions={<DataTransfer dataset="performance" />} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="User growth" description="Registered users, last 12 months" />
          <div className="p-5 pt-4"><LineChart height={230} labels={a.userGrowth.map((m) => m.month)} series={[{ name: 'Users', values: a.userGrowth.map((m) => m.value) }]} format={compact} area /></div>
        </Card>
        <Card>
          <CardHeader title="Test attempts" description="Free and paid, per day" action={<Tabs size="sm" value={range} onChange={setRange} items={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }]} />} />
          <div className="p-5 pt-4">
            <BarChart height={230} labels={days.map((d) => d.day.slice(8))} tickEvery={range === '7' ? 1 : 5}
              series={[{ name: 'Free', values: days.map((d) => d.free) }, { name: 'Paid', values: days.map((d) => d.paid) }]} format={compact} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Revenue" description="Monthly, in rupees" />
          <div className="p-5 pt-4"><BarChart height={220} labels={a.revenue.map((m) => m.month)} series={[{ name: 'Revenue', values: a.revenue.map((m) => m.value) }]} format={(v) => `₹${compact(v)}`} tickEvery={2} /></div>
        </Card>
        <Card>
          <CardHeader title="Category popularity" description="Total attempts per category" />
          <div className="p-5 pt-4">{o ? <RankBars items={o.byCategory.slice(0, 8).map((c) => ({ label: c.name, value: c.attempts }))} format={compact} /> : <RowsSkeleton rows={4} />}</div>
        </Card>
        <Card>
          <CardHeader title="Free versus paid usage" description="Share of all test attempts" />
          <div className="p-5">{o && <Donut data={[{ label: 'Free attempts', value: o.freeAttempts }, { label: 'Paid attempts', value: o.paidAttempts }]} format={compact}
            centre={<><span className="font-display text-xl font-semibold">{compact(o.totalAttempts)}</span><span className="text-[12px] text-ink-3">attempts</span></>} />}</div>
        </Card>
        <Card>
          <CardHeader title="Students by access" description={'Every student account'} />
          <div className="p-5"><Donut data={[{ label: 'Registered, in trial', value: types.trial }, { label: 'Registered, trial ended', value: types.registered - types.trial }, { label: 'Paid', value: types.paid }, { label: 'Privileged', value: types.privileged }]}
            centre={<><span className="font-display text-xl font-semibold">{types.registered + types.paid + types.privileged}</span><span className="text-[12px] text-ink-3">students</span></>} /></div>
        </Card>
      </div>
      <Card className="mt-4 overflow-hidden">
        <CardHeader title="Test performance" description="Attempts and average score per test" />
        <div className="mt-3">
          {!perf.data ? <RowsSkeleton /> : (
            <DataTable rows={perf.data} rowKey={(r) => r.test.id} mobileTitle={(r) => <p className="font-medium">{r.test.title}</p>}
              columns={[
                { key: 't', header: 'Test', hideOnMobile: true, cell: (r) => <span className="font-medium text-ink">{r.test.title}</span> },
                { key: 'c', header: 'Category', cell: (r) => lookup.category(r.test.categoryId)?.name },
                { key: 'a', header: 'Attempts', cell: (r) => <span className="tabular">{num(r.attempts)}</span> },
                { key: 's', header: 'Avg score', mobileLabel: 'Avg score', cell: (r) => r.avg ? <span className="tabular">{Math.round(r.avg)}%</span> : <span className="text-ink-4">No data</span> },
                { key: 'p', header: 'Price', cell: (r) => (r.test.price ? inr(r.test.price) : 'Free') },
              ]} />
          )}
        </div>
      </Card>
    </>
  );
}
