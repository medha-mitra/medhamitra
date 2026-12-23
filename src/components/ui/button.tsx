import { forwardRef, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Link } from '@/app/router';
import { cn } from '@/lib/utils';
import { Spinner } from './primitives';

/**
 * Buttons press like a key: a slight lift on hover, a quick squeeze on press, and
 * a ripple from where you clicked. Filled buttons carry a soft top highlight and a
 * coloured shadow so they read as physical without gradients.
 */
export const buttonVariants = cva(
  'relative isolate inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap font-medium select-none transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.97] active:duration-75 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pen/25 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-[linear-gradient(135deg,#4935e8_0%,#4935e8_35%,#7657f6_100%)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-2px_0_rgb(0_0_0/0.12),0_1px_2px_rgb(14_20_53/0.18),0_6px_18px_-6px_var(--btn-glow)] hover:-translate-y-px hover:brightness-110 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-2px_0_rgb(0_0_0/0.12),0_2px_4px_rgb(14_20_53/0.16),0_14px_30px_-8px_var(--btn-glow)]',
        brand: 'bg-[linear-gradient(135deg,#4935e8_0%,#4935e8_35%,#7657f6_100%)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-2px_0_rgb(0_0_0/0.12),0_1px_2px_rgb(14_20_53/0.18),0_6px_18px_-6px_var(--btn-glow)] hover:-translate-y-px hover:brightness-110 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-2px_0_rgb(0_0_0/0.12),0_2px_4px_rgb(14_20_53/0.16),0_14px_30px_-8px_var(--btn-glow)]',
        glass: 'border border-white/20 bg-white/10 text-white backdrop-blur hover:-translate-y-px hover:bg-white/18 hover:border-white/30',
        ink: 'bg-ink text-paper shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:-translate-y-px hover:opacity-90',
        secondary: 'bg-surface text-royal border border-royal/35 shadow-[0_1px_2px_rgb(14_20_53/0.06)] hover:-translate-y-px hover:border-royal hover:bg-royal-50 hover:shadow-[0_6px_16px_-10px_rgb(14_20_53/0.35)]',
        ghost: 'text-ink-2 hover:bg-sunken hover:text-ink',
        soft: 'bg-pen-50 text-pen-700 hover:bg-pen-100',  // lavender chip-style button
        danger: 'bg-wrong text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_6px_16px_-8px_rgb(214_64_58/0.55)] hover:-translate-y-px hover:brightness-95',
        'danger-ghost': 'text-wrong hover:bg-wrong-50',
        link: 'text-pen hover:text-pen-700 underline-offset-4 hover:underline px-0 h-auto active:scale-100',
        onDark: 'bg-[#fff] text-[#15192b] shadow-[0_1px_2px_rgb(0_0_0/0.2),0_8px_20px_-10px_rgb(0_0_0/0.5)] hover:-translate-y-px hover:bg-[#fff6da]',
      },
      size: {
        sm: 'h-9 rounded-lg px-3.5 text-[13px] font-semibold',
        md: 'h-10 rounded-[10px] px-4 text-sm font-semibold',
        lg: 'h-12 rounded-xl px-6 text-[15px] font-semibold',
        icon: 'h-9 w-9 rounded-lg',
        'icon-sm': 'h-8 w-8 rounded-lg',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type Variants = VariantProps<typeof buttonVariants>;

/** Adds a ripple at the pointer. Safe to call from any element with `position: relative; overflow: hidden`. */
export function ripple(e: PointerEvent<HTMLElement>, color?: string) {
  const el = e.currentTarget;
  if (e.button !== 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  const span = document.createElement('span');
  span.className = 'ripple';
  span.setAttribute('aria-hidden', 'true');
  span.style.setProperty('--d', `${Math.max(r.width, r.height) * 2.2}px`);
  span.style.setProperty('--rx', `${e.clientX - r.left}px`);
  span.style.setProperty('--ry', `${e.clientY - r.top}px`);
  if (color) span.style.background = color;
  el.appendChild(span);
  span.addEventListener('animationend', () => span.remove());
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Variants {
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, loading, icon, iconRight, children, disabled, type = 'button', onPointerDown, ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
      onPointerDown={(e) => { if (variant !== 'link') ripple(e); onPointerDown?.(e); }}
      className={cn(buttonVariants({ variant, size, block }), className)} {...props}>
      {loading ? <Spinner className="h-4 w-4" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

export function ButtonLink({ to, className, variant, size, block, icon, iconRight, children, ...rest }:
  Variants & { to: string; className?: string; icon?: ReactNode; iconRight?: ReactNode; children?: ReactNode; 'aria-label'?: string; onClick?: () => void }) {
  return (
    <Link to={to} onPointerDown={variant === 'link' ? undefined : ripple} className={cn(buttonVariants({ variant, size, block }), className)} {...rest}>
      {icon}{children}{iconRight}
    </Link>
  );
}
