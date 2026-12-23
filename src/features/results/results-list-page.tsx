import { LuChartColumn, LuClipboardCheck, LuTrendingUp, LuTarget, LuClock } from 'react-icons/lu';
import { navigate } from '@/app/router';
import { useQuery, useSession } from '@/hooks';
import type { Result } from '@/types';
import { langNameEn } from '@/lib/lang';
import { resultService } from '@/services';
import { cn, formatDate, minutesLabel } from '@/lib/utils';
import { ButtonLink, Card, DataTable, EmptyState, PageHeader, RowsSkeleton, Stat } from '@/components/ui';
import { PageContainer } from '@/components/layout/site-layout';

type Row = { result: Result };

export function ResultsListPage() {
  const { user } = useSession();
  const { data, loading } = useQuery(() => resultService.listUserResults(user!.id), [user!.id]);
  const rows = data ?? [];
  const avg = rows.length ? Math.round(rows.reduce((n, r) => n + r.result.percentage, 0) / rows.length) : 0;
  const acc = rows.length ? Math.round(rows.reduce((n, r) => n + r.result.accuracy, 0) / rows.length) : 0;
  const time = rows.reduce((n, r) => n + r.result.attempt.timeTakenSec, 0);

  return (
    <>
    <PageHeader crumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Results' }]} title="Results" description="Every test you’ve submitted, newest first. Select a row to see the full result." />
    <PageContainer className="py-8 sm:py-10">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <Stat label="Tests taken" value={data ? rows.length : '–'} icon={<LuClipboardCheck className="h-4 w-4" />} />
        <Stat label="Average score" value={data ? `${avg}%` : '–'} icon={<LuTrendingUp className="h-4 w-4" />} />
        <Stat label="Average accuracy" value={data ? `${acc}%` : '–'} icon={<LuTarget className="h-4 w-4" />} />
        <Stat label="Time practised" value={data ? `${Math.round(time / 60)} min` : '–'} icon={<LuClock className="h-4 w-4" />} />
      </div>
      <Card className="mt-6 overflow-hidden">
        {loading ? <RowsSkeleton /> : (
          <DataTable<Row>
            rows={rows}
            rowKey={(r) => r.result.attempt.id}
            onRowClick={(r) => navigate(`/results/${r.result.attempt.id}`)}
            empty={<EmptyState icon={<LuChartColumn className="h-5 w-5" />} title="No results yet" description="Submit a test and your score appears here." action={<ButtonLink to="/explore">Explore tests</ButtonLink>} />}
            mobileTitle={(r) => <p className="font-medium text-ink">{r.result.test.title}</p>}
            columns={[
              { key: 'test', header: 'Test', hideOnMobile: true, cell: (r) => <span className="font-medium text-ink">{r.result.test.title}</span> },
              { key: 'date', header: 'Date', cell: (r) => formatDate(r.result.attempt.submittedAt) },
              { key: 'score', header: 'Score', cell: (r) => <span className="tabular"><span className="font-semibold text-ink">{r.result.score}</span>/{r.result.maxScore}</span> },
              { key: 'pct', header: 'Percentage', cell: (r) => <span className={cn('font-medium tabular', r.result.percentage >= 70 ? 'text-ok' : r.result.percentage < 45 ? 'text-wrong' : 'text-ink')}>{r.result.percentage}%</span> },
              { key: 'time', header: 'Time', hideOnMobile: true, cell: (r) => minutesLabel(r.result.attempt.timeTakenSec) },
              { key: 'lang', header: 'Language', cell: (r) => langNameEn[r.result.attempt.language ?? 'en'] },
            ]} />
        )}
      </Card>
    </PageContainer>
    </>
  );
}
