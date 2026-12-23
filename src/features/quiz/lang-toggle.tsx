import type { Lang } from '@/types';
import { cn } from '@/lib/utils';

/** English / తెలుగు switch for a quiz card. Questions without a Telugu version stay in English. */
export function QuizLangToggle({ value, onChange, className }: { value: Lang; onChange: (l: Lang) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Quiz language" className={cn('inline-flex shrink-0 rounded-full border border-line bg-white p-0.5 text-[12.5px] font-semibold', className)}>
      {([['en', 'English'], ['te', 'తెలుగు']] as const).map(([v, label]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} lang={v}
          className={cn('rounded-full px-3 py-1 transition-colors', value === v ? 'bg-pen text-white' : 'text-ink-2 hover:bg-pen-50')}>
          {label}
        </button>
      ))}
    </div>
  );
}
