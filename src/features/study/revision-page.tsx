/**
 * Revision: practise the questions you got wrong and the ones you bookmarked.
 * Pick an answer, check it, and move on. Nothing here is timed or scored.
 */
import { useState } from 'react';
import { LuBookmark, LuCircleCheck, LuCircleX, LuRotateCcw, LuTarget } from 'react-icons/lu';
import type { Question } from '@/types';
import { useQuery, useSession } from '@/hooks';
import { lookup, studyService } from '@/services';
import { Badge, Button, ButtonLink, Card, EmptyState, PageHeader, RowsSkeleton, Tabs } from '@/components/ui';
import { PageContainer } from '@/components/layout/site-layout';
import { OptionList, QuestionStem } from '@/features/examination/question-view';
import { BookmarkButton, ReportButton } from './study-actions';
import { useT } from '@/lib/i18n';

function PracticeCard({ q, n }: { q: Question; n: number }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const right = checked && selected.length === q.correct.length && selected.every((id) => q.correct.includes(id));
  const toggle = (id: string) => setSelected((cur) => (q.type === 'multiple' ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id]));
  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
        <span className="font-semibold text-ink">Question {n}</span>
        <Badge tone="outline">{lookup.category(q.categoryId)?.name ?? 'General'}</Badge>
        {checked && (right
          ? <Badge tone="right"><LuCircleCheck className="h-3.5 w-3.5" />Correct</Badge>
          : <Badge tone="wrong"><LuCircleX className="h-3.5 w-3.5" />Not yet</Badge>)}
        <span className="ml-auto flex items-center gap-1"><BookmarkButton questionId={q.id} /><ReportButton questionId={q.id} /></span>
      </div>
      <QuestionStem question={q} compact />
      <div className="mt-5"><OptionList question={q} selected={selected} onToggle={toggle} mode={checked ? 'review' : 'answer'} /></div>
      <div className="mt-5 flex gap-2">
        {checked
          ? <Button variant="secondary" size="sm" icon={<LuRotateCcw className="h-4 w-4" />} onClick={() => { setChecked(false); setSelected([]); }}>Try again</Button>
          : <Button size="sm" disabled={!selected.length} onClick={() => setChecked(true)}>Check answer</Button>}
      </div>
    </Card>
  );
}

export function RevisionPage() {
  const { user } = useSession();
  const t = useT();
  const [tab, setTab] = useState<'wrong' | 'saved'>('wrong');
  const wrong = useQuery(() => studyService.wrongAnswers(user!.id), [user?.id]);
  const saved = useQuery(() => studyService.bookmarked(user!.id), [user?.id]);
  const list = tab === 'wrong' ? wrong : saved;
  return (
    <>
      <PageHeader title={t('Revision')} description="Practise the questions you got wrong and the ones you saved. Untimed, and it doesn’t affect your scores." />
      <PageContainer className="py-8 sm:py-10">
        <Tabs value={tab} onChange={setTab} aria-label="Revision list" items={[
          { value: 'wrong', label: t('Wrong answers'), count: wrong.data?.length },
          { value: 'saved', label: t('Bookmarked'), count: saved.data?.length },
        ]} />
        <div className="mt-6 space-y-4">
          {list.loading || !list.data ? <RowsSkeleton rows={3} /> : list.data.length === 0 ? (
            tab === 'wrong'
              ? <EmptyState icon={<LuTarget className="h-6 w-6" />} title="No wrong answers to revise" description="Questions you get wrong in a test appear here until you answer them correctly in a later attempt." action={<ButtonLink to="/explore">Find a test</ButtonLink>} />
              : <EmptyState icon={<LuBookmark className="h-6 w-6" />} title="No bookmarks yet" description="Open any result and select Bookmark on a question to save it here." action={<ButtonLink to="/results">Open my results</ButtonLink>} />
          ) : list.data.map((q, i) => <PracticeCard key={`${tab}-${q.id}`} q={q} n={i + 1} />)}
        </div>
      </PageContainer>
    </>
  );
}
