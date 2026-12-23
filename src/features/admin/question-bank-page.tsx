import { useEffect, useMemo, useState } from 'react';
import { LuPlus, LuSearch, LuEllipsis, LuPencil, LuCopy, LuTrash2, LuEye, LuImage, LuUpload, LuChevronDown, LuChevronLeft, LuChevronRight, LuCrown, LuRotateCcw, LuSend, LuCircleCheck, LuX } from 'react-icons/lu';
import { GENERAL, type Lang, type Level, type Question, type QuestionType, type QuizPool } from '@/types';
import { hasDraftTags, LEVELS, levelName } from '@/lib/sections';
import { inLanguage, langCounts, LANGS, langName, langNameEn } from '@/lib/lang';
import { groupBySubcategory } from '@/lib/question-stats';
import { useDataVersion, useDebounced, useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { cn, formatDate, pluralize } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, Checkbox, ConfirmDialog, EmptyState, Input, Menu, Modal, RowsSkeleton, Select, Tabs, useToast } from '@/components/ui';
import { CategoryGlyph } from '@/components/brand';
import { ScrollRow } from '@/components/scroll-row';
import { NotAvailable } from '@/components/language-buttons';
import { AdminHeader } from '@/components/layout/admin-layout';
import { PdfButton } from './pdf-button';
import { questionTypeLabel } from '@/features/examination/question-view';
import { QuestionEditor, blankQuestion, type QuestionDraft } from './question-editor';
import { LanguageBadges, POOL_NAMES, POOLS, PremiumBadge, QuestionDetails } from './question-details';
import { CategoryChange } from './category-change';
import { DataTransfer } from './data-transfer';
import { TagPickers, pill } from './tag-pickers';

type GroupBy = 'subcategory' | 'level' | 'none';

/** Banner that shows unpublished sorting and publishes it. */
function PublishBar() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useDataVersion();
  const n = testService.draftTagCount();
  if (!n) {
    return (
      <p className="mb-4 flex items-center gap-2 rounded-lg border border-ok/25 bg-ok-50 px-4 py-2.5 text-[13.5px] text-ink-2">
        <LuCircleCheck className="h-4 w-4 text-ok" />All sorting is published. Students see every subcategory and level shown here.
      </p>
    );
  }
  return (
    <div role="status" className="sticky top-2 z-20 mb-4 flex flex-col gap-3 rounded-xl border border-marker/60 bg-marker-50 px-4 py-3 shadow-card sm:flex-row sm:items-center">
      <p className="flex-1 text-[14px] leading-snug text-ink-2">
        <span className="font-semibold text-ink">{n} question{n > 1 ? 's have' : ' has'} unpublished sorting.</span>{' '}
        Students still see the old subcategory and level until you publish.
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirm(true)}>Discard</Button>
        <Button size="sm" loading={busy} icon={<LuSend className="h-4 w-4" />}
          onClick={async () => {
            setBusy(true);
            try { const k = await testService.publishDrafts(); toast({ tone: 'success', title: `Published sorting for ${k} question${k > 1 ? 's' : ''}`, description: 'Category pages now show tests in their new sections.' }); }
            catch (e) { toast({ tone: 'error', title: 'Couldn’t publish the sorting', description: (e as Error).message }); }
            finally { setBusy(false); }
          }}>
          Publish changes
        </Button>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Discard unpublished sorting?" confirmLabel="Discard changes" tone="danger"
        description={`${n} question${n > 1 ? 's go' : ' goes'} back to the subcategory and level students currently see.`}
        onConfirm={async () => {
          setConfirm(false);
          try { await testService.discardDrafts(); toast({ tone: 'info', title: 'Unpublished sorting discarded' }); }
          catch (e) { toast({ tone: 'error', title: 'Couldn’t discard the sorting', description: (e as Error).message }); }
        }} />
    </div>
  );
}

