import { useMemo, useState } from 'react';
import { LuPlus, LuSearch, LuEllipsis, LuPencil, LuCopy, LuTrash2, LuEye, LuImage, LuUpload, LuChevronDown, LuSend, LuCircleCheck, LuX } from 'react-icons/lu';
import { GENERAL, type Lang, type Level, type Question, type QuestionType, type QuizPool } from '@/types';
import { hasDraftTags, LEVELS, levelName } from '@/lib/sections';
import { hasTelugu } from '@/lib/lang';
import { useDataVersion, useDebounced, useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { cn, formatDate } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, ConfirmDialog, EmptyState, Input, Menu, Modal, RowsSkeleton, Select, Tabs, useToast } from '@/components/ui';
import { CategoryGlyph } from '@/components/brand';
import { AdminHeader } from '@/components/layout/admin-layout';
import { PdfButton } from './pdf-button';
import { OptionList, QuestionStem, questionTypeLabel } from '@/features/examination/question-view';
import { QuestionEditor, blankQuestion, quizAnswerAt, type QuestionDraft, type QuestionTarget } from './question-editor';

const POOL_NAMES: Record<QuizPool, string> = { today: 'Today’s quiz', quiz: 'Quiz', kids: 'Kids quiz' };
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
          onClick={async () => { setBusy(true); const k = await testService.publishDrafts(); setBusy(false); toast({ tone: 'success', title: `Published sorting for ${k} question${k > 1 ? 's' : ''}`, description: 'Category pages now show tests in their new sections.' }); }}>
          Publish changes
        </Button>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Discard unpublished sorting?" confirmLabel="Discard changes" tone="danger"
        description={`${n} question${n > 1 ? 's go' : ' goes'} back to the subcategory and level students currently see.`}
        onConfirm={() => { testService.discardDrafts(); setConfirm(false); toast({ tone: 'info', title: 'Unpublished sorting discarded' }); }} />
    </div>
  );
}

