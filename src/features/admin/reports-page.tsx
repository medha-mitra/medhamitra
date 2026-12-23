/** Problems students reported with questions: read the full question, correct it, then mark the report resolved. */
import { useEffect, useState } from 'react';
import { LuCheck, LuFlag, LuHistory, LuPencil } from 'react-icons/lu';
import type { Question } from '@/types';
import { useQuery } from '@/hooks';
import { lookup, reportReasons, studyService } from '@/services';
import { live } from '@/services/live/sync';
import { formatDateTime } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, EmptyState, RowsSkeleton, Tabs, useToast } from '@/components/ui';
import { AdminHeader } from '@/components/layout/admin-layout';
import { QuestionDetails } from './question-details';
import { QuestionEditor } from './question-editor';

const CHANGE: Record<string, string> = { content: 'question, options, answer or explanation', category: 'category', subcategory: 'subcategory', level: 'level', quizzes: 'quizzes', premium: 'Premium' };

export function AdminReportsPage() {
  useEffect(() => { void live.refetchIfOld(); }, []);
  const toast = useToast();
  const { data, loading } = useQuery(() => studyService.listReports(), []);
  const [tab, setTab] = useState<'open' | 'resolved'>('open');
  const [editing, setEditing] = useState<{ q: Question; reason: string; note: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const rows = (data ?? []).filter((r) => r.status === tab);
  const ids = [...new Set((data ?? []).map((r) => r.questionId))].sort();
  const history = useQuery(() => live.questionHistory(ids), [ids]);
  const resolve = async (id: string) => {
    if (busy) return;
    setBusy(id);
    try { await studyService.resolveReport(id); toast({ tone: 'success', title: 'Report resolved' }); }
    catch (e) { toast({ tone: 'error', title: 'Couldn’t resolve the report', description: (e as Error).message }); }
    finally { setBusy(null); }
  };
  return (
    <>
      <AdminHeader title="Question reports" description="Problems students reported while taking a test or reviewing answers. Edits apply the next time a test starts; tests already under way don’t change."
        actions={<ButtonLink to="/admin/questions" variant="secondary">Open question bank</ButtonLink>} />
      <Tabs value={tab} onChange={setTab} aria-label="Report status" items={[
        { value: 'open', label: 'Open', count: data?.filter((r) => r.status === 'open').length },
        { value: 'resolved', label: 'Resolved', count: data?.filter((r) => r.status === 'resolved').length },
      ]} />
      <div className="mt-5 space-y-4">
        {loading || !data ? <RowsSkeleton rows={3} /> : rows.length === 0 ? (
          <EmptyState icon={<LuFlag className="h-6 w-6" />} title={tab === 'open' ? 'No open reports' : 'No resolved reports yet'}
            description={tab === 'open' ? 'When a student selects Report on a question, it appears here.' : 'Reports you resolve move here.'} />
        ) : rows.map((r) => {
          const edits = (history.data ?? []).filter((h) => h.questionId === r.questionId);
          const fixedAfter = edits.some((h) => h.at > r.createdAt);
          return (
            <Card key={r.id} className="p-4 sm:p-5" data-testid="report">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                <Badge tone={r.status === 'open' ? 'marker' : 'right'}>{r.status === 'open' ? 'Open' : 'Resolved'}</Badge>
                <Badge tone="wrong">{reportReasons[r.reason]}</Badge>
                {fixedAfter && <Badge tone="pen">Edited since this report</Badge>}
                <span>{r.reporter}, {formatDateTime(r.createdAt)}{r.testId && lookup.test(r.testId) ? `, in ${lookup.test(r.testId)!.title}` : ''}</span>
              </div>
              {r.note && <p className="mt-3 rounded-lg bg-sunken px-3 py-2 text-[14px] text-ink-2">“{r.note}”</p>}
              <div className="mt-4">{r.question ? <QuestionDetails q={r.question} /> : <p className="font-semibold text-ink">This question has been deleted.</p>}</div>
              {edits.length > 0 && (
                <details className="mt-3 text-[13px] text-ink-3">
                  <summary className="cursor-pointer font-semibold text-ink-2"><LuHistory className="mr-1 inline h-3.5 w-3.5" />Edit history ({edits.length})</summary>
                  <ul className="mt-2 space-y-1 border-l-2 border-line pl-3">{edits.map((h) => <li key={h.at}>{formatDateTime(h.at)}: {h.changed.map((c) => CHANGE[c] ?? c).join(', ')} changed{h.by && lookup.user(h.by) ? ` by ${lookup.user(h.by)!.name}` : ''}</li>)}</ul>
                </details>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {r.question && <Button size="sm" variant={r.status === 'open' ? 'primary' : 'secondary'} icon={<LuPencil className="h-4 w-4" />} onClick={() => setEditing({ q: r.question!, reason: reportReasons[r.reason], note: r.note })}>Edit question</Button>}
                {r.status === 'open' && <Button size="sm" variant="secondary" loading={busy === r.id} icon={<LuCheck className="h-4 w-4" />} onClick={() => void resolve(r.id)}>Mark resolved</Button>}
              </div>
            </Card>
          );
        })}
      </div>
      {editing && <QuestionEditor initial={editing.q} title="Edit reported question" onClose={() => setEditing(null)}
        note={<p className="rounded-lg bg-marker-50 px-3 py-2.5 text-[13.5px] text-ink-2"><b>Reported: </b>{editing.reason}.{editing.note && ` “${editing.note}”`} The report stays open until you mark it resolved.</p>} />}
    </>
  );
}
