import { useEffect } from 'react';
import type { Lang } from '@/types';
import { LANGS, langName, langNameEn } from '@/lib/lang';
import { cn } from '@/lib/utils';

/** The language to show: the wanted one if it has questions, else the first that has. */
export const pickLanguage = (want: Lang, counts: Record<Lang, number>): Lang => (counts[want] ? want : LANGS.find((l) => counts[l]) ?? want);

/**
 * English / తెలుగు buttons. A language without questions is greyed out, tagged "Not Available" and can't be
 * chosen; it turns on by itself once questions exist, because `counts` always comes from the questions.
 */
export function LanguageButtons({ value, onChange, counts, showCounts = false, className, label = 'Question language' }: {
  value: Lang; onChange: (l: Lang) => void; counts: Record<Lang, number>; showCounts?: boolean; className?: string; label?: string;
}) {
  // Never stay on a language that has (or now has) no questions.
  const ok = pickLanguage(value, counts);
  useEffect(() => { if (ok !== value) onChange(ok); }, [ok, value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex max-w-full shrink-0 flex-wrap rounded-2xl border border-line bg-surface p-0.5 text-[12.5px] font-semibold', className)}>
      {LANGS.map((l) => {
        const off = !counts[l];
        return (
          <button key={l} type="button" role="radio" aria-checked={ok === l && !off} disabled={off} onClick={() => onChange(l)}
            title={off ? `No ${langNameEn[l]} questions yet` : undefined} aria-label={off ? `${langNameEn[l]}, not available` : langNameEn[l]}
            className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition-colors',
              off ? 'cursor-not-allowed bg-sunken text-ink-4' : ok === l ? 'bg-pen text-white' : 'text-ink-2 hover:bg-pen-50')}>
            <span lang={l}>{langName[l]}</span>
            {off ? <NotAvailable /> : showCounts && <span className="tabular opacity-75">{counts[l]}</span>}
          </button>
        );
      })}
    </div>
  );
}

export const NotAvailable = () => <span className="whitespace-nowrap rounded-full border border-dashed border-ink-4/60 px-1.5 py-px text-[10.5px] font-bold text-ink-3">Not Available</span>;