export function AdminQuestionBankPage() {
  const toast = useToast();
  const [f, setF] = useState({ query: '', categoryId: 'all', subject: 'all', difficulty: 'all' as Level | 'all', type: 'all' as QuestionType | 'all', status: 'all' as 'all' | 'draft' | 'published', pool: 'all' as 'all' | QuizPool | 'none' });
  const [groupBy, setGroupBy] = useState<GroupBy>('subcategory');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [previewLang, setPreviewLang] = useState<Lang>('en');
  const query = useDebounced(f.query);
  const { data, loading } = useQuery(() => testService.listQuestions({ ...f, query }), [query, f.categoryId, f.subject, f.difficulty, f.type, f.status, f.pool]);
  const saveTags = async (ids: string[], tags: { subject?: string; difficulty?: Level }) => {
    await testService.setQuestionTags(ids, tags);
    const what = tags.subject ? `Subcategory ${tags.subject}` : `Level ${levelName[tags.difficulty!]}`;
    toast({ tone: 'success', title: `${what} saved as a draft${ids.length > 1 ? ` for ${ids.length} questions` : ''}`, description: 'Press Publish changes when you’re ready for students to see it.' });
  };
  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selCats = new Set((data ?? []).filter((q) => selected.has(q.id)).map((q) => q.categoryId));
  const [editing, setEditing] = useState<QuestionDraft | null>(null);
  const [preview, setPreview] = useState<Question | null>(null);
  const [del, setDel] = useState<Question | null>(null);
  const cats = lookup.allCategories();
  const subjects = f.categoryId === 'all' ? [] : cats.find((c) => c.id === f.categoryId)?.subcategories ?? [];
  const drafts = (data ?? []).filter(hasDraftTags).length;

  // Auto-segregation: group by category then subcategory, or by level.
  const groups = useMemo(() => {
    const list = data ?? [];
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
  }, [data, groupBy, cats]);

  return (
    <>
      <AdminHeader title="Question bank" description={`${data?.length ?? '–'} questions match your filters. Every question starts in General. Set a subcategory and level, then publish to sort tests for students.`}
        actions={<><DataTransfer dataset="questions" />
          <PdfButton title={f.categoryId === 'all' ? 'Question bank' : `${cats.find((c) => c.id === f.categoryId)?.name ?? 'Category'} questions`} questions={() => data ?? []} />
          <ButtonLink to="/admin/upload" variant="secondary" icon={<LuUpload className="h-4 w-4" />}>Upload papers</ButtonLink>
          <Button icon={<LuPlus className="h-4 w-4" />} onClick={() => setEditing(blankQuestion(f.categoryId === 'all' ? lookup.mixedCategoryId() : f.categoryId))}>New question</Button></>} />
      <p className="-mt-2 mb-4 text-[13px] text-ink-3">New question lets you add one question to a category test, a Premium Preparation Mock, Today’s quiz, the Quiz or the Kids quiz, the same places Upload papers can.</p>

      <PublishBar />
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-[1.6fr_repeat(6,1fr)]">
        <div className="col-span-2 md:col-span-1"><Input value={f.query} onChange={(e) => setF({ ...f, query: e.target.value })} placeholder="Search question text or subcategory" leading={<LuSearch className="h-4 w-4" />} aria-label="Search questions" /></div>
        <Select aria-label="Category" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value, subject: 'all' })}><option value="all">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label="Subcategory filter" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>
          <option value="all">Any subcategory</option><option value={GENERAL}>General</option>
          {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </Select>
        <Select aria-label="Level filter" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value as typeof f.difficulty })}>
          <option value="all">Any level</option>{LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
        </Select>
        <Select aria-label="Publish status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}>
          <option value="all">Draft or published</option><option value="draft">Unpublished changes</option><option value="published">Published</option>
        </Select>
        <Select aria-label="Quiz" value={f.pool} onChange={(e) => setF({ ...f, pool: e.target.value as typeof f.pool })}>
          <option value="all">In a quiz or not</option><option value="today">Today’s quiz</option><option value="quiz">Quiz</option><option value="kids">Kids quiz</option><option value="none">Not in a quiz</option>
        </Select>
        <Select aria-label="Question type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as QuestionType | 'all' })}><option value="all">All types</option>{(Object.keys(questionTypeLabel) as QuestionType[]).map((t) => <option key={t} value={t}>{questionTypeLabel[t]}</option>)}</Select>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-semibold text-ink-3">Group by</span>
        <Tabs size="sm" value={groupBy} onChange={setGroupBy} items={[{ value: 'subcategory', label: 'Category and subcategory' }, { value: 'level', label: 'Level' }, { value: 'none', label: 'No grouping' }]} />
        <div className="ml-auto flex flex-wrap gap-3 text-[13px] font-semibold">
          {drafts > 0 && f.status !== 'draft' && <button onClick={() => setF({ ...f, status: 'draft' })} className="text-pen hover:underline">{drafts} with unpublished changes</button>}
          {f.status !== 'all' && <button onClick={() => setF({ ...f, status: 'all' })} className="text-ink-3 hover:underline">Show all</button>}
        </div>
      </div>
      {selected.size > 0 && (
        <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-pen/30 bg-pen-50 px-4 py-2.5 shadow-card">
          <span className="text-[14px] font-semibold text-ink">{selected.size} selected</span>
          {selCats.size === 1 ? (
            <TagPickers categoryId={[...selCats][0]} subject={GENERAL} difficulty="general" label="selected questions"
              onChange={(t) => saveTags([...selected], t)} />
          ) : <span className="text-[13px] text-ink-3">Select questions from one category to set a subcategory together.</span>}
          {selCats.size > 1 && (
            <label className="relative">
              <span className="sr-only">Level for selected questions</span>
              <select aria-label="Level for selected questions" value="" onChange={(e) => e.target.value && saveTags([...selected], { difficulty: e.target.value as Level })} className={cn(pill, 'border-line-strong text-ink-2')}>
                <option value="">Set level…</option>{LEVELS.map((l) => <option key={l} value={l}>{levelName[l]}</option>)}
              </select>
              <LuChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
            </label>
          )}
          <button onClick={() => setSelected(new Set())} className="ml-auto inline-flex items-center gap-1 text-[13px] font-semibold text-ink-3 hover:text-ink"><LuX className="h-4 w-4" />Clear selection</button>
        </div>
      )}

      {loading || !data ? <Card><RowsSkeleton rows={8} /></Card> : data.length === 0 ? (
        <EmptyState title="No questions match" description="Change the filters or write a new question." action={<Button onClick={() => setEditing(blankQuestion(cats[0]?.id ?? ''))}>New question</Button>} />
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
                    <Badge tone="neutral" className="ml-auto">{g.items.length}</Badge>
                  </div>
                )}
                <ul className="divide-y divide-line">
                  {g.items.map((q) => (
                    <li key={q.id} className={cn('flex items-start gap-3 px-4 py-3.5 sm:px-5', selected.has(q.id) && 'bg-pen-50/50')}>
                      <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-pen)]" checked={selected.has(q.id)} onChange={() => toggleSel(q.id)} aria-label={`Select question: ${q.text.slice(0, 40)}`} />
                      <div className="min-w-0 flex-1">
                        <button className="block text-left" onClick={() => setPreview(q)}>
                          <p className="line-clamp-2 text-[14.5px] leading-snug text-ink hover:text-pen">{q.text}</p>
                        </button>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                          <TagPickers categoryId={q.categoryId} subject={q.subject} difficulty={q.difficulty} label={q.text.slice(0, 40)} onChange={(t) => saveTags([q.id], t)} />
                          {hasDraftTags(q) && (
                            <Badge tone="marker" title={`Students see: ${q.published.subject} · ${levelName[q.published.difficulty]}`}>
                              Draft · students see {q.published.subject} / {levelName[q.published.difficulty]}
                            </Badge>
                          )}
                          <Badge tone="pen">{questionTypeLabel[q.type]}</Badge>
                          {q.quizPools?.map((p) => <Badge key={p} tone="marker">{POOL_NAMES[p]}</Badge>)}
                          {hasTelugu(q) ? <Badge tone="right" lang="te">తెలుగు</Badge> : <Badge tone="outline">No Telugu</Badge>}
                          {groupBy !== 'subcategory' && <Badge>{cats.find((c) => c.id === q.categoryId)?.name}</Badge>}
                          {q.imageDataUrl && <Badge tone="outline"><LuImage className="h-3 w-3" />Image</Badge>}
                          <span className="text-ink-4">Added {formatDate(q.createdAt)}</span>
                        </div>
                      </div>
                      <Menu label="Question actions" trigger={(p) => <Button {...p} size="icon-sm" variant="ghost" aria-label="Question actions"><LuEllipsis className="h-4 w-4" /></Button>}
                        items={[
                          { label: 'Preview', icon: <LuEye className="h-4 w-4" />, onSelect: () => setPreview(q) },
                          { label: 'Edit', icon: <LuPencil className="h-4 w-4" />, onSelect: () => setEditing(q) },
                          { label: 'Duplicate', icon: <LuCopy className="h-4 w-4" />, onSelect: async () => { await testService.duplicateQuestion(q.id); toast({ tone: 'success', title: 'Question duplicated' }); } },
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

      {editing && <QuestionEditor initial={editing} onClose={() => setEditing(null)}
        initialTarget={(f.pool === 'today' || f.pool === 'quiz' || f.pool === 'kids' ? f.pool : 'category') as QuestionTarget} />}
      <Modal open={!!preview} onClose={() => setPreview(null)} size="lg" title="Question preview"
        footer={preview && <><Button variant="secondary" onClick={() => setPreview(null)}>Close</Button><Button icon={<LuPencil className="h-4 w-4" />} onClick={() => { setEditing(preview); setPreview(null); }}>Edit question</Button></>}>
        {preview && <>
          <Tabs size="sm" className="mb-4 w-fit" value={previewLang} onChange={setPreviewLang} aria-label="Preview language"
            items={[{ value: 'en', label: 'English' }, { value: 'te', label: hasTelugu(preview) ? 'తెలుగు' : 'తెలుగు (not added)' }]} />
          <QuestionStem question={preview} compact lang={previewLang} />
          {quizAnswerAt(preview) >= 0 ? (
            <p className="mt-5 rounded-xl border-2 border-ok bg-ok-50 px-4 py-5 text-center">
              <span className="block text-[12.5px] font-bold text-ok">Answer</span>
              <span className="mt-1 block font-display text-[28px] font-bold text-ink" lang={previewLang}>
                {(previewLang === 'te' && preview.te?.options[quizAnswerAt(preview)]?.trim()) || preview.options[quizAnswerAt(preview)]?.text}
              </span>
            </p>
          ) : <div className="mt-5"><OptionList question={preview} selected={[]} mode="preview" lang={previewLang} /></div>}
          {preview.explanation && <p className="mt-4 rounded-lg bg-marker-50 p-3.5 text-sm leading-relaxed text-ink-2"><span className="font-semibold">Explanation (hidden from students for now). </span>{preview.explanation}</p>}
        </>}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title="Delete this question?" confirmLabel="Delete question"
        description="It will also be removed from any test that uses it. Past results keep their scores. This can’t be undone."
        onConfirm={async () => { const q = del!; setDel(null); await testService.deleteQuestion(q.id); toast({ tone: 'success', title: 'Question deleted' }); }} />
    </>
  );
}
