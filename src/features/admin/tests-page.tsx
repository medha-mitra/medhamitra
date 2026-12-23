import { useState } from 'react';
import { LuPlus, LuSearch, LuEllipsis, LuPencil, LuEye, LuTrash2, LuSend, LuEyeOff, LuCheck, LuX, LuCrown } from 'react-icons/lu';
import type { Test } from '@/types';
import { navigate } from '@/app/router';
import { useDebounced, useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { compact, inr, testMinutes } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, ConfirmDialog, DataTable, EmptyState, Input, Menu, RowsSkeleton, Select, Tabs, useToast } from '@/components/ui';
import { sectionLabel } from '@/lib/sections';
import { DataTransfer } from './data-transfer';
import { AdminHeader } from '@/components/layout/admin-layout';
import { PublishStatus } from './shared';

/** Test name with inline rename: pencil, type, Enter to save, Escape to cancel. */
function TestName({ test, editing, onEdit, onDone }: { test: Test; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const toast = useToast();
  const [value, setValue] = useState(test.title);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (value.trim() === test.title) return onDone();
    setBusy(true);
    try { await testService.renameTest(test.id, value); toast({ tone: 'success', title: `Renamed to ${value.trim()}` }); onDone(); }
    catch (e) { toast({ tone: 'error', title: (e as Error).message }); }
    finally { setBusy(false); }
  };
  if (editing) {
    return (
      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        <Input autoFocus value={value} disabled={busy} aria-label={`New name for ${test.title}`} className="h-9 min-w-[200px] font-medium"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setValue(test.title); onDone(); } }} />
        <Button size="icon-sm" aria-label="Save name" loading={busy} onClick={save}><LuCheck className="h-4 w-4" /></Button>
        <Button size="icon-sm" variant="ghost" aria-label="Cancel rename" onClick={() => { setValue(test.title); onDone(); }}><LuX className="h-4 w-4" /></Button>
      </div>
    );
  }
  return (
    <div className="group/name flex min-w-0 items-center gap-1.5">
      <p className="max-w-[280px] truncate font-medium text-ink">{test.title}</p>
      <button onClick={(e) => { e.stopPropagation(); onEdit(); }} aria-label={`Rename ${test.title}`}
        className="shrink-0 rounded p-1 text-ink-4 opacity-60 hover:bg-sunken hover:text-pen group-hover/name:opacity-100 focus-visible:opacity-100"><LuPencil className="h-3.5 w-3.5" /></button>
    </div>
  );
}

