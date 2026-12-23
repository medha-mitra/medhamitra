import { useState } from 'react';
import { LuSearch } from 'react-icons/lu';
import type { Transaction, TransactionStatus } from '@/types';
import { useDebounced, useQuery } from '@/hooks';
import { adminService, lookup, paymentService, testService } from '@/services';
import { compact, formatDateTime, inr } from '@/lib/utils';
import { Button, Card, CardHeader, DataTable, EmptyState, Input, RowsSkeleton, Select, Stat, Tabs, useToast } from '@/components/ui';
import { BarChart } from '@/components/charts';
import { DataTransfer } from './data-transfer';
import { AdminHeader } from '@/components/layout/admin-layout';
import { TxnStatus } from './shared';

const methodLabel = { upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet' };

export function AdminPaymentsPage() {
  const [tab, setTab] = useState<'transactions' | 'pricing'>('transactions');
  const { data } = useQuery(() => paymentService.listTransactions(), []);
  const txns = data ?? [];
  const ok = txns.filter((t) => t.status === 'success');
  const analytics = lookup.analytics();
  return (
    <>
      <AdminHeader title="Payments" description={'Payments recorded in your database, and pricing. Online payment (Razorpay) is not switched on yet.'} actions={<DataTransfer dataset="transactions" />} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue this month" value={inr(analytics.revenue.at(-1)!.value)} sub={'Successful payments this month'} />
        <Stat label="Successful payments" value={data ? ok.length : '–'} sub={data ? `${inr(ok.reduce((n, t) => n + t.amount, 0))} in this list` : undefined} />
        <Stat label="Pending" value={data ? txns.filter((t) => t.status === 'pending').length : '–'} />
        <Stat label="Failed" value={data ? txns.filter((t) => t.status === 'failed').length : '–'} sub={data ? `${Math.round((txns.filter((t) => t.status === 'failed').length / Math.max(1, txns.length)) * 100)}% failure rate` : undefined} />
      </div>
      <Card className="mb-4">
        <CardHeader title="Revenue" description="Monthly, in rupees" />
        <div className="p-5 pt-4"><BarChart height={200} labels={analytics.revenue.map((m) => m.month)} series={[{ name: 'Revenue', values: analytics.revenue.map((m) => m.value) }]} format={(v) => `₹${compact(v)}`} /></div>
      </Card>
      <Tabs variant="underline" className="mb-5" value={tab} onChange={setTab} items={[{ value: 'transactions', label: 'Transactions' }, { value: 'pricing', label: 'Pricing' }]} />
      {tab === 'transactions' ? <Transactions txns={data} /> : <Pricing />}
    </>
  );
}

function Transactions({ txns }: { txns?: Transaction[] }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | TransactionStatus>('all');
  const query = useDebounced(q).toLowerCase();
  const rows = (txns ?? []).filter((t) => (status === 'all' || t.status === status)
    && (!query || [lookup.user(t.userId)?.name, lookup.test(t.testId)?.title, t.reference].some((s) => s?.toLowerCase().includes(query))));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-2 p-4 sm:flex-row">
        <div className="flex-1"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search student, test or reference" leading={<LuSearch className="h-4 w-4" />} aria-label="Search transactions" /></div>
        <div className="sm:w-48"><Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option><option value="success">Success</option><option value="failed">Failed</option><option value="pending">Pending</option>
        </Select></div>
      </div>
      {!txns ? <RowsSkeleton rows={8} /> : (
        <DataTable<Transaction> rows={rows} rowKey={(t) => t.id}
          empty={<EmptyState title="No transactions match" />}
          mobileTitle={(t) => <p className="font-medium">{lookup.user(t.userId)?.name ?? 'Unknown'}</p>}
          columns={[
            { key: 'u', header: 'Student', hideOnMobile: true, cell: (t) => <span className="font-medium text-ink">{lookup.user(t.userId)?.name ?? 'Unknown'}</span> },
            { key: 't', header: 'Test', cell: (t) => <span className="block max-w-[220px] truncate">{lookup.test(t.testId)?.title ?? 'Deleted test'}</span> },
            { key: 'a', header: 'Amount', cell: (t) => <span className="tabular">{inr(t.amount)}</span> },
            { key: 'm', header: 'Method', cell: (t) => methodLabel[t.method] },
            { key: 's', header: 'Status', cell: (t) => <TxnStatus status={t.status} /> },
            { key: 'r', header: 'Reference', hideOnMobile: true, cell: (t) => <span className="font-mono text-[12px] text-ink-3">{t.reference}</span> },
            { key: 'd', header: 'Date', cell: (t) => formatDateTime(t.createdAt) },
          ]} />
      )}
    </Card>
  );
}

