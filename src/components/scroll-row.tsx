import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { cn } from '@/lib/utils';

/**
 * One line of pills (or a wide table) that scrolls sideways instead of wrapping. Touch and trackpads scroll it
 * directly; with a mouse, use the arrow buttons or drag the scrollbar. Faded edges and arrows show there is more.
 */
export function ScrollRow({ children, className, innerClassName, label, table = false }: { children: ReactNode; className?: string; innerClassName?: string; label: string; table?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const next = { left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 };
    setMore((m) => (m.left === next.left && m.right === next.right ? m : next));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const c of Array.from(el.children)) ro.observe(c);
    return () => ro.disconnect();
  }, [measure, children]);
  const by = (d: -1 | 1) => ref.current?.scrollBy({ left: d * Math.max(180, ref.current.clientWidth * 0.7), behavior: 'smooth' });
  const arrow = 'absolute z-10 flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-surface text-ink-2 shadow-card hover:border-pen hover:text-pen';
  // The edge with more behind it fades out, whatever the background.
  const fade = more.left || more.right ? `linear-gradient(to right, ${more.left ? 'transparent' : '#000'}, #000 56px, #000 calc(100% - 56px), ${more.right ? 'transparent' : '#000'})` : undefined;
  const at = table ? 'top-1.5' : 'top-1/2 -translate-y-[calc(50%+3px)]';
  return (
    <div className={cn('relative w-full min-w-0 [contain:inline-size]', className)} data-scroll-row>
      <div ref={ref} onScroll={measure} role="group" aria-label={label} tabIndex={more.left || more.right ? 0 : undefined}
        style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
        className={cn('scrollbar-thin overflow-x-auto overscroll-x-contain', table ? '' : 'flex gap-2 pb-1.5 pt-1 [&>*]:shrink-0', innerClassName)}>
        {children}
      </div>
      {more.left && <>
        <button type="button" aria-label={`Scroll ${label.toLowerCase()} left`} onClick={() => by(-1)} className={cn(arrow, at, 'left-0')}><LuChevronLeft className="h-4 w-4" /></button>
      </>}
      {more.right && <>
        <button type="button" aria-label={`Scroll ${label.toLowerCase()} right`} onClick={() => by(1)} className={cn(arrow, at, 'right-0')}><LuChevronRight className="h-4 w-4" /></button>
      </>}
    </div>
  );
}
