import { useState, type ReactNode } from 'react';
import {
  LuLayoutGrid, LuFolderTree, LuFileText, LuDatabase, LuUpload, LuUsers, LuIndianRupee, LuChartLine, LuSettings, LuMenu, LuX, LuLogOut, LuExternalLink, LuFlag,
} from 'react-icons/lu';
import { Link, navigate, usePath } from '@/app/router';
import { useSession } from '@/hooks';
import { authService } from '@/services';
import { cn } from '@/lib/utils';
import { Avatar, Sheet } from '@/components/ui';
import { Logo } from '@/components/brand';
import { ThemeToggle } from './site-prefs';

export const adminNav = [
  { to: '/admin', label: 'Overview', icon: LuLayoutGrid },
  { to: '/admin/categories', label: 'Categories', icon: LuFolderTree },
  { to: '/admin/tests', label: 'Tests', icon: LuFileText },
  { to: '/admin/questions', label: 'Question bank', icon: LuDatabase },
  { to: '/admin/upload', label: 'Upload papers', icon: LuUpload },
  { to: '/admin/reports', label: 'Question reports', icon: LuFlag },
  { to: '/admin/users', label: 'Users', icon: LuUsers },
  { to: '/admin/payments', label: 'Payments', icon: LuIndianRupee },
  { to: '/admin/analytics', label: 'Analytics', icon: LuChartLine },
  { to: '/admin/settings', label: 'Settings', icon: LuSettings },
];

const active = (path: string, to: string) => (to === '/admin' ? path === '/admin' : path === to || path.startsWith(`${to}/`));

function SidebarNav({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const { user } = useSession();
  return (
    <div className="bg-hero flex h-full flex-col text-white">
      <div className="flex h-[72px] items-center px-5"><Logo to="/admin" dark stacked /></div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2" aria-label="Admin">
        {adminNav.map((n) => {
          const I = n.icon;
          const on = active(path, n.to);
          return (
            <Link key={n.to} to={n.to} onClick={onNavigate} aria-current={on ? 'page' : undefined}
              className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition-all', on ? 'bg-[linear-gradient(135deg,#4935e8_0%,#4935e8_35%,#7657f6_100%)] text-white shadow-[0_8px_22px_-10px_var(--btn-glow)]' : 'text-white/60 hover:bg-white/6 hover:text-white')}>
              <I className="h-[18px] w-[18px]" strokeWidth={2} />{n.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link to="/" onClick={onNavigate} className="mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] text-white/60 hover:bg-white/5 hover:text-white">
          <LuExternalLink className="h-4 w-4" />View student site
        </Link>
        <div className="mb-1 flex items-center justify-between gap-3 rounded-md px-3 py-1.5 text-[13.5px] text-white/60">
          Theme<ThemeToggle className="border-white/15 bg-white/5 text-white/80 hover:text-white" />
        </div>
        {user && (
          <div className="flex items-center gap-3 rounded-md px-3 py-2">
            <Avatar name={user.name} size={30} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium">{user.name}</p>
              <p className="truncate text-[12px] text-white/50">Administrator</p>
            </div>
            <button onClick={async () => { await authService.logout(); navigate('/'); }} className="rounded p-1.5 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Log out">
              <LuLogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const path = usePath();
  const [open, setOpen] = useState(false);
  const current = adminNav.find((n) => active(path, n.to));
  return (
    <div className="art-page min-h-screen">
      <aside className="fixed bottom-0 left-0 top-0 z-30 hidden w-60 lg:block"><SidebarNav path={path} /></aside>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-md p-2 text-ink-2 hover:bg-sunken" aria-label="Open admin menu"><LuMenu className="h-5 w-5" /></button>
          <span className="font-display text-[17px] font-semibold">{current?.label ?? 'Admin'}</span>
        </header>
        <main key={path} className="mx-auto max-w-[1280px] animate-enter px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Admin menu" className="bg-night">
        <div className="relative h-full">
          <button onClick={() => setOpen(false)} className="absolute right-3 top-4 z-10 rounded-md p-2 text-white/60 hover:bg-white/10" aria-label="Close menu"><LuX className="h-5 w-5" /></button>
          <SidebarNav path={path} onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </div>
  );
}

export function AdminHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink sm:text-[30px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[15px] text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
