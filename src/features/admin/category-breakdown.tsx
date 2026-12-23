import { Fragment, useState } from 'react';
import { LuChevronDown, LuChevronRight, LuRefreshCw } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useDataVersion } from '@/hooks';
import { lookup } from '@/services';
import { live } from '@/services/live/sync';
import { categoryBreakdown, type QuestionStats } from '@/lib/question-stats';
import { cn, num } from '@/lib/utils';
import { Button, Card, CardHeader, useToast } from '@/components/ui';
import { ScrollRow } from '@/components/scroll-row';

const COLUMNS: [keyof QuestionStats, string][] = [['total', 'Total'], ['available', 'Available'], ['en', 'English'], ['te', 'Telugu'], ['premium', 'Premium'], ['quiz', 'Regular Quiz'], ['today', 'Today’s Quiz'], ['kids', 'Kids Quiz']];

/** Questions per category and subcategory, counted from the database records on screen. */
export function CategoryBreakdownCard({ className }: { className?: string }) {
  useDataVersion();
  const toast = useToast();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const cats = lookup.allCategories();
  const { rows, total } = categoryBreakdown(cats, lookup.questions(), lookup.allTests());
  const all = open.size === cats.length;
  const flip = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const refresh = async () => {
    setBusy(true);
    try { await live.refetch(); toast({ tone: 'success', title: 'Counts refreshed' }); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t refresh', description: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const cells = (s: QuestionStats, strong = false) => COLUMNS.map(([k]) => <td key={k} className={cn('px-3 py-2.5 text-right tabular', strong && 'font-semibold text-ink', !s[k] && 'text-ink-4')}>{num(s[k])}</td>);
  return (
    <Card className={cn('overflow-hidden', className)} data-testid="category-breakdown">
      <CardHeader title="Questions by category" description="Select a category to see its subcategories, or its name to open those questions."
        action={<div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setOpen(all ? new Set() : new Set(cats.map((c) => c.id)))}>{all ? 'Collapse all' : 'Expand all'}</Button>
          <Button size="sm" variant="secondary" loading={busy} icon={<LuRefreshCw className="h-3.5 w-3.5" />} onClick={refresh}>Refresh</Button></div>} />
      <ScrollRow table label="Category table" className="mt-3">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-y border-line bg-paper text-[12.5px] text-ink-3">
            <tr><th className="py-2.5 pl-5 pr-3 font-medium">Category</th><th className="px-3 py-2.5 font-medium">Subcategory</th>{COLUMNS.map(([k, l]) => <th key={k} className="whitespace-nowrap px-3 py-2.5 text-right font-medium">{l}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line text-ink-2">
            {rows.map(({ category: c, stats, subs }) => (
              <Fragment key={c.id}>
                <tr className="hover:bg-paper/60">
                  <td className="py-2.5 pl-3 pr-3">
                    <span className="flex items-center gap-1">
                      <button type="button" aria-expanded={open.has(c.id)} aria-label={`${open.has(c.id) ? 'Hide' : 'Show'} subcategories of ${c.name}`} onClick={() => flip(c.id)} className="rounded p-1 text-ink-3 hover:bg-sunken">{open.has(c.id) ? <LuChevronDown className="h-4 w-4" /> : <LuChevronRight className="h-4 w-4" />}</button>
                      <Link to={`/admin/questions/${encodeURIComponent(c.id)}`} className="font-semibold text-ink hover:text-pen hover:underline">{c.name}</Link>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-ink-4">{c.subcategories.length ? 'All' : 'None yet'}</td>{cells(stats, true)}
                </tr>
                {open.has(c.id) && subs.map((s) => (
                  <tr key={s.name} className="bg-paper/50 text-[13.5px]">
                    <td className="pl-11 text-ink-4" aria-hidden>↳</td>
                    <td className="px-3 py-2"><Link to={`/admin/questions/${encodeURIComponent(c.id)}/${encodeURIComponent(s.name)}`} className="hover:text-pen hover:underline">{s.name}</Link></td>{cells(s.stats)}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
          <tfoot><tr className="border-t-2 border-line-strong bg-paper"><td className="py-3 pl-5 pr-3 font-bold text-ink">All categories</td><td />{cells(total, true)}</tr></tfoot>
        </table>
      </ScrollRow>
      <p className="border-t border-line px-5 py-3 text-[12.5px] text-ink-3">Total counts each question once. The other columns overlap: one question can be in both languages and in several quizzes, so they don’t add up to Total. Available = in a published test or a quiz.</p>
    </Card>
  );
}