function Pricing() {
  const toast = useToast();
  const settings = useQuery(() => adminService.getSettings(), []);
  const tests = useQuery(() => testService.listTests({ sort: 'price-high' }, { includeDrafts: true }), []);
  const [review, setReview] = useState<number | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  if (!settings.data) return <RowsSkeleton />;
  const paidPrice = (kind?: string) => (kind === 'premium' ? settings.data!.premiumMockPrice : settings.data!.paidTestPrice);

  const setPrice = async (testId: string, price: number) => {
    const full = tests.data!.find((t) => t.id === testId)!;
    setSaving(testId);
    try { await testService.saveTest({ ...full, price }); }
    catch (e) { toast({ tone: 'error', title: 'Price not saved', description: (e as Error).message }); return; }
    finally { setSaving(null); }
    toast({ tone: 'success', title: `${full.title} now ${price ? inr(price) : 'free'}` });
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
      <Card>
        <CardHeader title="Prices" description="Every test is either free or paid. There are no other plans." />
        <div className="space-y-4 p-5">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg border border-line-strong px-3 py-2"><dt className="text-[12.5px] text-ink-3">Paid test</dt><dd className="font-display text-xl font-semibold tabular">{inr(settings.data.paidTestPrice)}</dd></div>
            <div className="rounded-lg border border-line-strong px-3 py-2"><dt className="text-[12.5px] text-ink-3">Premium mock</dt><dd className="font-display text-xl font-semibold tabular">{inr(settings.data.premiumMockPrice)}</dd></div>
          </dl>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Premium Preparation Mock price</p>
            <p className="mb-2 text-[12.5px] text-ink-3">Used for new premium mocks created from Upload papers.</p>
            <div className="flex gap-2">
              <Input type="number" min={1} aria-label="Premium mock price" value={review ?? settings.data.premiumMockPrice} onChange={(e) => setReview(Number(e.target.value))} />
              <Button variant="secondary" disabled={review === null || review === settings.data.premiumMockPrice} onClick={async () => {
                if (!review || review < 1) return toast({ tone: 'error', title: 'Enter a price of at least ₹1' });
                try { await adminService.updateSettings({ premiumMockPrice: review }); } catch (e) { return toast({ tone: 'error', title: 'Price not saved', description: (e as Error).message }); }
                setReview(null); toast({ tone: 'success', title: `Premium mock price now ${inr(review)}` });
              }}>Save</Button>
            </div>
          </div>
        </div>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Test prices" description="Change a price here, or download the list, edit it and upload it back" action={<div className="flex gap-2"><DataTransfer dataset="prices" compact /></div>} />
        <ul className="mt-3 divide-y divide-line">
          {(tests.data ?? []).map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
              <p className="min-w-0 flex-1 truncate text-sm text-ink">{t.title}</p>
              <div className="w-32"><Select aria-label={`Price for ${t.title}`} value={t.price} disabled={saving === t.id} onChange={(e) => setPrice(t.id, Number(e.target.value))}>
                <option value={0}>Free</option><option value={paidPrice(t.kind)}>{inr(paidPrice(t.kind))}</option>
              </Select></div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
