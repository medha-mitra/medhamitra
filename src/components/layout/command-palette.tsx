import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LuSearch, LuCornerDownLeft, LuCompass, LuLayoutDashboard, LuChartColumn, LuUser, LuFileText } from 'react-icons/lu';
import { navigate } from '@/app/router';
import { lookup } from '@/services';
import { useLockBody, useSession } from '@/hooks';
import { cn, inr } from '@/lib/utils';
import { CategoryGlyph } from '@/components/brand';

type Item = { id: string; group: string; label: string; hint?: string; to: string; icon: ReactNode };
const Ctx = createContext<() => void>(() => {});
/** Opens the site-wide search (also ⌘K / Ctrl+K, or "/"). */
export const useCommandPalette = () => useContext(Ctx);

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName);
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        if (/^#\/?exam[-/]/.test(window.location.hash)) return; // never interrupt an exam
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  return <Ctx.Provider value={show}>{children}{open && <Palette onClose={() => setOpen(false)} />}</Ctx.Provider>;
}

function Palette({ onClose }: { onClose: () => void }) {
  const { user } = useSession();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useLockBody(true);
  useEffect(() => { input.current?.focus(); }, []);

  const items = useMemo<Item[]>(() => {
    const term = q.trim().toLowerCase();
    const pages: Item[] = [
      { id: 'p-quiz', group: 'Pages', label: 'Today’s quiz', to: '/quiz', icon: <LuCompass className="h-4 w-4" /> },
      { id: 'p-explore', group: 'Pages', label: 'Explore tests', to: '/explore', icon: <LuCompass className="h-4 w-4" /> },
      ...(user?.role === 'student' ? [
        { id: 'p-dash', group: 'Pages', label: 'Dashboard', to: '/dashboard', icon: <LuLayoutDashboard className="h-4 w-4" /> },
        { id: 'p-res', group: 'Pages', label: 'Results', to: '/results', icon: <LuChartColumn className="h-4 w-4" /> },
        { id: 'p-prof', group: 'Pages', label: 'Profile', to: '/profile', icon: <LuUser className="h-4 w-4" /> },
      ] : []),
    ];
    const tests: Item[] = lookup.publishedTests().map((t) => {
      const cat = lookup.category(t.categoryId);
      return { id: t.id, group: 'Tests', label: t.title, hint: `${cat?.name ?? ''}, ${t.price ? inr(t.price) : 'Free'}`, to: `/tests/${t.id}`,
        icon: cat ? <CategoryGlyph icon={cat.icon} size="sm" /> : <LuFileText className="h-4 w-4" /> };
    });
    const cats: Item[] = lookup.categories().map((c) => ({ id: `c-${c.id}`, group: 'Subjects', label: c.name, hint: c.subcategories.map((s) => s.name).join(', '), to: `/categories/${c.id}`, icon: <CategoryGlyph icon={c.icon} size="sm" /> }));
    const match = (i: Item) => !term || i.label.toLowerCase().includes(term) || (i.hint ?? '').toLowerCase().includes(term);
    return [...pages.filter(match), ...tests.filter(match).slice(0, term ? 8 : 5), ...cats.filter(match).slice(0, term ? 6 : 4)];
  }, [q, user]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => { list.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);
  const go = (i?: Item) => { if (!i) return; onClose(); navigate(i.to); };

  let lastGroup = '';
  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 animate-fade bg-night/50 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Search Medha Mitra" className="relative w-full max-w-xl animate-pop overflow-hidden rounded-2xl bg-surface shadow-pop ring-1 ring-black/5">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <LuSearch className="h-5 w-5 text-ink-4" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tests, subjects and pages" aria-label="Search"
            role="combobox" aria-expanded="true" aria-controls="cp-list" aria-activedescendant={items[active] ? `cp-${items[active].id}` : undefined}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
              else if (e.key === 'Enter') { e.preventDefault(); go(items[active]); }
              else if (e.key === 'Escape') onClose();
            }}
            className="h-14 flex-1 bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-ink-4" />
          <kbd className="rounded-md border border-line bg-paper px-1.5 py-0.5 text-[11px] font-bold text-ink-3">Esc</kbd>
        </div>
        <ul ref={list} id="cp-list" role="listbox" className="max-h-[52vh] overflow-y-auto p-2 scrollbar-thin">
          {items.length === 0 && <li className="px-3 py-10 text-center text-sm text-ink-3">Nothing matches “{q}”. Try a subject like “polity” or an exam like “SSC”.</li>}
          {items.map((it, i) => {
            const header = it.group !== lastGroup ? (lastGroup = it.group) : null;
            return (
              <li key={it.id} role="presentation">
                {header && <p className="px-3 pb-1 pt-3 text-[11.5px] font-bold text-ink-4">{header}</p>}
                <button id={`cp-${it.id}`} data-idx={i} role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={() => go(it)}
                  className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left', i === active ? 'bg-pen-50' : '')}>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center text-ink-3">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block truncate text-[14.5px] font-semibold', i === active ? 'text-pen-700' : 'text-ink')}>{it.label}</span>
                    {it.hint && <span className="block truncate text-[12.5px] text-ink-3">{it.hint}</span>}
                  </span>
                  {i === active && <LuCornerDownLeft className="h-4 w-4 text-pen" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-line bg-paper px-4 py-2.5 text-[12px] font-medium text-ink-3">
          <span><kbd className="font-bold">↑ ↓</kbd> to move</span><span><kbd className="font-bold">Enter</kbd> to open</span><span className="ml-auto">Open anytime with <kbd className="font-bold">/</kbd></span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
