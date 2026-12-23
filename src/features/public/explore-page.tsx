import { useEffect, useMemo, useState } from 'react';
import { LuSearch, LuSlidersHorizontal, LuX, LuSearchX } from 'react-icons/lu';
import type { Level, TestFilters } from '@/types';
import { useDebounced, useQuery, useSession } from '@/hooks';
import { defaultFilters, lookup, testService } from '@/services';
import { cn } from '@/lib/utils';
import { Badge, Button, CardGridSkeleton, Checkbox, EmptyState, ErrorState, Input, Select, Sheet } from '@/components/ui';
import { CategoryGlyph } from '@/components/brand';
import { TestCard } from '@/components/test-card';
import { PageContainer } from '@/components/layout/site-layout';
import { ScrollRow } from '@/components/scroll-row';
import { languageCounts, TEST_LANGUAGES, TestLanguageTiles } from '@/components/test-language-tiles';

const difficulties: { value: Level | 'all'; label: string }[] = [
  { value: 'all', label: 'Any level' }, { value: 'general', label: 'General' }, { value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' },
];
const accessOpts: { value: TestFilters['access']; label: string }[] = [
  { value: 'all', label: 'Free and paid' }, { value: 'free', label: 'Free only' }, { value: 'paid', label: 'Paid only' },
];
const languages = TEST_LANGUAGES;
const sorts: { value: TestFilters['sort']; label: string }[] = [
  { value: 'popular', label: 'Most popular' }, { value: 'newest', label: 'Newest' }, { value: 'rating', label: 'Highest rated' },
{ value: 'price-low', label: 'Price: low to high' }, { value: 'price-high', label: 'Price: high to low' },
];

function RadioGroup<T extends string>({ legend, value, options, onChange }: { legend: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-[13px] font-semibold text-ink">{legend}</legend>
      <div className="space-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-2.5 rounded-md py-1 text-sm text-ink-2 hover:text-ink">
            <input type="radio" className="peer sr-only" checked={value === o.value} onChange={() => onChange(o.value)} name={legend} />
            <span className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-ink-4 peer-checked:border-pen peer-focus-visible:ring-2 peer-focus-visible:ring-pen/40">
              {value === o.value && <span className="h-2 w-2 rounded-full bg-pen" />}
            </span>
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FilterPanel({ f, set }: { f: TestFilters; set: (p: Partial<TestFilters>) => void }) {
  const cats = lookup.categories();
  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-2.5 text-[13px] font-semibold text-ink">Category</legend>
        <div className="space-y-2">
          {cats.map((c) => (
            <Checkbox key={c.id} checked={f.categories.includes(c.id)} label={c.name}
              onChange={(on) => set({ categories: on ? [...f.categories, c.id] : f.categories.filter((x) => x !== c.id) })} />
          ))}
        </div>
      </fieldset>
      <RadioGroup legend="Language" value={f.language ?? 'all'} options={languages} onChange={(language) => set({ language })} />
      <RadioGroup legend="Difficulty" value={f.difficulty} options={difficulties} onChange={(difficulty) => set({ difficulty })} />
      <RadioGroup legend="Price" value={f.access} options={accessOpts} onChange={(access) => set({ access })} />
    </div>
  );
}

export function ExplorePage({ categoryId }: { categoryId?: string }) {
  const { user } = useSession();
  const [f, setF] = useState<TestFilters>({ ...defaultFilters, categories: categoryId ? [categoryId] : [] });
  const [sheet, setSheet] = useState(false);
  useEffect(() => setF({ ...defaultFilters, categories: categoryId ? [categoryId] : [] }), [categoryId]);
  const set = (p: Partial<TestFilters>) => setF((s) => ({ ...s, ...p }));
  const query = useDebounced(f.query, 180);
  const effective = { ...f, query };
  const { data, loading, error, reload } = useQuery(() => testService.listTests(effective), [effective]);
  const featured = useQuery(() => testService.listTests({ sort: 'rating' }), []);
  const anyLang = useQuery(() => testService.listTests({ ...effective, language: 'all' }), [effective]);
  const owned = lookup.ownedTestIds(user?.id);
  const cats = lookup.categories();
  const category = categoryId ? lookup.category(categoryId) : undefined;

  const chips = useMemo(() => {
    const out: { key: string; label: string; clear: () => void }[] = [];
    f.categories.forEach((id) => out.push({ key: id, label: cats.find((c) => c.id === id)?.name ?? id, clear: () => set({ categories: f.categories.filter((x) => x !== id) }) }));
    if (f.difficulty !== 'all') out.push({ key: 'd', label: difficulties.find((d) => d.value === f.difficulty)!.label, clear: () => set({ difficulty: 'all' }) });
    if (f.language && f.language !== 'all') out.push({ key: 'l', label: languages.find((d) => d.value === f.language)!.label, clear: () => set({ language: 'all' }) });
    if (f.access !== 'all') out.push({ key: 'a', label: accessOpts.find((d) => d.value === f.access)!.label, clear: () => set({ access: 'all' }) });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, cats]);
  const filtering = chips.length > 0 || !!f.query;
  const clearAll = () => setF({ ...defaultFilters, sort: f.sort, categories: categoryId ? [categoryId] : [] });

  return (
    <>
    <section className="art-page-header relative overflow-x-clip border-b border-line">
      <PageContainer className="relative py-12 sm:py-16">
        <header className="max-w-3xl">
          {category ? (
            <div className="flex items-center gap-4">
              <CategoryGlyph icon={category.icon} size="lg" />
              <div>
                <h1 className="font-display text-[32px] font-semibold leading-tight tracking-[-0.015em] sm:text-[44px]">{category.name}</h1>
                <p className="mt-1 text-[15.5px] text-ink-3">{category.description}</p>
              </div>
            </div>
          ) : (
            <>
              <h1 className="font-display text-[34px] font-semibold leading-tight tracking-[-0.015em] sm:text-[48px]">Explore tests</h1>
              <p className="mt-2 text-[16.5px] text-ink-3">Search every test on Medha Mitra, then narrow by subject, level and price.</p>
            </>
          )}
        </header>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Input value={f.query} onChange={(e) => set({ query: e.target.value })} placeholder="Search tests, subjects or exams, e.g. “SSC”" aria-label="Search tests"
              leading={<LuSearch className="h-[18px] w-[18px]" />} className="h-13 rounded-lg pl-10 text-[15.5px]" />
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex lg:block">
            <Button variant="secondary" className="h-13 px-3.5 lg:hidden" icon={<LuSlidersHorizontal className="h-4 w-4" />} onClick={() => setSheet(true)}>
              Filters{chips.length > 0 && <Badge tone="marker" className="ml-0.5">{chips.length}</Badge>}
            </Button>
            <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Select value={f.sort} onChange={(e) => set({ sort: e.target.value as TestFilters['sort'] })} aria-label="Sort tests" className="h-13 rounded-lg font-semibold">
                {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </div>
          </div>
        </div>
        <TestLanguageTiles className="mt-5" value={f.language ?? 'all'} counts={languageCounts(anyLang.data)} onChange={(language) => set({ language })} />
        {!categoryId && (
          <ScrollRow label="Categories" className="mt-2">
            {cats.map((c) => {
              const on = f.categories.includes(c.id);
              return (
                <button key={c.id} onClick={() => set({ categories: on ? f.categories.filter((x) => x !== c.id) : [...f.categories, c.id] })} aria-pressed={on}
                  className={cn('shrink-0 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors', on ? 'border-pen bg-pen text-white' : 'border-line bg-paper text-ink-2 hover:border-ink/25')}>{c.name}</button>
              );
            })}
          </ScrollRow>
        )}
      </PageContainer>
    </section>
    <PageContainer className="overflow-x-clip py-10 sm:py-12">
      {!filtering && !categoryId && (
        <section aria-labelledby="featured-h">
          <h2 id="featured-h" className="font-display text-[22px] font-semibold tracking-[-0.015em]">Featured this week</h2>
          {featured.data ? (
            <div className="no-scrollbar -mx-4 mt-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
              {featured.data.filter((t) => t.featured).slice(0, 3).map((t) => (
                <TestCard key={t.id} test={t} category={cats.find((c) => c.id === t.categoryId)} owned={owned.has(t.id)} className="w-[85vw] max-w-sm shrink-0 snap-start sm:w-auto sm:max-w-none" />
              ))}
            </div>
          ) : <CardGridSkeleton count={3} className="mt-4" />}
        </section>
      )}

      <div className={cn('grid grid-cols-1 gap-8 lg:grid-cols-[250px_1fr]', !filtering && !categoryId && 'mt-12')}>
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24 rounded-2xl border border-line/80 bg-surface p-5 shadow-card">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Filters</h2>
              {chips.length > 0 && <button onClick={clearAll} className="text-[13px] font-medium text-pen hover:underline">Clear all</button>}
            </div>
            <FilterPanel f={f} set={set} />
          </div>
        </aside>

        <section aria-live="polite" aria-busy={loading}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="mr-2 font-display text-[22px] font-semibold tracking-[-0.015em]">
              {filtering ? 'Matching tests' : f.sort === 'popular' ? 'Popular tests' : 'All tests'}
            </h2>
            {data && <span className="text-sm text-ink-3">{data.length} {data.length === 1 ? 'test' : 'tests'}</span>}
          </div>
          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {chips.map((c) => (
                <button key={c.key} onClick={c.clear} className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface py-1 pl-2.5 pr-1.5 text-[13px] text-ink-2 hover:border-ink-4">
                  {c.label}<LuX className="h-3.5 w-3.5 text-ink-4" /><span className="sr-only">Remove filter</span>
                </button>
              ))}
              <button onClick={clearAll} className="px-1.5 text-[13px] font-medium text-pen hover:underline">Clear all</button>
            </div>
          )}

          {error ? <ErrorState message="Tests couldn’t be loaded." onRetry={reload} />
            : loading || !data ? <CardGridSkeleton count={6} className="sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3" />
            : data.length === 0 ? (
              <EmptyState icon={<LuSearchX className="h-5 w-5" />} title="No tests match these filters"
                description={f.query ? `Nothing matches “${f.query}” with the current filters. Try a broader search or remove a filter.` : 'Remove a filter to see more tests.'}
                action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} />
            ) : (
              <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3')}>
                {data.map((t) => <TestCard key={t.id} test={t} category={cats.find((c) => c.id === t.categoryId)} owned={owned.has(t.id)} />)}
              </div>
            )}
        </section>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} side="bottom" title="Filters">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-4">
          <h2 className="font-display text-lg font-semibold">Filters</h2>
          <button onClick={() => setSheet(false)} className="rounded-md p-2 text-ink-3 hover:bg-sunken" aria-label="Close filters"><LuX className="h-5 w-5" /></button>
        </div>
        <div className="px-5 py-5"><FilterPanel f={f} set={set} /></div>
        <div className="sticky bottom-0 flex gap-2 border-t border-line bg-surface p-4">
          <Button variant="secondary" className="flex-1" onClick={clearAll}>Clear all</Button>
          <Button className="flex-1" onClick={() => setSheet(false)}>Show {data?.length ?? ''} tests</Button>
        </div>
      </Sheet>
    </PageContainer>
    </>
  );
}
