import { forwardRef, useId, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { LuChevronDown, LuCheck } from 'react-icons/lu';
import { cn, initials } from '@/lib/utils';

/* ---------- Badge: small square-ish tag, not a pill ---------- */
export const badgeVariants = cva('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-semibold leading-[18px] whitespace-nowrap', {
  variants: {
    tone: {
      neutral: 'bg-sunken text-ink-2',
      pen: 'bg-pen-50 text-pen-700',
      right: 'bg-ok-50 text-ok',
      wrong: 'bg-wrong-50 text-wrong',
      review: 'bg-review-50 text-review',
      marker: 'bg-marker-50 text-marker-ink',
      violet: 'bg-violet-50 text-violet',
      brand: 'bg-brand text-white',
      outline: 'border border-line-strong text-ink-2',
      dark: 'bg-night-3 text-white/85',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export function Badge({ tone, className, ...p }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...p} />;
}

/* ---------- Card ---------- */
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-line/80 bg-surface shadow-card', className)} {...p} />;
}

export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 px-5 pt-5', className)}>
      <div className="min-w-0">
        <h3 className="font-display text-[16.5px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-ink-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------- Form controls ---------- */
const control = 'w-full rounded-[10px] border border-line-strong bg-surface px-3 text-[15px] text-ink placeholder:text-ink-4 transition-colors hover:border-ink-4 focus:border-pen focus:outline-none focus:ring-3 focus:ring-pen/15 disabled:bg-sunken disabled:text-ink-3 aria-[invalid=true]:border-wrong aria-[invalid=true]:focus:ring-wrong/15';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { leading?: ReactNode }>(function Input({ className, leading, ...p }, ref) {
  if (!leading) return <input ref={ref} className={cn(control, 'h-10', className)} {...p} />;
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4">{leading}</span>
      <input ref={ref} className={cn(control, 'h-10 pl-9', className)} {...p} />
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} className={cn(control, 'min-h-[88px] py-2 leading-relaxed', className)} {...p} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...p }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, 'h-10 appearance-none pr-9', className)} {...p}>{children}</select>
      <LuChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
    </div>
  );
});

export function Label({ className, ...p }: HTMLAttributes<HTMLLabelElement> & { htmlFor?: string }) {
  return <label className={cn('mb-1.5 block text-[13px] font-medium text-ink-2', className)} {...p} />;
}

/** Label + control + hint/error, wired for accessibility. */
export function Field({ label, hint, error, children, className, optional }: {
  label: ReactNode; hint?: ReactNode; error?: string | null; className?: string; optional?: boolean;
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}{optional && <span className="ml-1 font-normal text-ink-4">optional</span>}</Label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? descId : undefined })}
      {error ? <p id={descId} className="mt-1.5 text-[13px] text-wrong">{error}</p>
        : hint ? <p id={descId} className="mt-1.5 text-[13px] text-ink-3">{hint}</p> : null}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, className, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; className?: string; disabled?: boolean }) {
  return (
    <label className={cn('flex cursor-pointer items-center gap-2.5 text-sm text-ink-2 select-none', disabled && 'opacity-50', className)}>
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border border-line-strong bg-surface transition-colors peer-checked:border-pen peer-checked:bg-pen peer-focus-visible:ring-2 peer-focus-visible:ring-pen/40">
          {checked && <LuCheck className="h-3 w-3 text-white" strokeWidth={3} />}
        </span>
      </span>
      {label}
    </label>
  );
}

export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
        {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 inline-flex h-6 w-10 shrink-0 rounded-full transition-colors', checked ? 'bg-pen' : 'bg-line-strong')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-[#fff] shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      </button>
    </div>
  );
}

/* ---------- Feedback ---------- */
export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('h-5 w-5 animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-md', className)} aria-hidden />;
}

export function Progress({ value, className, tone = 'pen', label }: { value: number; className?: string; tone?: 'pen' | 'right' | 'ink' | 'marker'; label?: string }) {
  const color = { pen: 'bg-pen', right: 'bg-ok', ink: 'bg-ink', marker: 'bg-marker' }[tone];
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-sunken', className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label}>
      <div className={cn('h-full rounded-full transition-[width] duration-500 ease-out', color)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

const avatarTones = ['bg-pen-100 text-pen-700', 'bg-marker-50 text-marker-ink', 'bg-ok-50 text-ok', 'bg-teal-50 text-teal', 'bg-sunken text-ink-2'];
export function Avatar({ name, size = 36, className }: { name: string; size?: number; className?: string }) {
  const tone = avatarTones[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % avatarTones.length];
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', tone, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {initials(name)}
    </span>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-t border-line', className)} />;
}

export function SectionTitle({ title, description, action, className, as: Tag = 'h2' }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string; as?: 'h1' | 'h2' | 'h3' }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="max-w-2xl">
        <Tag className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink sm:text-[32px]">{title}</Tag>
        {description && <p className="mt-1.5 text-[15px] leading-relaxed text-ink-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}
