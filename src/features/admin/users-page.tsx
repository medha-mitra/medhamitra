import { useState } from 'react';
import { LuSearch, LuX, LuMail, LuMapPin, LuCalendar, LuTarget } from 'react-icons/lu';
import type { UserType } from '@/types';
import { trialActive, trialDaysLeft, userTypeLabel } from '@/lib/access';
import { useDebounced, useQuery } from '@/hooks';
import { adminService, lookup, type UserRow } from '@/services';
import { formatDate, formatDateTime, inr, timeAgo } from '@/lib/utils';
import { Avatar, Badge, Button, Card, DataTable, EmptyState, Input, RowsSkeleton, Select, Sheet, Skeleton, Stat, useToast } from '@/components/ui';
import { DataTransfer } from './data-transfer';
import { AdminHeader } from '@/components/layout/admin-layout';
import { TxnStatus } from './shared';

const typeTone: Record<UserType, 'pen' | 'right' | 'marker'> = { registered: 'pen', paid: 'right', privileged: 'marker' };
type Filter = 'all' | UserType | 'trial';

export function AdminUsersPage() {
  const [q, setQ] = useState('');
  const [tier, setTier] = useState<Filter>('all');
  const [status, setStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const query = useDebounced(q).toLowerCase();
  const { data, loading } = useQuery(() => adminService.listUsers(), []);
  const students = (data ?? []).filter((u) => u.role === 'student');
  const rows = students.filter((u) => (!query || u.name.toLowerCase().includes(query) || u.email.toLowerCase().includes(query) || u.city.toLowerCase().includes(query))
    && (tier === 'all' || (tier === 'trial' ? u.type === 'registered' && u.inTrial : u.type === tier)) && (status === 'all' || u.status === status));
  return (
    <>
      <AdminHeader title="Users" description="Students, their access and their activity." actions={<DataTransfer dataset="users" />} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={'Students'} value={students.length || '–'} />
        <Stat label={`In ${lookup.settings().trialDays}-day trial`} value={data ? students.filter((u) => u.type === 'registered' && u.inTrial).length : '–'} sub="Registered, every test open" />
        <Stat label="Paid" value={data ? students.filter((u) => u.type === 'paid').length : '–'} sub="Bought at least one test" />
        <Stat label="Privileged" value={data ? students.filter((u) => u.type === 'privileged').length : '–'} sub="Static lifetime logins" />
      </div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or city" leading={<LuSearch className="h-4 w-4" />} aria-label="Search users" /></div>
        <div className="grid grid-cols-2 gap-2 sm:w-[360px]">
          <Select aria-label="User type" value={tier} onChange={(e) => setTier(e.target.value as Filter)}><option value="all">All user types</option><option value="registered">Registered</option><option value="trial">In trial</option><option value="paid">Paid</option><option value="privileged">Privileged</option></Select>
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option></Select>
        </div>
      </div>
      <Card className="overflow-hidden">
        {loading ? <RowsSkeleton rows={8} /> : (
          <DataTable<UserRow> rows={rows} rowKey={(u) => u.id} onRowClick={(u) => setOpen(u.id)}
            empty={<EmptyState title="No users match" description="Try a different search or filter." />}
            mobileTitle={(u) => <div className="flex items-center gap-3"><Avatar name={u.name} size={32} /><div className="min-w-0"><p className="truncate font-medium">{u.name}</p><p className="truncate text-[12.5px] text-ink-3">{u.email}</p></div></div>}
            columns={[
              { key: 'n', header: 'Student', hideOnMobile: true, cell: (u) => <div className="flex items-center gap-3"><Avatar name={u.name} size={32} /><div className="min-w-0"><p className="truncate font-medium text-ink">{u.name}</p><p className="truncate text-[12.5px] text-ink-4">{u.email}</p></div></div> },
              { key: 'j', header: 'Registered', cell: (u) => formatDate(u.joinedAt) },
              { key: 't', header: 'User type', cell: (u) => <span className="flex flex-wrap gap-1"><Badge tone={typeTone[u.type]}>{userTypeLabel[u.type]}</Badge>{!u.privileged && u.inTrial && <Badge tone="outline">Trial</Badge>}</span> },
              { key: 'a', header: 'Attempts', cell: (u) => <span className="tabular">{u.attempts}</span> },
              { key: 'p', header: 'Purchases', cell: (u) => <span className="tabular">{u.purchases}</span> },
              { key: 's', header: 'Status', cell: (u) => u.status === 'active' ? <Badge tone="right">Active</Badge> : <Badge tone="wrong">Suspended</Badge> },
            ]} />
        )}
      </Card>
      {open && <UserDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function UserDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const toast = useToast();
  const { data } = useQuery(() => adminService.getUserDetail(id), [id]);
  const [busy, setBusy] = useState(false);
  const u = data?.user;
  const row = useQuery(() => adminService.listUsers(), [id]).data?.find((x) => x.id === id);
  const act = async (patch: Parameters<typeof adminService.updateUser>[1], msg: string) => {
    setBusy(true);
    try { await adminService.updateUser(id, patch); toast({ tone: 'success', title: msg }); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t save the change', description: (e as Error).message }); }
    finally { setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} side="right" title="User details">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <p className="font-display text-lg font-semibold">User details</p>
        <button onClick={onClose} className="rounded-md p-2 text-ink-3 hover:bg-sunken" aria-label="Close"><LuX className="h-5 w-5" /></button>
      </div>
      {!u ? <div className="p-5"><Skeleton className="h-40" /></div> : (
        <div className="space-y-6 p-5">
          <div className="flex items-center gap-3">
            <Avatar name={u.name} size={52} />
            <div className="min-w-0"><p className="font-semibold">{u.name}</p><div className="mt-1 flex gap-1.5">{row && <Badge tone={typeTone[row.type]}>{userTypeLabel[row.type]}</Badge>}{u.status === 'active' ? <Badge tone="right">Active</Badge> : <Badge tone="wrong">Suspended</Badge>}</div></div>
          </div>
          <dl className="space-y-2 text-sm text-ink-2">
            <p className="flex items-center gap-2"><LuMail className="h-4 w-4 text-ink-4" />{u.loginId ? `Login ID ${u.loginId}` : u.email}</p>
            <p className="flex items-center gap-2"><LuMapPin className="h-4 w-4 text-ink-4" />{u.city}</p>
            {u.targetExam && <p className="flex items-center gap-2"><LuTarget className="h-4 w-4 text-ink-4" />{u.targetExam}</p>}
            <p className="flex items-center gap-2"><LuCalendar className="h-4 w-4 text-ink-4" />Registered {formatDate(u.joinedAt)}, active {timeAgo(u.lastActiveAt)}</p>
          </dl>
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-2">Access</p>
            {u.privileged ? (
              <p className="text-sm text-ink-2">Privileged login: lifetime access to every test.</p>
            ) : (
              <>
                <p className="text-sm text-ink-2">
                  {trialActive(u) ? `Trial: ${trialDaysLeft(u)} days left (ends ${formatDate(u.trialEndsAt)})` : `Trial ended ${formatDate(u.trialEndsAt)}`}.
                  {' '}Paid status comes from purchases.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" disabled={busy}
                    onClick={() => act({ trialEndsAt: new Date(Math.max(Date.now(), new Date(u.trialEndsAt).getTime()) + lookup.settings().trialDays * 86_400_000).toISOString() }, `Trial extended by ${lookup.settings().trialDays} days`)}>
                    Extend trial {lookup.settings().trialDays} days
                  </Button>
                  {trialActive(u) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act({ trialEndsAt: new Date().toISOString() }, 'Trial ended')}>End trial now</Button>}
                </div>
              </>
            )}
          </div>
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-2">Recent attempts</p>
            {data.attempts.length === 0 ? <p className="text-sm text-ink-4">{'This student hasn’t finished a test yet.'}</p> : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {data.attempts.slice(0, 5).map((r) => (
                  <li key={r.attempt.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span className="truncate">{r.test.title}</span><span className="shrink-0 tabular text-ink-3">{r.percentage}%</span></li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-2">Purchase history</p>
            {data.transactions.length === 0 ? <p className="text-sm text-ink-4">No purchases.</p> : (
              <ul className="divide-y divide-line rounded-lg border border-line">
                {data.transactions.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0 flex-1"><p className="truncate">{lookup.test(t.testId)?.title}</p><p className="text-[12px] text-ink-4">{formatDateTime(t.createdAt)}</p></div>
                    <span className="tabular">{inr(t.amount)}</span><TxnStatus status={t.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-line pt-5">
            {u.status === 'active'
              ? <Button variant="danger-ghost" loading={busy} onClick={() => act({ status: 'suspended' }, `${u.name} suspended`)}>Suspend account</Button>
              : <Button variant="secondary" loading={busy} onClick={() => act({ status: 'active' }, `${u.name} reactivated`)}>Reactivate account</Button>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
