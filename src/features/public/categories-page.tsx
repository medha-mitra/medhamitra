import { LuArrowRight, LuUsers, LuFileText } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useQuery } from '@/hooks';
import { testService } from '@/services';
import { cn, compact } from '@/lib/utils';
import { CardGridSkeleton, ErrorState, PageHeader } from '@/components/ui';
import { CategoryGlyph, iconTone } from '@/components/brand';
import { PageContainer } from '@/components/layout/site-layout';

export function CategoriesPage() {
  const { data, loading, error, reload } = useQuery(() => testService.listCategories(), []);
  const totalTests = (data ?? []).reduce((n, c) => n + c.testCount, 0);
  return (
    <>
      <PageHeader tone="dark" crumbs={[{ label: 'Home', to: '/' }, { label: 'Categories' }]} title="Every subject, one place"
        description="Ten categories with tests at every level. Pick one to see its tests and topics.">
        {data && (
          <div className="mt-7 flex flex-wrap gap-2.5 text-[13px] font-semibold text-white/80">
            <span className="rounded-lg border border-white/12 bg-white/8 px-3 py-1.5">{data.length} categories</span>
            <span className="rounded-lg border border-white/12 bg-white/8 px-3 py-1.5">{totalTests} published tests</span>
            <span className="rounded-lg border border-white/12 bg-white/8 px-3 py-1.5">{compact(data.reduce((n, c) => n + c.attemptCount, 0))} attempts</span>
          </div>
        )}
      </PageHeader>
      <PageContainer className="py-10 sm:py-14">
        {error ? <ErrorState message="Categories couldn’t be loaded." onRetry={reload} />
          : loading || !data ? <CardGridSkeleton count={9} />
          : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((c, i) => (
                <Link key={c.id} to={`/categories/${c.id}`}
                  className={cn('light-scope card-glow group relative flex flex-col overflow-hidden rounded-3xl border border-line bg-surface p-6', i % 2 ? 'card-pink' : 'card-lavender')}>
                  <div className="relative flex items-start justify-between gap-3">
                    {c.imageDataUrl
                      ? <img src={c.imageDataUrl} alt="" className="h-12 w-12 rounded-2xl object-cover ring-1 ring-line" />
                      : <CategoryGlyph icon={c.icon} size="lg" />}
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink-4 transition-all group-hover:border-pen group-hover:bg-pen group-hover:text-white"><LuArrowRight className="h-4 w-4" /></span>
                  </div>
                  <h2 className="relative mt-5 font-display text-[20px] font-semibold tracking-[-0.015em] group-hover:text-pen-700">{c.name}</h2>
                  <p className="relative mt-1.5 text-[14.5px] leading-relaxed text-ink-3">{c.description}</p>
                  <div className="relative mt-4 flex flex-wrap gap-1.5">
                    {c.subcategories.map((s) => <span key={s.id} className="rounded-md bg-sunken px-2 py-0.5 text-[12px] font-semibold text-ink-2">{s.name}</span>)}
                  </div>
                  <div className="min-h-5 flex-1" />
                  <div className="relative flex items-center gap-4 border-t border-dashed border-line pt-4 text-[13px] font-semibold text-ink-3">
                    <span className="inline-flex items-center gap-1.5"><LuFileText className="h-4 w-4" />{c.testCount} {c.testCount === 1 ? 'test' : 'tests'}</span>
                    <span className="inline-flex items-center gap-1.5"><LuUsers className="h-4 w-4" />{compact(c.attemptCount)} attempts</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
      </PageContainer>
    </>
  );
}
