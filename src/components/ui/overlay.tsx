import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LuX, LuCircleCheck, LuCircleAlert, LuInfo } from 'react-icons/lu';
import { cn } from '@/lib/utils';
import { useLockBody } from '@/hooks';

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open, onClose]);
}

/** Moves focus into the dialog and returns it to the trigger on close. */
function useFocusTrap(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () => [...node.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'));
    (node.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? node).focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    node.addEventListener('keydown', onKey);
    return () => { node.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open]);
  return ref;
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md', dismissible = true }: {
  open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl'; dismissible?: boolean;
}) {
  const close = useCallback(() => dismissible && onClose(), [dismissible, onClose]);
  useEscape(open, close);
  useLockBody(open);
  const ref = useFocusTrap(open);
  if (!open) return null;
  const width = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade bg-night/45 backdrop-blur-[2px]" onClick={close} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1}
        className={cn('relative flex max-h-[92vh] w-full animate-sheet-up flex-col rounded-t-2xl bg-surface shadow-pop outline-none sm:animate-pop sm:rounded-xl', width)}>
        {(title || dismissible) && (
          <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
            <div className="min-w-0">
              {title && <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
              {description && <p className="mt-1 text-sm leading-relaxed text-ink-3">{description}</p>}
            </div>
            {dismissible && (
              <button onClick={onClose} className="-mr-2 -mt-1 rounded-md p-2 text-ink-3 hover:bg-sunken hover:text-ink" aria-label="Close">
                <LuX className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
        <div className="overflow-y-auto px-5 py-4 scrollbar-thin sm:px-6">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 sm:flex-row sm:justify-end sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Sheet({ open, onClose, children, side = 'left', title, className }: {
  open: boolean; onClose: () => void; children: ReactNode; side?: 'left' | 'right' | 'bottom'; title?: string; className?: string;
}) {
  useEscape(open, onClose);
  useLockBody(open);
  const ref = useFocusTrap(open);
  if (!open) return null;
  const pos = {
    left: 'left-0 top-0 h-full w-[86vw] max-w-[320px] animate-sheet',
    right: 'right-0 top-0 h-full w-[90vw] max-w-[380px] animate-slide-left',
    bottom: 'bottom-0 left-0 max-h-[85vh] w-full rounded-t-2xl animate-sheet-up',
  }[side];
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 animate-fade bg-night/40" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className={cn('absolute flex flex-col overflow-y-auto bg-surface shadow-pop outline-none', pos, className)}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Confirm dialog ---------- */
export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel, tone = 'primary', loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; description: ReactNode; confirmLabel: string; tone?: 'primary' | 'danger'; loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<>
        <button className="h-10 rounded-md border border-line-strong px-4 text-sm font-medium hover:bg-paper" onClick={onClose}>Cancel</button>
        <button data-autofocus className={cn('inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium text-white disabled:opacity-60', tone === 'danger' ? 'bg-wrong' : 'bg-pen')}
          onClick={onConfirm} disabled={loading}>{loading ? 'Working…' : confirmLabel}</button>
      </>}>
      <div className="text-sm leading-relaxed text-ink-2">{description}</div>
    </Modal>
  );
}

/* ---------- Toasts ---------- */
type Toast = { id: number; title: string; description?: string; tone: 'success' | 'error' | 'info' };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 4200);
  }, []);
  // Messages from outside React (e.g. "Not saved to the database" from services/live/sync.ts).
  useEffect(() => {
    const on = (e: Event) => push((e as CustomEvent<Omit<Toast, 'id'>>).detail);
    window.addEventListener('mm-toast', on);
    return () => window.removeEventListener('mm-toast', on);
  }, [push]);
  const Icon = { success: LuCircleCheck, error: LuCircleAlert, info: LuInfo };
  const color = { success: 'text-ok', error: 'text-wrong', info: 'text-pen' };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-12 z-[90] flex flex-col items-center gap-2 px-4 sm:top-auto sm:bottom-6 sm:right-6 sm:left-auto sm:items-end" aria-live="polite">
          {toasts.map((t) => {
            const I = Icon[t.tone];
            return (
              <div key={t.id} role="status" className="pointer-events-auto flex w-full max-w-sm animate-pop items-start gap-3 rounded-lg border border-line bg-surface p-3.5 shadow-pop">
                <I className={cn('mt-0.5 h-5 w-5 shrink-0', color[t.tone])} />
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-ink">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-ink-3">{t.description}</p>}
                </div>
                <button className="ml-auto rounded p-0.5 text-ink-4 hover:text-ink" onClick={() => setToasts((ts) => ts.filter((x) => x.id !== t.id))} aria-label="Dismiss">
                  <LuX className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

/* ---------- Dropdown menu ---------- */
export function Menu({ trigger, items, align = 'right', label }: {
  trigger: (props: { onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'menu' }) => ReactNode;
  items: ({ label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean } | 'divider')[];
  align?: 'left' | 'right'; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'menu' })}
      {open && (
        <div role="menu" aria-label={label} className={cn('absolute top-full z-50 mt-1.5 min-w-[200px] origin-top animate-pop rounded-lg border border-line bg-surface p-1 shadow-pop', align === 'right' ? 'right-0' : 'left-0')}>
          {items.map((it, i) => it === 'divider' ? <div key={i} className="my-1 border-t border-line" /> : (
            <button key={i} role="menuitem" onClick={() => { setOpen(false); it.onSelect(); }}
              className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm', it.danger ? 'text-wrong hover:bg-wrong-50' : 'text-ink-2 hover:bg-sunken hover:text-ink')}>
              {it.icon}{it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
