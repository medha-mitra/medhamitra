import type { KeyboardEvent, ReactNode } from 'react';
import { Link } from '@/app/router';
import { LuCircleAlert, LuRefreshCw } from 'react-icons/lu';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Skeleton } from './primitives';

/* ---------- Segmented tabs ---------- */
export function Tabs<T extends string>({ value, onChange, items, className, size = 'md', variant = 'segmented', 'aria-label': ariaLabel }: {
  value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string; size?: 'sm' | 'md'; 'aria-label'?: string;
  /** segmented: compact filters. underline: page-level sections. */
  variant?: 'segmented' | 'underline';
}) {
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = items[(i + d + items.length) % items.length];
    onChange(next.value);
    (e.currentTarget.parentElement?.children[(i + d + items.length) % items.length] as HTMLElement | undefined)?.focus();
  };
  if (variant === 'underline') {
    return (
      <div role="tablist" aria-label={ariaLabel} className={cn('no-scrollbar flex max-w-full gap-6 overflow-x-auto border-b border-line', className)}>
        {items.map((it, i) => {
          const active = it.value === value;
          return (
            <button key={it.value} role="tab" aria-selected={active} tabIndex={active ? 0 : -1} onClick={() => onChange(it.value)} onKeyDown={(e) => onKey(e, i)}
              className={cn('relative -mb-px flex shrink-0 items-center gap-2 border-b-2 pb-3 pt-1 text-[14.5px] font-semibold transition-colors',
                active ? 'border-violet text-ink' : 'border-transparent text-ink-3 hover:border-line-strong hover:text-ink')}>
              {it.label}
              {it.count !== undefined && <span className={cn('rounded-md px-1.5 py-px text-[11.5px] font-bold tabular', active ? 'bg-pen-50 text-pen-700' : 'bg-sunken text-ink-3')}>{it.count}</span>}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn('no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl bg-sunken p-1', className)}>
      {items.map((it, i) => {
        const active = it.value === value;
        return (
          <button key={it.value} role="tab" aria-selected={active} tabIndex={active ? 0 : -1} onClick={() => onChange(it.value)} onKeyDown={(e) => onKey(e, i)}
            className={cn('flex shrink-0 items-center gap-1.5 rounded-lg font-semibold transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-[13px]' : 'h-8 px-3 text-sm',
              active ? 'bg-surface text-violet shadow-[0_1px_2px_rgb(22_19_46/0.12),0_0_0_1px_rgb(118_87_246/0.25)]' : 'text-ink-3 hover:text-ink')}>
            {it.label}
            {it.count !== undefined && <span className={cn('tabular text-[12px]', active ? 'text-ink-3' : 'text-ink-4')}>{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Empty / error / loading ---------- */
export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center', className)}>
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-pen">{icon}</div>}
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-wrong/25 bg-wrong-50 px-6 py-10 text-center">
      <LuCircleAlert className="h-6 w-6 text-wrong" />
      <p className="text-sm text-ink-2">{message}</p>
      {onRetry && <Button variant="secondary" size="sm" icon={<LuRefreshCw className="h-4 w-4" />} onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function CardGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border border-line bg-surface p-5">
          <Skeleton className="h-4 w-24" /><Skeleton className="mt-4 h-5 w-4/5" /><Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-1.5 h-4 w-2/3" /><Skeleton className="mt-6 h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="flex-1"><Skeleton className="h-4 w-1/3" /><Skeleton className="mt-2 h-3 w-1/2" /></div>
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
}

/* ---------- Stat ---------- */
export function Stat({ label, value, sub, icon, className }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-line/80 bg-surface p-4 shadow-card sm:p-5', className)}>
      <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-ink-3">
        <span>{label}</span>
        {icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-pen-50 text-pen">{icon}</span>}
      </div>
      <div className="mt-2 font-display text-[26px] font-semibold leading-none tracking-[-0.015em] text-ink tabular sm:text-[30px]">{value}</div>
      {sub && <div className="mt-2 text-[13px] text-ink-3">{sub}</div>}
    </div>
  );
}

/* ---------- Answer-sheet bubble (the brand's signature mark) ---------- */
export function Bubble({ letter, state = 'empty', size = 32, className }: {
  letter: string; state?: 'empty' | 'filled' | 'correct' | 'wrong' | 'missed' | 'review'; size?: number; className?: string;
}) {
  const styles = {
    empty: 'border-ink-4 text-ink-3 bg-surface',
    filled: 'border-pen bg-pen text-white',
    correct: 'border-ok bg-ok text-white',
    wrong: 'border-wrong bg-wrong text-white',
    missed: 'border-ok text-ok bg-ok-50 border-dashed',
    review: 'border-review bg-review-50 text-review',
  }[state];
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] font-semibold transition-colors duration-150', styles, className)}
      style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
      {letter}
    </span>
  );
}

/* ---------- Responsive table: table on md+, stacked cards below ---------- */
export interface Column<T> { key: string; header: ReactNode; cell: (row: T) => ReactNode; className?: string; hideOnMobile?: boolean; mobileLabel?: string }

export function DataTable<T>({ rows, columns, rowKey, onRowClick, mobileTitle, empty }: {
  rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void;
  mobileTitle: (r: T) => ReactNode; empty?: ReactNode;
}) {
  if (!rows.length) return <div className="p-5">{empty}</div>;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[12.5px] text-ink-3">
              {columns.map((c) => <th key={c.key} className={cn('relative px-5 py-2.5 font-medium', c.className)}>{c.header}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn('transition-colors', onRowClick && 'cursor-pointer hover:bg-paper')}>
                {columns.map((c) => <td key={c.key} className={cn('px-5 py-3 align-middle text-ink-2', c.className)}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} className={cn('px-4 py-3.5', onRowClick && 'cursor-pointer active:bg-paper')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
            <div className="mb-2">{mobileTitle(r)}</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
              {columns.filter((c) => !c.hideOnMobile).map((c) => (
                <div key={c.key} className="min-w-0">
                  <dt className="text-ink-4">{c.mobileLabel ?? c.header}</dt>
                  <dd className="truncate text-ink-2">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- Page header: one pattern for every inner page ---------- */
export function PageHeader({ title, description, crumbs, actions, tone = 'light', children }: {
  title: ReactNode; description?: ReactNode; crumbs?: { label: string; to?: string }[]; actions?: ReactNode;
  tone?: 'light' | 'dark'; children?: ReactNode;
}) {
  const dark = tone === 'dark';
  return (
    <section className={cn('relative overflow-hidden border-b', dark ? 'bg-hero border-transparent text-white' : 'art-page-header border-line')}>
      <div className="relative mx-auto w-full max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-4">
            <ol className={cn('flex flex-wrap items-center gap-1.5 text-[13px] font-semibold', dark ? 'text-white/55' : 'text-ink-3')}>
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  {i > 0 && <span aria-hidden className={dark ? 'text-white/30' : 'text-ink-4'}>/</span>}
                  {c.to ? <Link to={c.to} className={dark ? 'hover:text-white' : 'hover:text-ink'}>{c.label}</Link> : <span aria-current="page" className={dark ? 'text-white/85' : 'text-ink'}>{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <h1 className="font-display text-[30px] font-semibold leading-[1.08] tracking-[-0.015em] sm:text-[40px]">{title}</h1>
            {description && <p className={cn('mt-2.5 text-[16px] leading-relaxed', dark ? 'text-white/70' : 'text-ink-3')}>{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