const noFilters = { query: '', categoryIds: [] as string[], subject: 'all', difficulty: 'all' as Level | 'all', type: 'all' as QuestionType | 'all', status: 'all' as 'all' | 'draft' | 'published', pool: 'all' as 'all' | QuizPool | 'none', lang: 'all' as Lang | 'all', premium: 'all' as 'all' | 'yes' | 'no' };

/** `categoryId` / `subject` come from links on the overview (/admin/questions/<category>/<subcategory>). */
export function AdminQuestionBankPage({ categoryId, subject }: { categoryId?: string; subject?: string }) {
  const toast = useToast();
  const [f, setFilters] = useState({ ...noFilters, categoryIds: categoryId ? [categoryId] : [], subject: subject ?? 'all' });
  useEffect(() => { if (categoryId) setFilters({ ...noFilters, categoryIds: [categoryId], subject: subject ?? 'all' }); }, [categoryId, subject]);
  const [groupBy, setGroupBy] = useState<GroupBy>('subcategory');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pageSize, setPageSize] = useState(25);
  const [pageNo, setPageNo] = useState(0);
  const setF = (next: typeof f) => { setFilters(next); setPageNo(0); };
  const query = useDebounced(f.query);
  // Everything except the category and subcategory: the pills count from this, so they follow the other filters.
  const { data: outside, loading } = useQuery(() => testService.listQuestions({ ...f, query, categoryIds: [], subject: 'all' }), [query, f.difficulty, f.type, f.status, f.pool, f.lang, f.premium]);
  const inCats = useMemo(() => (outside ?? []).filter((q) => !f.categoryIds.length || f.categoryIds.includes(q.categoryId)), [outside, f.categoryIds]);
  const data = useMemo(() => (outside ? inCats.filter((q) => f.subject === 'all' || q.subject === f.subject) : undefined), [outside, inCats, f.subject]);
  const catCount = useMemo(() => { const m = new Map<string, number>(); (outside ?? []).forEach((q) => m.set(q.categoryId, (m.get(q.categoryId) ?? 0) + 1)); return m; }, [outside]);
  const bankLangs = langCounts(lookup.questions());
  const attempt = async (what: string, run: () => Promise<unknown>, done: string, description?: string) => {
    try { await run(); toast({ tone: 'success', title: done, description }); return true; }
    catch (e) { toast({ tone: 'error', title: what, description: (e as Error).message }); return false; }
  };
  const many = (ids: string[]) => (ids.length > 1 ? ` for ${ids.length} questions` : '');
  const saveTags = (ids: string[], tags: { subject?: string; difficulty?: Level }) => {
    const what = tags.subject ? `Subcategory ${tags.subject}` : `Level ${levelName[tags.difficulty!]}`;
    return attempt('Couldn’t save the sorting', () => testService.setQuestionTags(ids, tags), `${what} saved as a draft${many(ids)}`, 'Press Publish changes when you’re ready for students to see it.');
  };
  const savePremium = (ids: string[], on: boolean) => attempt('Couldn’t change Premium', () => testService.setPremium(ids, on), on ? `Marked as Premium${many(ids)}` : `Premium removed${many(ids)}`);
  const savePool = (ids: string[], p: QuizPool, on: boolean) => attempt('Couldn’t change the quiz', () => testService.setQuizPool(ids, p, on), `${on ? 'Added to' : 'Removed from'} ${POOL_NAMES[p]}${many(ids)}`);
  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  // Bulk actions apply to what is on the current filter only, never to hidden questions.
  const chosen = (data ?? []).filter((q) => selected.has(q.id));
  const chosenIds = chosen.map((q) => q.id);
  const selCats = new Set(chosen.map((q) => q.categoryId));
  const [editing, setEditing] = useState<QuestionDraft | null>(null);
  const [preview, setPreview] = useState<Question | null>(null);
  const [del, setDel] = useState<Question | null>(null);
  const [deleting, setDeleting] = useState(false);
  const cats = lookup.allCategories();
  const oneCat = f.categoryIds.length === 1 ? cats.find((c) => c.id === f.categoryIds[0]) : undefined;
  const drafts = (data ?? []).filter(hasDraftTags).length;
  const filtered = JSON.stringify(f) !== JSON.stringify(noFilters);
  const toggleCat = (id: string) => setF({ ...f, subject: 'all', categoryIds: f.categoryIds.includes(id) ? f.categoryIds.filter((x) => x !== id) : [...f.categoryIds, id] });
  const catNames = f.categoryIds.map((id) => cats.find((c) => c.id === id)?.name).filter(Boolean).join(', ');
  const newDraft = (): QuestionDraft => ({ ...blankQuestion(oneCat?.id ?? lookup.mixedCategoryId()), ...(f.pool !== 'all' && f.pool !== 'none' ? { quizPools: [f.pool] } : {}), premium: f.premium === 'yes' || undefined });

  // Pages follow the order on screen: category, subcategory (or level), newest first.
  const ordered = useMemo(() => {
    const list = data ?? [];
    if (groupBy === 'none') return list;
    if (groupBy === 'level') return [...list].sort((a, b) => LEVELS.indexOf(a.difficulty) - LEVELS.indexOf(b.difficulty));
    return cats.flatMap((c) => groupBySubcategory(c, list.filter((q) => q.categoryId === c.id)).flatMap((g) => [...g.questions].reverse()));
  }, [data, groupBy]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(ordered.length / pageSize));
  const at = Math.min(pageNo, pages - 1);
  const shown = useMemo(() => ordered.slice(at * pageSize, (at + 1) * pageSize), [ordered, at, pageSize]);
  const groupTotal = (q: Question) => (data ?? []).filter((x) => (groupBy === 'level' ? x.difficulty === q.difficulty : x.categoryId === q.categoryId && x.subject === q.subject)).length;

  // Auto-segregation: group by category then subcategory, or by level.
  const groups = useMemo(() => {
    const list = shown;
    if (groupBy === 'none') return [{ key: 'all', title: `${list.length} questions`, icon: undefined, items: list }];
    const map = new Map<string, { key: string; title: string; icon?: Question['categoryId']; order: number; items: Question[] }>();
    for (const q of list) {
      const cat = cats.find((c) => c.id === q.categoryId);
      let key: string, title: string, order: number;
      if (groupBy === 'level') {
        key = q.difficulty;
        title = `${levelName[q.difficulty]} level`;
        order = LEVELS.indexOf(q.difficulty);
      } else {
        const subIdx = cat?.subcategories.findIndex((s) => s.name === q.subject) ?? -1;
        key = `${q.categoryId}|${q.subject}`;
        title = `${cat?.name ?? 'Uncategorised'}  ›  ${q.subject}`;
        order = (cat?.order ?? 99) * 100 + (q.subject === GENERAL ? 90 : subIdx >= 0 ? subIdx : 50);
      }
      const g = map.get(key) ?? { key, title, icon: groupBy === 'subcategory' ? q.categoryId : undefined, order, items: [] };
      g.items.push(q);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => a.order - b.order);
  }, [shown, groupBy, cats]);

  return (
    <>
      <AdminHeader title="Question bank" description={`${data?.length ?? '–'} of ${lookup.questions().length} questions match your filters. Set a subcategory and level, then publish to sort tests for students.`}
        actions={<><DataTransfer dataset="questions" />
          <PdfButton title={f.categoryIds.length ? catNames : 'Question bank'} questions={() => data ?? []} />
          <ButtonLink to="/admin/upload" variant="secondary" icon={<LuUpload className="h-4 w-4" />}>Upload papers</ButtonLink>
          <Button icon={<LuPlus className="h-4 w-4" />} onClick={() => setEditing(newDraft())}>New question</Button></>} />

      <PublishBar />
      {/* Categories: one line that scrolls sideways. Pick one, several or all; the counts follow the other filters. */}
      <ScrollRow label="Categories" className="mb-1">
        <CatPill on={!f.categoryIds.length} count={outside?.length} onClick={() => setF({ ...f, categoryIds: [], subject: 'all' })}>All categories</CatPill>
        {cats.map((c) => <CatPill key={c.id} on={f.categoryIds.includes(c.id)} count={catCount.get(c.id) ?? 0} onClick={() => toggleCat(c.id)}>{c.name}</CatPill>)}
      </ScrollRow>
      <p className="mb-4 text-[13px] text-ink-3" role="status" data-testid="category-total">
        {f.categoryIds.length > 1 ? <><b className="text-ink">{pluralize(inCats.length, 'question')}</b> in {f.categoryIds.length} categories: {f.categoryIds.map((id) => `${cats.find((c) => c.id === id)?.name} ${catCount.get(id) ?? 0}`).join(' + ')}</>
          : f.categoryIds.length === 1 ? <><b className="text-ink">{pluralize(inCats.length, 'question')}</b> in {catNames}. Choose more categories to add them up.</>
            : <><b className="text-ink">{pluralize(inCats.length, 'question')}</b> in all categories. Choose one or more categories to narrow the list.</>}
      </p>

      <div className="mb-3 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Language filter">
        <span className="text-[13px] font-semibold text-ink-3">Language</span>
        {(['all', ...LANGS] as const).map((l) => {
          const off = l !== 'all' && !bankLangs[l];
          return (
            <button key={l} type="button" role="radio" aria-checked={f.lang === l} disabled={off} onClick={() => setF({ ...f, lang: l })} title={off ? `No ${langNameEn[l as Lang]} questions yet` : undefined}
              className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors', off ? 'cursor-not-allowed border-dashed border-line-strong bg-sunken text-ink-4' : f.lang === l ? 'border-pen bg-pen text-white' : 'border-line bg-surface text-ink-2 hover:border-pen/60')}>
              {l === 'all' ? 'All languages' : <>{langNameEn[l]}{l !== 'en' && <span lang={l}> ({langName[l]})</span>}</>}{off && <NotAvailable />}
            </button>
          );
        })}
        <Button size="sm" variant="ghost" disabled={!filtered} className="ml-auto" icon={<LuRotateCcw className="h-3.5 w-3.5" />} onClick={() => setF({ ...noFilters })}>Reset filters</Button>
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-3">
        <div className="col-span-2 md:col-span-3"><Input value={f.query} onChange={(e) => setF({ ...f, query: e.target.value })} placeholder="Search questions and options" leading={<LuSearch className="h-4 w-4" />} aria-label="Search questions" /></div>
        <Select aria-label="Subcategory filter" value={f.subject} disabled={!oneCat} title={oneCat ? undefined : 'Choose one category to filter by subcategory'} onChange={(e) => setF({ ...f, subject: e.target.value })}>
          <option value="all">{oneCat ? 'Any subcategory' : 'Subcategory: choose one category'}</option>
          {oneCat && [...oneCat.subcategories.map((s) => s.name).filter((n) => n !== GENERAL), GENERAL].map((n) => <option key={n} value={n}>{n} ({inCats.filter((q) => q.subject === n).length})</option>)}
        </Select>
        <Select aria-label="Level filter" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value as typeof f.difficulty })}>
          <option value="all">Any level</option>{LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
        </Select>
        <Select aria-label="Publish status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}>
          <option value="all">Draft or published</option><option value="draft">Unpublished changes</option><option value="published">Published</option>
        </Select>
        <Select aria-label="Quiz" value={f.pool} onChange={(e) => setF({ ...f, pool: e.target.value as typeof f.pool })}>
          <option value="all">In a quiz or not</option>{POOLS.map((p) => <option key={p} value={p}>{POOL_NAMES[p]}</option>)}<option value="none">Not in a quiz</option>
        </Select>
        <Select aria-label="Question type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as QuestionType | 'all' })}><option value="all">All types</option>{(Object.keys(questionTypeLabel) as QuestionType[]).map((t) => <option key={t} value={t}>{questionTypeLabel[t]}</option>)}</Select>
        <Select aria-label="Premium filter" value={f.premium} onChange={(e) => setF({ ...f, premium: e.target.value as typeof f.premium })}><option value="all">Premium or not</option><option value="yes">Premium only</option><option value="no">Not premium</option></Select>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-semibold text-ink-3">Group by</span>
        <Tabs size="sm" value={groupBy} onChange={setGroupBy} items={[{ value: 'subcategory', label: 'Category and subcategory' }, { value: 'level', label: 'Level' }, { value: 'none', label: 'No grouping' }]} />
        <div className="ml-auto flex flex-wrap gap-3 text-[13px] font-semibold">
          {drafts > 0 && f.status !== 'draft' && <button onClick={() => setF({ ...f, status: 'draft' })} className="text-pen hover:underline">{drafts} with unpublished changes</button>}
          {f.status !== 'all' && <button onClick={() => setF({ ...f, status: 'all' })} className="text-ink-3 hover:underline">Show all</button>}
        </div>
      </div>
      {chosen.length > 0 && (
        <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-pen/30 bg-pen-50 px-4 py-2.5 shadow-card">
          <span className="text-[14px] font-semibold text-ink">{chosen.length} selected</span>
          {selCats.size === 1 ? (
            <TagPickers categoryId={[...selCats][0]} subject={GENERAL} difficulty="general" label="selected questions"
              onChange={(t) => saveTags(chosenIds, t)} />
          ) : <span className="text-[13px] text-ink-3">Select questions from one category to set a subcategory together.</span>}
          {selCats.size > 1 && (
            <label className="relative">
              <span className="sr-only">Level for selected questions</span>
              <select aria-label="Level for selected questions" value="" onChange={(e) => e.target.value && saveTags(chosenIds, { difficulty: e.target.value as Level })} className={cn(pill, 'border-line-strong text-ink-2')}>
                <option value="">Set level…</option>{LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
              </select>
              <LuChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
            </label>
          )}
          <CategoryChange key={chosenIds.join()} ids={chosenIds} label="selected questions" />
          <label className="relative">
            <span className="sr-only">Premium for selected questions</span>
            <select aria-label="Premium for selected questions" value="" onChange={(e) => e.target.value && savePremium(chosenIds, e.target.value === 'on')} className={cn(pill, 'border-line-strong text-ink-2')}>
              <option value="">Premium…</option><option value="on">Mark as Premium</option><option value="off">Remove Premium</option>
            </select>
            <LuChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
          </label>
          <label className="relative">
            <span className="sr-only">Quizzes for selected questions</span>
            <select aria-label="Quizzes for selected questions" value="" onChange={(e) => { const [p, on] = e.target.value.split(':'); if (p) void savePool(chosenIds, p as QuizPool, on === 'on'); }} className={cn(pill, 'border-line-strong text-ink-2')}>
              <option value="">Quizzes…</option>
              {POOLS.map((p) => <option key={p} value={`${p}:on`}>Add to {POOL_NAMES[p]}</option>)}{POOLS.map((p) => <option key={`${p}x`} value={`${p}:off`}>Remove from {POOL_NAMES[p]}</option>)}
            </select>
            <LuChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
          </label>
          <button onClick={() => setSelected(new Set())} className="ml-auto inline-flex items-center gap-1 text-[13px] font-semibold text-ink-3 hover:text-ink"><LuX className="h-4 w-4" />Clear selection</button>
        </div>
      )}

      {!!data?.length && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] font-semibold text-ink-2"><input type="checkbox" className="h-4 w-4 accent-[var(--color-pen)]" aria-label="Select every question that matches the filters"
            checked={chosen.length === data.length} onChange={(e) => setSelected(e.target.checked ? new Set(data.map((q) => q.id)) : new Set())} />Select all {data.length}</label>
          <Pager className="ml-auto" at={at} pages={pages} total={ordered.length} size={pageSize} onPage={setPageNo} onSize={(n) => { setPageSize(n); setPageNo(0); }} />
        </div>
      )}
      {loading || !data ? <Card><RowsSkeleton rows={8} /></Card> : data.length === 0 ? (
        <EmptyState title="No questions match" description="Change the filters or write a new question." action={<div className="flex gap-2">{filtered && <Button variant="secondary" onClick={() => setF({ ...noFilters })}>Reset filters</Button>}<Button onClick={() => setEditing(newDraft())}>New question</Button></div>} />
      ) : (
        <div className="space-y-4">
          {groups.map((g) => {
            const cat = g.icon ? lookup.category(g.icon) : undefined;
            return (
              <Card key={g.key} className="overflow-hidden">
                {groupBy !== 'none' && (
                  <div className="flex items-center gap-3 border-b border-line bg-paper px-4 py-2.5 sm:px-5">
                    {cat && <CategoryGlyph icon={cat.icon} size="sm" />}
                    <input type="checkbox" className="h-4 w-4 accent-[var(--color-pen)]" aria-label={`Select all in ${g.title}`}
                      checked={g.items.every((q) => selected.has(q.id))}
                      onChange={(e) => setSelected((s) => { const n = new Set(s); g.items.forEach((q) => (e.target.checked ? n.add(q.id) : n.delete(q.id))); return n; })} />
                    <p className={cn('text-[14px] font-semibold', g.title.includes(GENERAL) ? 'text-ink-3' : 'text-ink')}>{g.title}</p>
                    <Badge tone="neutral" className="ml-auto">{groupTotal(g.items[0])}</Badge>
                  </div>
                )}
                <ul className="divide-y divide-line">
                  {g.items.map((q) => (
                    <li key={q.id} className={cn('flex items-start gap-3 px-4 py-3.5 sm:px-5', selected.has(q.id) && 'bg-pen-50/50')}>
                      <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-pen)]" checked={selected.has(q.id)} onChange={() => toggleSel(q.id)} aria-label={`Select question: ${q.text.slice(0, 40)}`} />
                      <div className="min-w-0 flex-1">
                        <button className="block text-left" onClick={() => setPreview(q)}>
                          <p className="break-words text-[14.5px] leading-snug text-ink hover:text-pen" lang={inLanguage(q, 'en') ? 'en' : 'te'}>{q.text}</p>
                        </button>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                          {q.premium && <PremiumBadge />}
                          {POOLS.filter((p) => q.quizPools?.includes(p)).map((p) => <Badge key={p} tone="marker">{POOL_NAMES[p]}</Badge>)}
                          <LanguageBadges q={q} />
                          <Badge tone="pen">{questionTypeLabel[q.type]}</Badge>
                          {groupBy !== 'subcategory' && <Badge>{cats.find((c) => c.id === q.categoryId)?.name}</Badge>}
                          {q.imageDataUrl && <Badge tone="outline"><LuImage className="h-3 w-3" />Image</Badge>}
                          {hasDraftTags(q) && (
                            <Badge tone="marker" title={`Students see: ${q.published.subject} · ${levelName[q.published.difficulty]}`}>
                              Draft · students see {q.published.subject} / {levelName[q.published.difficulty]}
                            </Badge>
                          )}
                          <span className="text-ink-4">Added {formatDate(q.createdAt)}</span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <TagPickers categoryId={q.categoryId} subject={q.subject} difficulty={q.difficulty} label={q.text.slice(0, 40)} onChange={(t) => void saveTags([q.id], t)} />
                          <CategoryChange key={`${q.categoryId}|${q.subject}`} ids={[q.id]} categoryId={q.categoryId} subject={q.subject} label={q.text.slice(0, 40)} />
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Quizzes and access">
                          <Checkbox checked={!!q.premium} onChange={(on) => void savePremium([q.id], on)} label={<span className="inline-flex items-center gap-1 text-[13px] font-semibold"><LuCrown className="h-3.5 w-3.5 text-marker-ink" />Premium</span>} />
                          {POOLS.map((p) => <Checkbox key={p} checked={!!q.quizPools?.includes(p)} onChange={(on) => void savePool([q.id], p, on)} label={<span className="text-[13px]">{POOL_NAMES[p]}</span>} />)}
                        </div>
                      </div>
                      <Menu label="Question actions" trigger={(p) => <Button {...p} size="icon-sm" variant="ghost" aria-label="Question actions"><LuEllipsis className="h-4 w-4" /></Button>}
                        items={[
                          { label: 'Preview', icon: <LuEye className="h-4 w-4" />, onSelect: () => setPreview(q) },
                          { label: 'Edit', icon: <LuPencil className="h-4 w-4" />, onSelect: () => setEditing(q) },
                          { label: 'Duplicate', icon: <LuCopy className="h-4 w-4" />, onSelect: () => void attempt('Couldn’t duplicate the question', () => testService.duplicateQuestion(q.id), 'Question duplicated', 'The copy starts outside the quizzes. Change its text before using it.') },
                          'divider',
                          { label: 'Delete', icon: <LuTrash2 className="h-4 w-4" />, danger: true, onSelect: () => setDel(q) },
                        ]} />
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}

      {pages > 1 && <div className="mt-4 flex justify-end"><Pager at={at} pages={pages} total={ordered.length} size={pageSize} onPage={(n) => { setPageNo(n); window.scrollTo({ top: 0 }); }} onSize={(n) => { setPageSize(n); setPageNo(0); }} /></div>}

      {editing && <QuestionEditor initial={editing} onClose={() => setEditing(null)} />}
      <Modal open={!!preview} onClose={() => setPreview(null)} size="xl" title="Question details"
        footer={preview && <><Button variant="secondary" onClick={() => setPreview(null)}>Close</Button><Button icon={<LuPencil className="h-4 w-4" />} onClick={() => { setEditing(lookup.question(preview.id) ?? preview); setPreview(null); }}>Edit question</Button></>}>
        {preview && <QuestionDetails q={lookup.question(preview.id) ?? preview} />}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title="Delete this question?" confirmLabel="Delete question" loading={deleting}
        description="It will also be removed from any test that uses it. Questions that students have already answered in a test can’t be deleted. This can’t be undone."
        onConfirm={async () => { setDeleting(true); await attempt('Couldn’t delete the question', () => testService.deleteQuestion(del!.id), 'Question deleted'); setDeleting(false); setDel(null); }} />
    </>
  );
}

function CatPill({ on, count, onClick, children }: { on: boolean; count?: number; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn('inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors', on ? 'border-pen bg-pen text-white' : 'border-line bg-surface text-ink-2 hover:border-pen/60')}>
      {children}<span className={cn('tabular rounded-full px-1.5 text-[12px]', on ? 'bg-white/20' : 'bg-sunken text-ink-3')}>{count ?? '–'}</span>
    </button>
  );
}

function Pager({ at, pages, total, size, onPage, onSize, className }: { at: number; pages: number; total: number; size: number; onPage: (n: number) => void; onSize: (n: number) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2 text-[13px] text-ink-3', className)}>
      <span className="tabular">{total ? at * size + 1 : 0}–{Math.min(total, (at + 1) * size)} of {total}</span>
      <select aria-label="Questions per page" value={size} onChange={(e) => onSize(Number(e.target.value))} className={cn(pill, 'border-line-strong pr-2 text-ink-2')}>{[25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}</select>
      <Button size="icon-sm" variant="secondary" disabled={at === 0} onClick={() => onPage(at - 1)} aria-label="Previous page"><LuChevronLeft className="h-4 w-4" /></Button>
      <span className="tabular">Page {at + 1} of {pages}</span>
      <Button size="icon-sm" variant="secondary" disabled={at >= pages - 1} onClick={() => onPage(at + 1)} aria-label="Next page"><LuChevronRight className="h-4 w-4" /></Button>
    </div>
  );
}
