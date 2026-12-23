/** Problems students reported with questions. Fix the question, then mark the report resolved. */
import { useState } from 'react';
import { LuCheck, LuFlag } from 'react-icons/lu';
import { useQuery } from '@/hooks';
import { reportReasons, studyService } from '@/services';
import { formatDate } from '@/lib/utils';
import { Badge, Button, ButtonLink, Card, EmptyState, RowsSkeleton, Tabs, useToast } from '@/components/ui';
import { AdminHeader } from '@/components/layout/admin-layout';

export function AdminReportsPage() {
  const toast = useToast();
  const { data, loading } = useQuery(() => studyService.listReports(), []);
  const [tab, setTab] = useState<'open' | 'resolved'>('open');
  const rows = (data ?? []).filter((r) => r.status === tab);
  return (
    <>
      <AdminHeader title="Question reports" description="Problems students reported while taking a test or reviewing answers."
        actions={<ButtonLink to="/admin/questions" variant="secondary">Open question bank</ButtonLink>} />
      <Tabs value={tab} onChange={setTab} aria-label="Report status" items={[
        { value: 'open', label: 'Open', count: data?.filter((r) => r.status === 'open').length },
        { value: 'resolved', label: 'Resolved', count: data?.filter((r) => r.status === 'resolved').length },
      ]} />
      <div className="mt-5 space-y-3">
        {loading || !data ? <RowsSkeleton rows={3} /> : rows.length === 0 ? (
          <EmptyState icon={<LuFlag className="h-6 w-6" />} title={tab === 'open' ? 'No open reports' : 'No resolved reports yet'}
            description={tab === 'open' ? 'When a student selects Report on a question, it appears here.' : 'Reports you resolve move here.'} />
        ) : rows.map((r) => (
          <Card key={r.id} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
              <Badge tone={r.status === 'open' ? 'marker' : 'right'}>{reportReasons[r.reason]}</Badge>
              <span>{r.reporter}, {formatDate(r.createdAt)}</span>
            </div>
            <p className="mt-3 text-[15px] font-semibold leading-snug text-ink">{r.question?.text ?? 'This question has been deleted.'}</p>
            {r.note && <p className="mt-2 rounded-lg bg-sunken px-3 py-2 text-[14px] text-ink-2">“{r.note}”</p>}
            {r.status === 'open' && (
              <div className="mt-4">
                <Button size="sm" icon={<LuCheck className="h-4 w-4" />} onClick={async () => { await studyService.resolveReport(r.id); toast({ tone: 'success', title: 'Report resolved' }); }}>Mark resolved</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
