/** Subcategory + level pickers shared by the question bank and the upload review. */
import { LuChevronDown } from 'react-icons/lu';
import { GENERAL, type Level } from '@/types';
import { lookup } from '@/services';
import { cn } from '@/lib/utils';
import { LEVELS, levelName } from '@/lib/sections';

export const pill = 'h-8 rounded-md border bg-surface pl-2 pr-7 text-[12.5px] font-semibold appearance-none focus:outline-none focus:ring-2 focus:ring-pen/20 disabled:opacity-60';

/** Subcategory options for a category: General first, then its own subcategories. */
export const subcategoryOptions = (categoryId: string, current?: string) => {
  const names = [GENERAL, ...(lookup.category(categoryId)?.subcategories ?? []).map((s) => s.name)];
  return current && !names.includes(current) ? [...names, current] : names;
};

/** Inline subcategory + level pickers. Changes save as drafts; students see them after Publish. */
export function TagPickers({ categoryId, subject, difficulty, label, onChange, disabled }: {
  categoryId: string; subject: string; difficulty: Level; label: string; disabled?: boolean;
  onChange: (tags: { subject?: string; difficulty?: Level }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative">
        <span className="sr-only">Subcategory</span>
        <select disabled={disabled} value={subject} aria-label={`Subcategory for: ${label}`} onChange={(e) => onChange({ subject: e.target.value })}
          className={cn(pill, subject !== GENERAL ? 'border-pen/30 text-pen-700' : 'border-line-strong text-ink-3')}>
          {subcategoryOptions(categoryId, subject).map((n) => <option key={n} value={n}>{n === GENERAL ? 'General (subcategory)' : n}</option>)}
        </select>
        <LuChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
      </label>
      <label className="relative">
        <span className="sr-only">Level</span>
        <select disabled={disabled} value={difficulty} aria-label={`Level for: ${label}`} onChange={(e) => onChange({ difficulty: e.target.value as Level })}
          className={cn(pill, difficulty !== 'general' ? 'border-pen/30 text-pen-700' : 'border-line-strong text-ink-3')}>
          {LEVELS.map((l) => <option key={l} value={l}>{l === 'general' ? 'General (level)' : levelName[l]}</option>)}
        </select>
        <LuChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-4" />
      </label>
    </div>
  );
}

