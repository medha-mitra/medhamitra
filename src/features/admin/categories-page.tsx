import { PdfButton } from './pdf-button';
import { useState } from 'react';
import { LuPlus, LuPencil, LuTrash2, LuArrowUp, LuArrowDown, LuX } from 'react-icons/lu';
import type { Category, CategoryIcon } from '@/types';
import { useQuery } from '@/hooks';
import { lookup, testService, type CategoryWithCount } from '@/services';
import { cn, num } from '@/lib/utils';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, RowsSkeleton, Textarea, useToast } from '@/components/ui';
import { groupBySubcategory, publishedQuestionIds, questionStats } from '@/lib/question-stats';
import { CategoryGlyph, categoryIcons } from '@/components/brand';
import { DataTransfer } from './data-transfer';
import { AdminHeader } from '@/components/layout/admin-layout';
import { ImageUpload } from './shared';

type Draft = Omit<Category, 'id' | 'order'> & { id?: string };
const blank: Draft = { name: '', description: '', icon: 'book', subcategories: [] };

export function AdminCategoriesPage() {
  const toast = useToast();
  const { data, loading } = useQuery(() => testService.listCategories({ includeKids: true }), []);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<CategoryWithCount | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const all = lookup.questions();
  const published = publishedQuestionIds(lookup.allTests());
  const statsOf = (id: string) => questionStats(all.filter((q) => q.categoryId === id), published);
  const chosen = (data ?? []).filter((c) => picked.has(c.id));
  const inChosen = all.filter((q) => picked.has(q.categoryId));
  const move = async (id: string, d: -1 | 1) => {
    try { await testService.moveCategory(id, d); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t change the order', description: (e as Error).message }); }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try { await testService.deleteCategory(deleting.id); toast({ tone: 'success', title: `Deleted ${deleting.name}` }); setDeleting(null); }
    catch (e) { toast({ tone: 'error', title: 'Can’t delete this category', description: (e as Error).message }); setDeleting(null); }
    finally { setBusy(false); }
  };

  return (
    <>
      <AdminHeader title="Categories" description="Subjects students browse by. Order here is the order on the site."
        actions={<><DataTransfer dataset="categories" /><Button icon={<LuPlus className="h-4 w-4" />} onClick={() => setEditing({ ...blank })}>New category</Button></>} />
      <Card className="overflow-hidden">
        {loading || !data ? <RowsSkeleton rows={8} /> : data.length === 0 ? (
          <div className="p-5"><EmptyState title="No categories yet" description="Create one to start organising tests." action={<Button onClick={() => setEditing({ ...blank })}>New category</Button>} /></div>
        ) : (
          <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-paper px-4 py-3 text-[13.5px] sm:px-5">
            <label className="flex items-center gap-2 font-semibold text-ink-2"><input type="checkbox" className="h-4 w-4 accent-[var(--color-pen)]" checked={chosen.length === data.length} onChange={(e) => setPicked(e.target.checked ? new Set(data.map((c) => c.id)) : new Set())} />Select all</label>
            <span role="status" data-testid="selected-total" className="text-ink-3">{chosen.length ? <><b className="text-ink">{num(inChosen.length)} questions</b> in {chosen.length} selected categor{chosen.length === 1 ? 'y' : 'ies'}</> : <><b className="text-ink">{num(all.length)} questions</b> in {data.length} categories. Select some to total them.</>}</span>
            {chosen.length > 0 && <span className="ml-auto"><PdfButton size="sm" label="Download selected as PDF" title={chosen.length === 1 ? `${chosen[0].name} questions` : chosen.length === data.length ? 'All categories' : chosen.map((c) => c.name).join(', ')} questions={() => inChosen} /></span>}
          </div>
          <ul className="divide-y divide-line">
            {data.map((c, i) => { const st = statsOf(c.id); return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
                <input type="checkbox" aria-label={`Select ${c.name}`} className="h-4 w-4 accent-[var(--color-pen)]" checked={picked.has(c.id)} onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(c.id)) n.delete(c.id); else n.add(c.id); return n; })} />
                <div className="flex flex-col">
                  <button disabled={i === 0} onClick={() => void move(c.id, -1)} className="rounded p-1 text-ink-4 hover:bg-sunken hover:text-ink disabled:opacity-30" aria-label={`Move ${c.name} up`}><LuArrowUp className="h-3.5 w-3.5" /></button>
                  <button disabled={i === data.length - 1} onClick={() => void move(c.id, 1)} className="rounded p-1 text-ink-4 hover:bg-sunken hover:text-ink disabled:opacity-30" aria-label={`Move ${c.name} down`}><LuArrowDown className="h-3.5 w-3.5" /></button>
                </div>
                <span className="w-5 text-center text-[13px] text-ink-4 tabular">{i + 1}</span>
                {c.imageDataUrl ? <img src={c.imageDataUrl} alt="" className="h-10 w-10 rounded-lg border border-line object-cover" /> : <CategoryGlyph icon={c.icon} />}
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium text-ink">{c.name}</p>
                  <p className="text-[13px] text-ink-3">{groupBySubcategory(c, all.filter((q) => q.categoryId === c.id)).map((g) => `${g.name} (${g.questions.length})`).join(', ') || (c.subcategories.length ? `${c.subcategories.map((s) => s.name).join(', ')}: no questions yet` : 'No subcategories')}</p>
                  <p className="mt-0.5 text-[12.5px] text-ink-4">{st.available} available to students · {st.premium} premium · {st.today} in Today’s Quiz · {st.kids} in Kids Quiz</p>
                </div>
                <Badge tone="pen">{num(st.total)} question{st.total === 1 ? '' : 's'}</Badge><Badge tone="outline">{c.testCount} test{c.testCount === 1 ? '' : 's'}</Badge>
                <div className="ml-auto flex gap-1">
                  <PdfButton size="sm" label="PDF" title={`${c.name} questions`} questions={() => lookup.questions().filter((q) => q.categoryId === c.id)} />
                  <Button size="sm" variant="ghost" icon={<LuPencil className="h-3.5 w-3.5" />} onClick={() => setEditing({ ...c })}>Edit</Button>
                  <Button size="icon-sm" variant="danger-ghost" onClick={() => setDeleting(c)} aria-label={`Delete ${c.name}`}><LuTrash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ); })}
          </ul>
          </>
        )}
      </Card>
      {editing && <CategoryEditor draft={editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={busy} tone="danger" title={`Delete ${deleting?.name}?`} confirmLabel="Delete category"
        description={deleting && (deleting.testCount || statsOf(deleting.id).total) ? `This category has ${statsOf(deleting.id).total} questions and ${deleting.testCount} tests. Move or delete them first.` : 'This removes the category and its subcategories. This can’t be undone.'} />
    </>
  );
}

