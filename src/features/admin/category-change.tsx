import { useState } from 'react';
import { LuFolderInput } from 'react-icons/lu';
import { GENERAL } from '@/types';
import { lookup, testService } from '@/services';
import { pluralize } from '@/lib/utils';
import { Button, Select, useToast } from '@/components/ui';
import { subcategoryOptions } from './tag-pickers';

/** "Change category": pick a category, then one of its own subcategories, then save. One question or many. */
export function CategoryChange({ ids, categoryId, subject = GENERAL, label, onDone }: { ids: string[]; categoryId?: string; subject?: string; label: string; onDone?: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState(categoryId ?? '');
  const [sub, setSub] = useState(subject);
  const [busy, setBusy] = useState(false);
  const start = () => { setCat(categoryId ?? ''); setSub(subject); setOpen(true); };
  const save = async () => {
    setBusy(true);
    try {
      await testService.setQuestionCategory(ids, cat, sub);
      toast({ tone: 'success', title: `Moved ${ids.length > 1 ? pluralize(ids.length, 'question') : 'question'} to ${lookup.category(cat)?.name} › ${sub}` });
      setOpen(false); onDone?.();
    } catch (e) { toast({ tone: 'error', title: 'Couldn’t change the category', description: (e as Error).message }); }
    finally { setBusy(false); }
  };
  if (!open) {
    return <Button size="sm" variant="secondary" className="h-8 text-[12.5px]" icon={<LuFolderInput className="h-3.5 w-3.5" />} onClick={start} aria-label={`Change category for: ${label}`}>Change category</Button>;
  }
  return (
    <div className="flex w-full flex-col gap-2 rounded-lg border border-pen/40 bg-pen-50/60 p-2.5 sm:w-auto sm:flex-row sm:items-center" role="group" aria-label={`Change category for: ${label}`}>
      <Select aria-label="New category" value={cat} disabled={busy} className="sm:w-48" onChange={(e) => { setCat(e.target.value); setSub(GENERAL); }}>
        {!cat && <option value="">Choose a category</option>}
        {lookup.allCategories().map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <Select aria-label="New subcategory" value={sub} disabled={busy || !cat} className="sm:w-48" onChange={(e) => setSub(e.target.value)}>
        {subcategoryOptions(cat).map((n) => <option key={n} value={n}>{n}</option>)}
      </Select>
      <div className="flex gap-2">
        <Button size="sm" loading={busy} disabled={!cat || (ids.length === 1 && cat === categoryId && sub === subject)} onClick={save}>Save</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
