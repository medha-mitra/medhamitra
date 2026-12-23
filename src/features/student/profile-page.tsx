import { useEffect, useState, type FormEvent } from 'react';
import { LuCircleCheck, LuShoppingBag, LuPenLine, LuUserPlus } from 'react-icons/lu';
import { navigate } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import { authService, lookup, paymentService, resultService } from '@/services';
import { formatDate, formatDateTime, inr, timeAgo } from '@/lib/utils';
import { Avatar, Badge, Button, ButtonLink, Card, CardHeader, DataTable, EmptyState, Field, Input, Modal, PageHeader, RowsSkeleton, Select, Switch, Tabs, useToast } from '@/components/ui';
import { PageContainer } from '@/components/layout/site-layout';
import type { Result, User } from '@/types';
import { trialActive, trialDaysLeft, userTypeOf } from '@/lib/access';
import { langNameEn } from '@/lib/lang';

type Tab = 'profile' | 'history' | 'purchases' | 'activity' | 'settings';
const exams = ['SSC CGL 2027', 'SSC CHSL', 'IBPS PO', 'SBI Clerk', 'RRB NTPC', 'UPSC CSE 2027', 'State PSC', 'CDS', 'Not preparing for an exam'];
function planText(u: User) {
  if (u.privileged) return 'Privileged: every test free, for life';
  const paid = userTypeOf(u, lookup.purchases()) === 'paid';
  if (trialActive(u)) return `Free trial: ${trialDaysLeft(u)} days left, every test open`;
  return paid ? 'Paid: free tests plus the tests you own, unlimited' : 'Registered: free tests, unlimited';
}

export function ProfilePage() {
  const { user } = useSession();
  const u = user!;
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <>
    <PageHeader crumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Profile' }]}
      title={<span className="flex items-center gap-4"><Avatar name={u.name} size={60} className="ring-4 ring-white shadow-card" /><span className="min-w-0"><span className="block truncate">{u.name}</span><span className="block truncate text-[15px] font-medium tracking-normal text-ink-3">{u.email}</span></span></span>} />
    <PageContainer className="py-8 sm:py-10">
      <Tabs variant="underline" value={tab} onChange={setTab} items={[
        { value: 'profile', label: 'Profile' }, { value: 'history', label: 'Test history' }, { value: 'purchases', label: 'Purchases' },
        { value: 'activity', label: 'Activity' }, { value: 'settings', label: 'Account settings' },
      ]} />
      <div className="mt-6">
        {tab === 'profile' && <ProfileForm />}
        {tab === 'history' && <History />}
        {tab === 'purchases' && <Purchases />}
        {tab === 'activity' && <Activity />}
        {tab === 'settings' && <Settings />}
      </div>
    </PageContainer>
    </>
  );
}