function CategoryEditor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const toast = useToast();
  const [v, setV] = useState<Draft>(draft);
  const [sub, setSub] = useState('');
  const [err, setErr] = useState<{ name?: string; description?: string }>({});
  const [saving, setSaving] = useState(false);

  const addSub = () => {
    const name = sub.trim();
    if (!name || v.subcategories.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    setV({ ...v, subcategories: [...v.subcategories, { id: `s${Date.now().toString(36)}`, name }] });
    setSub('');
  };

  const save = async () => {
    const e: typeof err = {};
    if (v.name.trim().length < 2) e.name = 'Enter a category name.';
    if (lookup.allCategories().some((c) => c.id !== v.id && c.name.trim().toLowerCase() === v.name.trim().toLowerCase())) e.name = 'Another category already has this name.';
    if (v.description.trim().length < 10) e.description = 'Add a one-line description (at least 10 characters).';
    setErr(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try { await testService.saveCategory({ ...v, name: v.name.trim(), description: v.description.trim() }); }
    catch (x) { toast({ tone: 'error', title: 'Couldn’t save the category', description: (x as Error).message }); return; }
    finally { setSaving(false); }
    toast({ tone: 'success', title: v.id ? 'Category saved' : 'Category created' });
    onClose();
  };

  return (
    <Modal open onClose={onClose} size="lg" title={v.id ? `Edit ${draft.name}` : 'New category'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>{v.id ? 'Save category' : 'Create category'}</Button></>}>
      <div className="grid gap-5">
        <Field label="Name" error={err.name}>{(p) => <Input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="e.g. Economy" data-autofocus />}</Field>
        <Field label="Description" error={err.description}>{(p) => <Textarea {...p} rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="What students will practise in this category" />}</Field>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink-2">Icon</p>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">
            {(Object.keys(categoryIcons) as CategoryIcon[]).map((k) => {
              const I = categoryIcons[k];
              return (
                <button key={k} role="radio" aria-checked={v.icon === k} aria-label={k} onClick={() => setV({ ...v, icon: k })}
                  className={cn('flex h-10 w-10 items-center justify-center rounded-lg border', v.icon === k ? 'border-pen bg-pen-50 text-pen' : 'border-line text-ink-3 hover:border-ink-4')}>
                  <I className="h-[18px] w-[18px]" />
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink-2">Category image <span className="font-normal text-ink-4">optional, replaces the icon</span></p>
          <ImageUpload value={v.imageDataUrl} onChange={(imageDataUrl) => setV({ ...v, imageDataUrl })} />
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-ink-2">Subcategories</p>
          <div className="flex gap-2">
            <Input value={sub} onChange={(e) => setSub(e.target.value)} placeholder="e.g. Budget & Economy" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } }} aria-label="New subcategory" />
            <Button variant="secondary" onClick={addSub} disabled={!sub.trim()}>Add</Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {v.subcategories.length === 0 && <p className="text-[13px] text-ink-4">No subcategories yet.</p>}
            {v.subcategories.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1 rounded-md border border-line bg-paper py-1 pl-2.5 pr-1 text-[13px] text-ink-2">
                {s.name}
                <button onClick={() => setV({ ...v, subcategories: v.subcategories.filter((x) => x.id !== s.id) })} className="rounded p-0.5 text-ink-4 hover:bg-sunken hover:text-wrong" aria-label={`Remove ${s.name}`}><LuX className="h-3.5 w-3.5" /></button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
