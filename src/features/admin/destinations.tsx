/**
 * "Where do the questions go?": the five places a question can go, picked in any combination.
 * Shared by Upload papers and New question, so both always offer the same choices.
 */
import { LuCalendarDays, LuCheck, LuCircleDot, LuCrown, LuLayers, LuSmile } from 'react-icons/lu';
import type { QuizPool } from '@/types';
import { lookup } from '@/services';
import { cn, inr } from '@/lib/utils';
import { POOL_NAMES } from './question-details';

export type Destination = 'category' | 'premium' | QuizPool;

/** "A", "A and B", "A, B and C". */
export const joinNames = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '');

export const destinationName = (d: Destination) => (d === 'category' ? 'Category tests' : d === 'premium' ? 'Premium Preparation Mock' : POOL_NAMES[d]);

const ORDER: Destination[] = ['category', 'premium', 'today', 'quiz', 'kids'];
/** In the order of the boxes, whatever order they were ticked in. */
export const inOrder = (list: Destination[]) => ORDER.filter((d) => list.includes(d));

export function DestinationTiles({ value, onToggle, label, locked }: {
  value: Destination[]; onToggle: (d: Destination) => void; label: string;
  /** A box that can't be turned off right now. */
  locked?: (d: Destination) => boolean;
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {([
        ['category', 'Category tests', 'Practice tests in a category', 'Tests', <LuLayers key="i" className="h-5 w-5" />],
        ['premium', `Premium Preparation Mock (${inr(lookup.settings().premiumMockPrice)})`, 'One large paid paper', 'Tests', <LuCrown key="i" className="h-5 w-5" />],
        ['today', 'Today’s quiz', 'New ones show first today', 'Quiz', <LuCalendarDays key="i" className="h-5 w-5" />],
        ['quiz', 'Quiz', 'Question, then the answer', 'Quiz', <LuCircleDot key="i" className="h-5 w-5" />],
        ['kids', 'Kids quiz', 'Easy questions for children', 'Quiz', <LuSmile key="i" className="h-5 w-5" />],
      ] as const).map(([val, name, text, group, icon]) => {
        const on = value.includes(val);
        return (
          <button key={val} type="button" role="checkbox" aria-checked={on} disabled={on && locked?.(val)} onClick={() => onToggle(val)}
            className={cn('dest-tile group relative flex flex-row items-center gap-3 rounded-2xl border-2 p-3.5 text-left sm:flex-col sm:items-start sm:p-4 transition-[border-color,box-shadow,background-color,transform] duration-200 enabled:hover:-translate-y-0.5',
              on ? (val === 'premium' ? 'border-marker bg-marker-50/60 shadow-[0_10px_24px_-14px_rgb(176_120_20/0.55)]' : 'border-pen bg-pen-50/60 shadow-[0_10px_24px_-14px_rgb(81_53_217/0.6)]') : 'border-line bg-surface hover:border-pen/35 hover:shadow-[0_8px_20px_-16px_rgb(23_22_56/0.35)]')}>
            <span className="flex shrink-0 items-center justify-between sm:w-full">
              <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', val === 'premium' ? 'bg-marker-50 text-marker-ink' : on ? 'bg-brand text-white' : 'bg-pen-50 text-pen')}>{icon}</span>
              {/* A square box, ticked or empty: more than one can be on. */}
              <span className="absolute right-3 top-3 flex items-center gap-2 sm:static">
                {!on && <span aria-hidden className="hidden text-[11.5px] font-semibold text-ink-4 sm:inline">{group}</span>}
                <span aria-hidden className={cn('flex h-6 w-6 items-center justify-center rounded-md border-2', on ? (val === 'premium' ? 'border-marker bg-marker text-white' : 'border-pen bg-pen text-white') : 'border-line-strong bg-surface')}>{on && <LuCheck className="h-3.5 w-3.5" strokeWidth={3} />}</span>
              </span>
            </span>
            <span className="min-w-0 pr-7 sm:pr-0"><span className="block text-[15px] font-bold leading-snug text-ink">{name}</span><span className="mt-0.5 block text-[12.5px] text-ink-3">{text}</span></span>
          </button>
        );
      })}
    </div>
  );
}