function ProfileForm() {
  const { user } = useSession();
  const u = user!;
  const toast = useToast();
  const [v, setV] = useState({ name: u.name, city: u.city, phone: u.phone ?? '', targetExam: u.targetExam ?? exams[0] });
  const [err, setErr] = useState<Partial<Record<keyof typeof v, string>>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => setV({ name: u.name, city: u.city, phone: u.phone ?? '', targetExam: u.targetExam ?? exams[0] }), [u.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = v.name !== u.name || v.city !== u.city || v.phone !== (u.phone ?? '') || v.targetExam !== (u.targetExam ?? exams[0]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (v.name.trim().length < 2) next.name = 'Enter your full name.';
    if (v.phone && !/^\+?[\d\s-]{10,15}$/.test(v.phone)) next.phone = 'Enter a 10-digit mobile number, with or without +91.';
    setErr(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    await authService.updateProfile(u.id, v);
    setSaving(false);
    toast({ tone: 'success', title: 'Profile saved' });
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader title="Profile information" description="Shown on your dashboard and results." />
        <form onSubmit={save} noValidate className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Full name" error={err.name}>{(p) => <Input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
          <Field label="City">{(p) => <Input {...p} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} />}</Field>
          <Field label="Mobile number" optional error={err.phone}>{(p) => <Input {...p} inputMode="tel" placeholder="+91 98765 43210" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />}</Field>
          <Field label="Preparing for">{(p) => (
            <Select {...p} value={v.targetExam} onChange={(e) => setV({ ...v, targetExam: e.target.value })}>{exams.map((x) => <option key={x}>{x}</option>)}</Select>
          )}</Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" disabled={!dirty || saving} onClick={() => setV({ name: u.name, city: u.city, phone: u.phone ?? '', targetExam: u.targetExam ?? exams[0] })}>Discard</Button>
            <Button type="submit" loading={saving} disabled={!dirty}>Save changes</Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Account details" />
        <dl className="space-y-3 p-5 text-sm">
          {[[u.loginId ? 'Login ID' : 'Email', u.loginId ?? u.email], ['Member since', formatDate(u.joinedAt)], ['Access', planText(u)],
            ['Trial', u.privileged ? 'Not needed' : `${trialActive(u) ? 'Ends' : 'Ended'} ${formatDate(u.trialEndsAt)}`], ['Account status', u.status === 'active' ? 'Active' : 'Suspended']].map(([k, val]) => (
            <div key={k} className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-6"><dt className="text-ink-3">{k}</dt><dd className="text-ink sm:text-right">{val}</dd></div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

type Row = { result: Result };
function History() {
  const { user } = useSession();
  const { data, loading } = useQuery(() => resultService.listUserResults(user!.id), [user!.id]);
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Tests attempted" description="Scores and the language each test was taken in" />
      <div className="mt-3">
        {loading ? <RowsSkeleton /> : (
          <DataTable<Row> rows={data ?? []} rowKey={(r) => r.result.attempt.id}
            onRowClick={(r) => navigate(`/results/${r.result.attempt.id}`)}
            empty={<EmptyState title="No attempts yet" action={<ButtonLink to="/explore">Explore tests</ButtonLink>} />}
            mobileTitle={(r) => <p className="font-medium">{r.result.test.title}</p>}
            columns={[
              { key: 't', header: 'Test', hideOnMobile: true, cell: (r) => <span className="font-medium text-ink">{r.result.test.title}</span> },
              { key: 'd', header: 'Date', cell: (r) => formatDate(r.result.attempt.submittedAt) },
              { key: 's', header: 'Score', cell: (r) => <span className="tabular">{r.result.score}/{r.result.maxScore} ({r.result.percentage}%)</span> },
              { key: 'l', header: 'Language', cell: (r) => langNameEn[r.result.attempt.language ?? 'en'] },
            ]} />
        )}
      </div>
    </Card>
  );
}

function Purchases() {
  const { user } = useSession();
  const { data, loading } = useQuery(() => paymentService.listPurchases(user!.id), [user!.id]);
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Purchases" description="Tests you’ve bought with Razorpay." />
      <div className="mt-3">
        {loading ? <RowsSkeleton /> : (
          <DataTable rows={data ?? []} rowKey={(p) => p.id}
            onRowClick={(p) => navigate(`/tests/${p.testId}`)}
            empty={<EmptyState icon={<LuShoppingBag className="h-5 w-5" />} title="No purchases yet" description="Tests you buy are listed here, each with unlimited attempts." />}
            mobileTitle={(p) => <p className="font-medium">{p.test?.title}</p>}
            columns={[
              { key: 't', header: 'Item', hideOnMobile: true, cell: (p) => <span className="font-medium text-ink">{p.test?.title}</span> },
              { key: 'k', header: 'Type', cell: (p) => p.test?.kind === 'premium' ? 'Premium mock' : 'Full test, unlimited attempts' },
              { key: 'd', header: 'Date', cell: (p) => formatDate(p.createdAt) },
              { key: 'a', header: 'Amount', cell: (p) => <span className="tabular">{inr(p.amount)}</span> },
            ]} />
        )}
      </div>
    </Card>
  );
}

function Activity() {
  const { user } = useSession();
  const results = useQuery(() => resultService.listUserResults(user!.id), [user!.id]);
  const purchases = useQuery(() => paymentService.listPurchases(user!.id), [user!.id]);
  const items = [
    ...(results.data ?? []).map((r) => ({ at: r.result.attempt.submittedAt, icon: LuPenLine, text: `Scored ${r.result.percentage}% on ${r.result.test.title}` })),
    ...(purchases.data ?? []).map((p) => ({ at: p.createdAt, icon: LuShoppingBag, text: `Bought ${p.test?.title} for ${inr(p.amount)}` })),
    { at: `${user!.joinedAt}T09:00:00.000Z`, icon: LuUserPlus, text: 'Joined Medha Mitra' },
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Card>
      <CardHeader title="Recent activity" />
      {results.loading ? <RowsSkeleton rows={4} /> : (
        <ol className="relative mx-5 my-5 border-l border-line">
          {items.map((it, i) => {
            const I = it.icon;
            return (
              <li key={i} className="relative ml-6 pb-6 last:pb-0">
                <span className="absolute -left-[37px] flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface text-ink-3"><I className="h-3.5 w-3.5" /></span>
                <p className="text-sm text-ink">{it.text}</p>
                <p className="mt-0.5 text-[12.5px] text-ink-4" title={formatDateTime(it.at)}>{timeAgo(it.at)}</p>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function Settings() {
  const toast = useToast();
  const { user } = useSession();
  const [pw, setPw] = useState(false);
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const close = () => { setPw(false); setNext(''); setAgain(''); setErr(''); };
  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    if (next.length < 8 || !/\d/.test(next)) return setErr('Use at least 8 characters, including a number.');
    if (next !== again) return setErr('The two passwords don’t match.');
    setBusy(true); setErr('');
    try { await authService.updatePassword(next); close(); toast({ tone: 'success', title: 'Password updated' }); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  };
  const others = async () => {
    try { await authService.signOutOthers(); toast({ tone: 'success', title: 'Signed out on other devices', description: 'This browser stays signed in.' }); }
    catch (x) { toast({ tone: 'error', title: 'Couldn’t sign out other devices', description: (x as Error).message }); }
  };
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Security" />
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-4">
            <div><p className="text-sm font-medium">Password</p><p className="text-[13px] text-ink-3">Used with {user?.email ?? 'your email'} to log in</p></div>
            <Button variant="secondary" size="sm" onClick={() => setPw(true)}>Change password</Button>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
            <div><p className="text-sm font-medium">Sign out everywhere else</p><p className="text-[13px] text-ink-3">Ends your log-ins on other phones and computers</p></div>
            <Button variant="secondary" size="sm" onClick={others}>Sign out others</Button>
          </div>
        </div>
      </Card>
      <Modal open={pw} onClose={close} title="Change password" size="sm"
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button loading={busy} onClick={() => save()}>Update password</Button></>}>
        <form className="space-y-4" onSubmit={save}>
          <Field label="New password" hint="At least 8 characters, including a number.">{(p) => <Input {...p} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}</Field>
          <Field label="Type it again">{(p) => <Input {...p} type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />}</Field>
          {err && <p role="alert" className="text-sm text-wrong">{err}</p>}
          <button type="submit" hidden />
        </form>
      </Modal>
    </div>
  );
}
