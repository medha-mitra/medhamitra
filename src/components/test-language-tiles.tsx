import type { TestFilters } from '@/types';
import { cn } from '@/lib/utils';
import { lookup } from '@/services';
import { NotAvailable } from './language-buttons';
import { ScrollRow } from './scroll-row';
import type { Test } from '@/types';

export type TestLanguageFilter = NonNullable<TestFilters['language']>;
export const TEST_LANGUAGES: { value: TestLanguageFilter; label: string }[] = [
  { value: 'all', label: 'All languages' }, { value: 'en', label: 'English' }, { value: 'te', label: 'Telugu' }, { value: 'bi', label: 'English + Telugu' },
];

/** How many of these tests can be taken in each language. */
export const languageCounts = (tests: Test[] | undefined): Partial<Record<TestLanguageFilter, number>> | undefined => tests && ({
  all: tests.length, en: tests.filter((t) => lookup.offeredIn(t, 'en')).length, te: tests.filter((t) => lookup.offeredIn(t, 'te')).length, bi: tests.filter((t) => lookup.offeredIn(t, 'bi')).length,
});

/** Language tiles for tests: every category can hold English, Telugu and English + Telugu tests. */
export function TestLanguageTiles({ value, onChange, counts, className }: {
  value: TestLanguageFilter; onChange: (v: TestLanguageFilter) => void; counts?: Partial<Record<TestLanguageFilter, number>>; className?: string;
}) {
  return (
    <ScrollRow label="Test language" className={className}>
      {TEST_LANGUAGES.map((l) => {
        const on = value === l.value;
        const off = l.value !== 'all' && counts?.[l.value] === 0;
        return (
          <button key={l.value} type="button" aria-pressed={on} disabled={off} onClick={() => onChange(l.value)}
            className={cn('shrink-0 rounded-xl border-2 px-4 py-2 text-[14px] font-bold transition-colors', off ? 'cursor-not-allowed border-dashed border-line-strong bg-sunken text-ink-4' : on ? 'border-pen bg-pen-50 text-pen' : 'border-line bg-surface text-ink-2 hover:border-ink/25')}>
            {l.label}{off ? <span className="ml-1.5"><NotAvailable /></span> : counts?.[l.value] !== undefined && <span className="ml-1.5 tabular font-semibold text-ink-4">{counts[l.value]}</span>}
          </button>
        );
      })}
    </ScrollRow>
  );
}
