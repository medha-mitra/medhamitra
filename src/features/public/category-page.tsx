/**
 * A category's tests, grouped into sections by subcategory and level. Sections
 * come from the tags an admin has published, so unpublished sorting never shows.
 */
import { useEffect, useMemo, useState } from 'react';
import { LuArrowLeft } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { GENERAL, type Level, type Test } from '@/types';
import { LEVELS, levelName } from '@/lib/sections';
import { ButtonLink, CardGridSkeleton, EmptyState } from '@/components/ui';
import { CategoryGlyph, DifficultyMeter } from '@/components/brand';
import { TestCard } from '@/components/test-card';
import { PageContainer } from '@/components/layout/site-layout';
import { TEST_LANGUAGES, TestLanguageTiles, type TestLanguageFilter } from '@/components/test-language-tiles';

export function CategoryPage({ id }: { id: string }) {
  const category = lookup.category(id);
  const { data: all, loading } = useQuery(() => testService.listTests({ categories: [id], sort: 'popular' }), [id]);
  // English only / Telugu only / English + Telugu tiles.
  const [lang, setLang] = useState<TestLanguageFilter>('all');
  useEffect(() => setLang('all'), [id]);
  const counts = useMemo(() => {
    const c: Partial<Record<TestLanguageFilter, number>> = { all: all?.length ?? 0, en: 0, te: 0, bi: 0 };
    all?.forEach((t) => { const l = lookup.testLanguage(t); c[l] = (c[l] ?? 0) + 1; });
    return c;
  }, [all]);
  const data = useMemo(() => (lang === 'all' ? all : all?.filter((t) => lookup.testLanguage(t) === lang)), [all, lang]);

  const sections = useMemo(() => {
    if (!data || !category) return [];
    const bySubject = new Map<string, Map<Level, Test[]>>();
    for (const t of data) {
      const sec = lookup.section(t);
      const levels = bySubject.get(sec.subject) ?? new Map<Level, Test[]>();
      levels.set(sec.difficulty, [...(levels.get(sec.difficulty) ?? []), t]);
      bySubject.set(sec.subject, levels);
    }
    // Subcategories in the category's own order, anything else after, General last.
    const order = category.subcategories.map((s) => s.name);
    const rank = (name: string) => (name === GENERAL ? 1e6 : order.includes(name) ? order.indexOf(name) : 1e5);
    return [...bySubject.entries()]
      .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))
      .map(([subject, levels]) => ({
        subject,
        groups: LEVELS.filter((l) => levels.has(l)).map((l) => ({ level: l, tests: levels.get(l)! })),
        count: [...levels.values()].reduce((n, x) => n + x.length, 0),
      }));
  }, [data, category]);

  if (!category) {
    return <PageContainer className="py-20"><EmptyState title="Category not found" action={<ButtonLink to="/categories">All categories</ButtonLink>} /></PageContainer>;
  }

  return (
    <>
      <section className="art-page-header relative overflow-x-clip border-b border-line">
        <PageContainer className="relative py-10 sm:py-14">
          <Link to="/categories" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />All categories</Link>
          <div className="mt-5 flex items-center gap-4">
            <CategoryGlyph icon={category.icon} size="lg" />
            <div className="min-w-0">
              <h1 className="font-display text-[32px] font-semibold leading-tight tracking-[-0.015em] sm:text-[44px]">{category.name}</h1>
              <p className="mt-1 max-w-2xl text-[15.5px] text-ink-3">{category.description}</p>
            </div>
          </div>
          {/* Always shown, also on categories with no tests yet. */}
          <TestLanguageTiles className="mt-6" value={lang} onChange={setLang} counts={counts} />
          {sections.length > 1 && (
            <nav aria-label="Sections" className="mt-7 flex flex-wrap gap-2">
              {sections.map((s) => (
                <a key={s.subject} href={`#sec-${slug(s.subject)}`}
                  onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${slug(s.subject)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className="rounded-lg border border-line-strong bg-surface/80 px-3 py-1.5 text-[13.5px] font-semibold text-ink-2 hover:border-pen hover:text-pen">
                  {s.subject} <span className="tabular text-ink-4">{s.count}</span>
                </a>
              ))}
            </nav>
          )}
        </PageContainer>
      </section>
      <PageContainer className="py-10 sm:py-12">
        {loading || !data ? <CardGridSkeleton count={6} /> : data.length === 0 && lang !== 'all' ? (
          <EmptyState title={`No ${TEST_LANGUAGES.find((l) => l.value === lang)?.label} tests in ${category.name} yet`} description="Pick another language to see more tests." action={<button type="button" onClick={() => setLang('all')} className="font-semibold text-pen hover:underline">Show all languages</button>} />
        ) : data.length === 0 ? (
          <EmptyState title="No tests here yet" description="Tests appear here once an admin publishes them." action={<ButtonLink to="/explore">Explore all tests</ButtonLink>} />
        ) : (
          <div className="space-y-14">
            {sections.map((s) => (
              <section key={s.subject} id={`sec-${slug(s.subject)}`} className="scroll-mt-24" aria-labelledby={`h-${slug(s.subject)}`}>
                <div className="flex items-baseline justify-between gap-4 border-b border-ink/10 pb-3">
                  <h2 id={`h-${slug(s.subject)}`} className="font-display text-[26px] font-semibold tracking-[-0.015em]">{s.subject}</h2>
                  <span className="text-[14px] tabular text-ink-3">{s.count} {s.count === 1 ? 'test' : 'tests'}</span>
                </div>
                <div className="mt-6 space-y-8">
                  {s.groups.map((g) => (
                    <div key={g.level}>
                      {(s.groups.length > 1 || g.level !== 'general') && (
                        <h3 className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-ink-2">
                          {g.level === 'general' ? <span>{levelName.general} level</span> : <DifficultyMeter level={g.level} />}
                        </h3>
                      )}
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {g.tests.map((t) => <TestCard key={t.id} test={t} category={category} />)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </PageContainer>
    </>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
