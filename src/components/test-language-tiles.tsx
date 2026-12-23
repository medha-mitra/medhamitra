import type { TestFilters } from '@/types';
import { cn } from '@/lib/utils';

export type TestLanguageFilter = NonNullable<TestFilters['language']>;
export const TEST_LANGUAGES: { value: TestLanguageFilter; label: string }[] = [
  { value: 'all', label: 'All languages' }, { value: 'en', label: 'English only' }, { value: 'te', label: 'Telugu only' }, { value: 'bi', label: 'English + Telugu' },
];

/** Language tiles for tests: every category can hold English, Telugu and English + Telugu tests. */
export function TestLanguageTiles({ value, onChange, counts, className }: {
  value: TestLanguageFilter; onChange: (v: TestLanguageFilter) => void; counts?: Partial<Record<TestLanguageFilter, number>>; className?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Test language" className={cn('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0', className)}>
      {TEST_LANGUAGES.map((l) => {
        const on = value === l.value;
        return (
          <button key={l.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(l.value)}
            className={cn('shrink-0 rounded-xl border-2 px-4 py-2 text-[14px] font-bold transition-colors', on ? 'border-pen bg-pen-50 text-pen' : 'border-line bg-surface text-ink-2 hover:border-ink/25')}>
            {l.label}{counts?.[l.value] !== undefined && <span className="ml-1.5 tabular font-semibold text-ink-4">{counts[l.value]}</span>}
          </button>
        );
      })}
    </div>
  );
}
