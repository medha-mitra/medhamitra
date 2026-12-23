import { LuCrown, LuTimer } from 'react-icons/lu';
import { studyService } from '@/services';
import { useDataVersion, useSession } from '@/hooks';
import { cn, clock } from '@/lib/utils';
import { Avatar, Card } from '@/components/ui';
import type { LeaderboardRow } from '@/types';

function Row({ r }: { r: LeaderboardRow }) {
  return (
    <li className={cn('flex items-center gap-3 px-4 py-2.5 sm:px-5', r.you && 'bg-pen-50')}>
      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular',
        r.rank === 1 ? 'bg-marker text-[#15192b] shadow-[0_0_16px_-2px_var(--frame-gold)]' : r.rank <= 3 ? 'bg-marker-50 text-marker-ink' : 'bg-sunken text-ink-3')}>
        {r.rank === 1 ? <LuCrown className="h-4 w-4" aria-label="Rank 1" /> : r.rank}
      </span>
      <Avatar name={r.name} size={30} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-semibold text-ink">{r.name}{r.you && <span className="ml-2 rounded bg-pen px-1.5 py-0.5 text-[11px] font-bold text-white">You</span>}</span>
        {r.city && r.city !== '—' && <span className="block truncate text-[12.5px] text-ink-3">{r.city}</span>}
      </span>
      <span className="hidden items-center gap-1 text-[13px] tabular text-ink-3 sm:flex"><LuTimer className="h-3.5 w-3.5" />{clock(r.timeTakenSec)}</span>
      <span className="w-12 text-right font-display text-[18px] font-semibold tabular text-ink">{r.percentage}%</span>
    </li>
  );
}

/** Top ten for a test, with the signed-in student's own row added below if they're outside it. */
export function Leaderboard({ testId, limit = 10, className }: { testId: string; limit?: number; className?: string }) {
  useDataVersion();
  const { user } = useSession();
  const { rows, total, me } = studyService.leaderboard(testId, user?.id);
  const shown = rows.slice(0, limit);
  if (!total) return <p className={cn('rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-[14.5px] text-ink-3', className)}>No one has taken this test yet. Be the first on the board.</p>;
  return (
    <Card className={cn('overflow-hidden', className)}>
      {me && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line bg-paper/60 px-4 py-3 sm:px-5">
          <span className="text-[13px] text-ink-3">Your rank</span>
          <span className="font-display text-[26px] font-semibold leading-none tabular text-ink">{me.rank}</span>
          <span className="text-[13.5px] text-ink-3">of {total} students</span>
        </div>
      )}
      <ol className="divide-y divide-line/70">
        {shown.map((r) => <Row key={r.userId} r={r} />)}
        {me && !shown.some((r) => r.you) && <Row r={me} />}
      </ol>
    </Card>
  );
}
