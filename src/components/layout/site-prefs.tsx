import { LuMoon, LuSun } from 'react-icons/lu';
import { setPrefs, usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/utils';

const base = 'inline-flex h-9 items-center justify-center rounded-lg border border-line bg-surface/60 text-ink-2 transition-[color,border-color,box-shadow,transform] duration-200 hover:border-pen/50 hover:text-ink hover:shadow-[0_0_18px_-4px_var(--btn-glow)] active:scale-95';

/** Sun / moon switch between the light and dark themes. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme } = usePrefs();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button onClick={() => setPrefs({ theme: next })} className={cn(base, 'w-9', className)} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {theme === 'dark' ? <LuSun className="h-[18px] w-[18px] text-marker" /> : <LuMoon className="h-[18px] w-[18px]" />}
    </button>
  );
}

/** Menu language: English or Telugu. Test questions have their own language choice. */
export function LangToggle({ className }: { className?: string }) {
  const { uiLang } = usePrefs();
  return (
    <button onClick={() => setPrefs({ uiLang: uiLang === 'en' ? 'te' : 'en' })} className={cn(base, 'gap-1 px-2.5 text-[13px] font-bold', className)}
      aria-label={uiLang === 'en' ? 'Show menus in Telugu' : 'Show menus in English'}>
      <span className={uiLang === 'en' ? 'text-pen' : 'text-ink-4'}>EN</span><span className="text-ink-4">/</span><span lang="te" className={uiLang === 'te' ? 'text-pen' : 'text-ink-4'}>తె</span>
    </button>
  );
}
