import { useEffect } from 'react';
import { live } from '@/services/live/sync';
import { LuUsers, LuActivity, LuFileText, LuPenLine, LuIndianRupee, LuGift, LuCreditCard, LuPlus, LuUserPlus, LuShoppingBag, LuUpload, LuSend } from 'react-icons/lu';
import { Link, navigate } from '@/app/router';
import { useQuery } from '@/hooks';
import { adminService, lookup, paymentService } from '@/services';
import type { ActivityItem, Transaction } from '@/types';
import { compact, formatDateTime, inr, num, timeAgo } from '@/lib/utils';
import { ButtonLink, Card, CardHeader, DataTable, RowsSkeleton, Skeleton, Stat } from '@/components/ui';
import { BarChart, LineChart, RankBars } from '@/components/charts';
import { AdminHeader } from '@/components/layout/admin-layout';
import { TxnStatus } from './shared';
import { CategoryBreakdownCard } from './category-breakdown';

const activityIcon: Record<ActivityItem['kind'], typeof LuUsers> = { signup: LuUserPlus, attempt: LuPenLine, purchase: LuShoppingBag, publish: LuSend, upload: LuUpload };

export function AdminOverviewPage() {
  useEffect(() => { void live.refetchIfOld(); }, []);
  const { data: o } = useQuery(() => adminService.overview(), []);
  const txns = useQuery(() => paymentService.listTransactions(), []);

  return (
    <>
      <AdminHeader title="Overview" description={'How Medha Mitra is doing today, counted from your database.'}
        actions={<><ButtonLink to="/admin/upload" variant="secondary" icon={<LuUpload className="h-4 w-4" />}>Upload papers</ButtonLink><ButtonLink to="/admin/tests/new" icon={<LuPlus className="h-4 w-4" />}>New test</ButtonLink></>} />

      {!o ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat label="Total users" value={num(o.totalUsers)} icon={<LuUsers className="h-4 w-4" />} sub={<span className="text-ok">+{num(o.newUsersThisMonth)} this month</span>} />
            <Stat label="Active users (30 days)" value={num(o.activeUsers)} icon={<LuActivity className="h-4 w-4" />} sub={`${o.totalUsers ? Math.round((o.activeUsers / o.totalUsers) * 100) : 0}% of all users`} />
            <Stat label="Total tests" value={o.totalTests} icon={<LuFileText className="h-4 w-4" />} sub={`${o.publishedTests} published`} />
            <Stat label="Tests attempted" value={compact(o.totalAttempts)} icon={<LuPenLine className="h-4 w-4" />} sub="All time" />
            <Stat label="Revenue" value={inr(o.revenue)} icon={<LuIndianRupee className="h-4 w-4" />} sub={`${inr(o.revenueThisMonth)} this month`} />
            <Stat label="Free attempts" value={compact(o.freeAttempts)} icon={<LuGift className="h-4 w-4" />} />
            <Stat label="Paid attempts" value={compact(o.paidAttempts)} icon={<LuCreditCard className="h-4 w-4" />} />
            <Stat label="Paid share of attempts" value={`${o.totalAttempts ? Math.round((o.paidAttempts / o.totalAttempts) * 100) : 0}%`} icon={<LuCreditCard className="h-4 w-4" />} sub="Free tests drive most usage" className="col-span-2 lg:col-span-1" />
          </div>

          <CategoryBreakdownCard className="mt-4" />

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader title="Test attempts" description="Daily, last 30 days" action={<Link to="/admin/analytics" className="text-sm font-medium text-pen hover:underline">Analytics</Link>} />
              <div className="p-5 pt-4">
                <LineChart height={230} labels={o.analytics.attemptsDaily.map((d) => d.day.slice(5).replace('-', '/'))} tickEvery={6}
                  series={[{ name: 'Free', values: o.analytics.attemptsDaily.map((d) => d.free) }, { name: 'Paid', values: o.analytics.attemptsDaily.map((d) => d.paid) }]} format={compact} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Popular categories" description="By total attempts" />
              <div className="p-5 pt-4"><RankBars items={o.byCategory.slice(0, 6).map((c) => ({ label: c.name, value: c.attempts }))} format={compact} /></div>
            </Card>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.5fr]">
            <Card>
              <CardHeader title="User growth" description="Registered users, last 12 months" />
              <div className="p-5 pt-4"><BarChart height={220} labels={o.analytics.userGrowth.map((m) => m.month)} series={[{ name: 'Users', values: o.analytics.userGrowth.map((m) => m.value) }]} format={compact} tickEvery={2} /></div>
            </Card>
            <Card>
              <CardHeader title="Recent activity" />
              <ul className="mt-2 divide-y divide-line">
                {o.activity.map((a) => {
                  const I = activityIcon[a.kind];
                  return (
                    <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-3"><I className="h-3.5 w-3.5" /></span>
                      <p className="min-w-0 flex-1 text-sm text-ink-2">{a.text}</p>
                      <span className="shrink-0 text-[12.5px] text-ink-4" title={formatDateTime(a.at)}>{timeAgo(a.at)}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </>
      )}

      <Card className="mt-4 overflow-hidden">
        <CardHeader title="Latest transactions" action={<Link to="/admin/payments" className="text-sm font-medium text-pen hover:underline">All payments</Link>} />
        <div className="mt-3">
          {!txns.data ? <RowsSkeleton rows={4} /> : (
            <DataTable<Transaction> rows={txns.data.slice(0, 6)} rowKey={(t) => t.id} onRowClick={() => navigate('/admin/payments')}
              mobileTitle={(t) => <p className="font-medium">{lookup.user(t.userId)?.name}</p>}
              columns={[
                { key: 'u', header: 'Student', hideOnMobile: true, cell: (t) => <span className="font-medium text-ink">{lookup.user(t.userId)?.name ?? 'Unknown'}</span> },
                { key: 't', header: 'Test', cell: (t) => <span className="block max-w-[260px] truncate">{lookup.test(t.testId)?.title}</span> },
                { key: 'a', header: 'Amount', cell: (t) => <span className="tabular">{inr(t.amount)}</span> },
                { key: 's', header: 'Status', cell: (t) => <TxnStatus status={t.status} /> },
                { key: 'd', header: 'Date', hideOnMobile: true, cell: (t) => formatDateTime(t.createdAt) },
              ]} />
          )}
        </div>
      </Card>
    </>
  );
}