export function AdminTestsPage() {
  const [renaming, setRenaming] = useState<string | null>(null);
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'published' | 'draft'>('all');
  const [cat, setCat] = useState('all');
  const [del, setDel] = useState<Test | null>(null);
  const query = useDebounced(q);
  const { data, loading } = useQuery(() => testService.listTests({ query, sort: 'newest', categories: cat === 'all' ? [] : [cat] }, { includeDrafts: true }), [query, cat]);
  const rows = (data ?? []).filter((t) => status === 'all' || t.status === status);
  const counts = { all: data?.length ?? 0, published: data?.filter((t) => t.status === 'published').length ?? 0, draft: data?.filter((t) => t.status === 'draft').length ?? 0 };

  const togglePublish = async (t: Test) => {
    const next = t.status === 'published' ? 'draft' : 'published';
    try { await testService.setTestStatus(t.id, next); toast({ tone: 'success', title: next === 'published' ? `Published ${t.title}` : `Unpublished ${t.title}` }); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t publish', description: (e as Error).message }); }
  };

  const actions = (t: Test) => (
    <div onClick={(e) => e.stopPropagation()}>
      <Menu label={`Actions for ${t.title}`} trigger={(p) => <Button {...p} size="icon-sm" variant="ghost" aria-label={`Actions for ${t.title}`}><LuEllipsis className="h-4 w-4" /></Button>}
        items={[
          { label: 'Rename', icon: <LuPencil className="h-4 w-4" />, onSelect: () => setRenaming(t.id) },
          { label: 'Edit', icon: <LuPencil className="h-4 w-4" />, onSelect: () => navigate(`/admin/tests/${t.id}/edit`) },
          { label: 'Preview', icon: <LuEye className="h-4 w-4" />, onSelect: () => navigate(`/admin/tests/${t.id}/preview`) },
          { label: t.status === 'published' ? 'Unpublish' : 'Publish', icon: t.status === 'published' ? <LuEyeOff className="h-4 w-4" /> : <LuSend className="h-4 w-4" />, onSelect: () => togglePublish(t) },
          'divider',
          { label: 'Delete', icon: <LuTrash2 className="h-4 w-4" />, danger: true, onSelect: () => setDel(t) },
        ]} />
    </div>
  );

  return (
    <>
      <AdminHeader title="Tests" description="Create, rename, price and publish tests. Select the pencil beside a name to rename it." actions={<><DataTransfer dataset="tests" /><ButtonLink to="/admin/tests/new" icon={<LuPlus className="h-4 w-4" />}>New test</ButtonLink></>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Tabs value={status} onChange={setStatus} items={[{ value: 'all', label: 'All', count: counts.all }, { value: 'published', label: 'Published', count: counts.published }, { value: 'draft', label: 'Drafts', count: counts.draft }]} />
        <div className="flex flex-1 flex-col gap-2 sm:flex-row lg:justify-end">
          <div className="sm:w-72"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tests" leading={<LuSearch className="h-4 w-4" />} aria-label="Search tests" /></div>
          <div className="sm:w-56"><Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>{lookup.allCategories().map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select></div>
        </div>
      </div>
      <Card className="overflow-hidden">
        {loading ? <RowsSkeleton rows={8} /> : (
          <DataTable<Test> rows={rows} rowKey={(t) => t.id} onRowClick={(t) => navigate(`/admin/tests/${t.id}/edit`)}
            empty={<EmptyState title="No tests match" description="Try another search or filter, or create a new test." action={<ButtonLink to="/admin/tests/new">New test</ButtonLink>} />}
            mobileTitle={(t) => <div className="flex items-start justify-between gap-2"><TestName test={t} editing={renaming === t.id} onEdit={() => setRenaming(t.id)} onDone={() => setRenaming(null)} />{actions(t)}</div>}
            columns={[
              { key: 'title', header: 'Test', hideOnMobile: true, cell: (t) => (
                <div className="min-w-0">
                  <TestName test={t} editing={renaming === t.id} onEdit={() => setRenaming(t.id)} onDone={() => setRenaming(null)} />
                  <p className="flex items-center gap-1.5 text-[12.5px] text-ink-4">
                    {t.kind === 'premium' ? <Badge tone="marker"><LuCrown className="h-3 w-3" />Premium mock</Badge> : lookup.category(t.categoryId)?.name}
                  </p>
                </div>
              ) },
              { key: 'q', header: 'Questions', cell: (t) => <span className="tabular">{t.questionIds.length}</span> },
              { key: 'd', header: 'Duration', cell: (t) => `${testMinutes(t)} min` },
              { key: 'lvl', header: 'Section (published)', hideOnMobile: true, cell: (t) => <span className="text-[13px] text-ink-2">{sectionLabel(lookup.section(t)) ?? 'General'}</span> },
              { key: 'p', header: 'Price', cell: (t) => (t.price ? inr(t.price) : 'Free') },
              { key: 'a', header: 'Attempts', hideOnMobile: true, cell: (t) => <span className="tabular">{compact(t.attempts)}</span> },
              { key: 's', header: 'Status', cell: (t) => <PublishStatus status={t.status} /> },
              { key: 'x', header: <span className="sr-only">Actions</span>, hideOnMobile: true, className: 'w-12', cell: actions },
            ]} />
        )}
      </Card>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title={`Delete ${del?.title}?`} confirmLabel="Delete test"
        description="Students will no longer see this test. Past attempts stay in their history. This can’t be undone."
        onConfirm={async () => { const t = del!; setDel(null); await testService.deleteTest(t.id); toast({ tone: 'success', title: `Deleted ${t.title}` }); }} />
    </>
  );
}
