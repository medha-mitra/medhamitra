import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LuMenu, LuX, LuLayoutDashboard, LuCompass, LuClipboardList, LuChartColumn, LuUser, LuLogOut, LuShield, LuChevronDown, LuChevronRight, LuArrowRight, LuSearch, LuRepeat, LuCircleDot, LuSmile } from 'react-icons/lu';
import { Link, navigate, usePath } from '@/app/router';
import { useSession } from '@/hooks';
import { authService, lookup } from '@/services';
import { cn } from '@/lib/utils';
import { Avatar, ButtonLink, Menu, Sheet } from '@/components/ui';
import { FaInstagram, FaWhatsapp, FaFacebookF } from 'react-icons/fa6';
import { CategoryGlyph, Logo } from '@/components/brand';
import { useCommandPalette } from './command-palette';
import { LangToggle, ThemeToggle } from './site-prefs';
import { useT } from '@/lib/i18n';

const publicNav = [
  { to: '/', label: 'Home' },
  { to: '/quiz', label: 'Today’s quiz' },
  { to: '/play', label: 'Quiz' },
  { to: '/kids', label: 'Kids' },
  { to: '/explore', label: 'Explore tests' },
  { to: '/categories', label: 'Categories' },
  { to: '/about', label: 'About' },
];

export const studentNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LuLayoutDashboard },
  { to: '/explore', label: 'Explore', icon: LuCompass },
  { to: '/mytests', label: 'My tests', icon: LuClipboardList },
  { to: '/results', label: 'Results', icon: LuChartColumn },
  { to: '/revision', label: 'Revision', icon: LuRepeat },
  { to: '/play', label: 'Quiz', icon: LuCircleDot },
  { to: '/kids', label: 'Kids quiz', icon: LuSmile },
  { to: '/profile', label: 'Profile', icon: LuUser },
];

function isActive(path: string, to: string) {
  if (to === '/') return path === '/';
  return path === to || path.startsWith(`${to}/`) || (to === '/explore' && path.startsWith('/tests')) || (to === '/categories' && path.startsWith('/categories'));
}

function UserMenu() {
  const { user } = useSession();
  const t = useT();
  if (!user) return null;
  return (
    <Menu label="Account" trigger={(p) => (
      <button {...p} className="flex items-center gap-2 rounded-full p-0.5 pr-0.5 hover:bg-sunken sm:pr-3" aria-label="Account menu">
        <Avatar name={user.name} size={32} />
        <span className={cn('hidden max-w-[7.5rem] truncate text-sm font-medium text-ink sm:inline lg:max-w-[5.5rem] xl:max-w-[9rem]', user.role === 'admin' && 'lg:hidden xl:inline')} title={user.name}>{user.name.split(' ')[0]}</span>
      </button>
    )} items={[
      ...(user.role === 'admin'
        ? [{ label: t('Admin portal'), icon: <LuShield className="h-4 w-4" />, onSelect: () => navigate('/admin') }]
        : [{ label: t('Dashboard'), icon: <LuLayoutDashboard className="h-4 w-4" />, onSelect: () => navigate('/dashboard') },
           { label: t('Profile & settings'), icon: <LuUser className="h-4 w-4" />, onSelect: () => navigate('/profile') }]),
      'divider',
      { label: t('Log out'), icon: <LuLogOut className="h-4 w-4" />, onSelect: async () => { await authService.logout(); navigate('/'); } },
    ]} />
  );
}

function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > threshold);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [threshold]);
  return scrolled;
}

/** Desktop subjects menu: every category with its colour, plus popular exam shortcuts. */
function CategoriesMenu({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const path = usePath();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const enter = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(true), 80); };
  const leave = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 160); };
  const cats = lookup.categories();
  const tests = lookup.publishedTests();
  const t = useT();
  return (
    <div ref={ref} onMouseEnter={enter} onMouseLeave={leave}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true"
        aria-current={active ? 'page' : undefined}
        className={cn('nav-link inline-flex items-center gap-1 rounded-lg px-2 py-2 text-[14.5px] font-semibold transition-colors xl:px-3', active || open ? 'bg-pen-50 text-pen' : 'text-ink hover:bg-pen-50/60 hover:text-pen')}>
        {t('Categories')}<LuChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-40 animate-enter border-b border-line bg-surface shadow-lift">
          <div className="mx-auto grid max-w-7xl gap-8 px-8 py-7 lg:grid-cols-[1fr_280px]">
            <div>
              <p className="mb-3 text-[12.5px] font-bold text-ink-3">Browse by subject</p>
              <ul className="grid grid-cols-3 gap-1">
                {cats.map((c) => (
                  <li key={c.id}>
                    <Link to={`/categories/${c.id}`} className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-paper">
                      <CategoryGlyph icon={c.icon} />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-bold text-ink group-hover:text-pen-700">{c.name}</span>
                        <span className="block text-[12.5px] text-ink-3">{((n) => `${n} ${n === 1 ? 'test' : 'tests'}`)(tests.filter((t) => t.categoryId === c.id).length)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3 border-l border-line pl-8">
              <p className="text-[12.5px] font-bold text-ink-3">Popular exam mocks</p>
              {lookup.popularTests(4).map((x) => [x.title, `/tests/${x.id}`]).map(([l, to]) => (
                <Link key={to} to={to} className="flex items-center justify-between text-[14px] font-semibold text-ink-2 hover:text-pen-700">{l}<LuArrowRight className="h-4 w-4 text-ink-4" /></Link>
              ))}
              <Link to={lookup.dailyTest() ? `/tests/${lookup.dailyTest()!.id}` : '/explore'} className="bg-hero mt-2 rounded-2xl p-4 text-white">
                <span className="text-[12px] font-bold text-marker">Daily Mix</span>
                <span className="mt-1 block text-[15px] font-bold leading-snug">20 questions, every exam format. Free.</span>
              </Link>
              <Link to="/categories" className="mt-1 text-[13.5px] font-bold text-pen hover:underline">View all categories</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SearchButton({ compact }: { compact?: boolean }) {
  const open = useCommandPalette();
  const t = useT();
  if (compact) return <button onClick={open} className="rounded-lg p-2 text-ink-2 hover:bg-sunken" aria-label="Open search"><LuSearch className="h-5 w-5" /></button>;
  return (
    <button onClick={open} className="hidden h-9 w-48 items-center gap-2 rounded-xl border border-line bg-paper px-3 text-[13.5px] font-medium text-ink-3 transition-colors hover:border-line-strong hover:bg-surface 2xl:flex" aria-label="Open search (press /)">
      <LuSearch className="h-4 w-4" />{t('Search tests')}<kbd className="ml-auto rounded-md border border-line bg-surface px-1.5 text-[11px] font-bold text-ink-3">/</kbd>
    </button>
  );
}

export function SiteLayout({ children, footer = true }: { children: ReactNode; footer?: boolean }) {
  const path = usePath();
  const { user } = useSession();
  // Temporary [auth] log: what the navbar thinks (only on the live Supabase site).
  useEffect(() => { console.info('[auth] navbar user:', user ? `${user.name} (${user.role})` : 'logged out'); }, [user?.id, user?.name]);
  const [menu, setMenu] = useState(false);
  const scrolled = useScrolled();
  const student = user?.role === 'student';
  const nav = student ? studentNav : publicNav;
  const cats = lookup.categories();
  const t = useT();

  return (
    <div className="art-page flex min-h-screen flex-col">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="skip-link rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-paper">Skip to content</a>
      <header className={cn('site-nav sticky top-0 z-30 border-b border-line transition-shadow', scrolled ? 'shadow-[0_10px_28px_-18px_rgb(20_10_90/0.35)]' : '')}>
        <div className="mx-auto flex h-[68px] max-w-7xl items-center gap-2 px-3 min-[400px]:px-4 sm:gap-4 sm:px-6 lg:px-8 xl:gap-6">
          <Logo to={student ? '/dashboard' : '/'} />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {nav.filter((n) => n.to !== '/profile').map((n) => n.to === '/categories' ? <CategoriesMenu key={n.to} active={isActive(path, n.to)} /> : (
              <Link key={n.to} to={n.to} aria-current={isActive(path, n.to) ? 'page' : undefined}
                className={cn('nav-link whitespace-nowrap rounded-lg px-2 py-2 text-[14.5px] font-semibold transition-colors xl:px-3', n.to === '/about' && 'hidden xl:inline-flex', isActive(path, n.to) ? 'bg-pen-50 text-pen' : 'text-ink hover:bg-pen-50/60 hover:text-pen')}>
                {t(n.label)}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <SearchButton />
            <span className="2xl:hidden"><SearchButton compact /></span>
            <LangToggle className={student ? undefined : 'hidden sm:inline-flex'} />
            <ThemeToggle className={user && user.role !== 'admin' ? undefined : 'hidden min-[420px]:inline-flex'} />
            {user ? (
              <>
                {user.role === 'admin' && <ButtonLink to="/admin" size="sm" variant="ink" icon={<LuShield className="h-4 w-4" />}><span className="hidden xl:inline">{t('Admin portal')}</span><span className="hidden min-[400px]:inline xl:hidden">Admin</span></ButtonLink>}
                <UserMenu />
              </>
            ) : (
              <>
                <ButtonLink to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">{t('Log in')}</ButtonLink>
                <ButtonLink to="/register" size="sm" variant="brand"><span className="hidden min-[400px]:max-lg:inline xl:inline">{t('Sign up free')}</span><span className="min-[400px]:max-lg:hidden xl:hidden">{t('Sign up')}</span></ButtonLink>
              </>
            )}
            {(!student) && (
              <button className="rounded-lg p-2 text-ink-2 hover:bg-sunken lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
                <LuMenu className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <Sheet open={menu} onClose={() => setMenu(false)} title="Menu">
        <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-line px-5">
          <Logo />
          <button onClick={() => setMenu(false)} className="rounded-lg p-2 text-ink-3 hover:bg-sunken" aria-label="Close menu"><LuX className="h-5 w-5" /></button>
        </div>
        <nav className="flex flex-col p-3" aria-label="Mobile">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setMenu(false)}
              className={cn('flex items-center justify-between rounded-xl px-3 py-3 text-[15.5px] font-semibold', isActive(path, n.to) ? 'bg-pen-50 text-violet' : 'text-ink-2 hover:bg-paper')}>
              {t(n.to === '/kids' ? 'Kids quiz' : n.label)}<LuChevronRight className="h-4 w-4 text-ink-4" />
            </Link>
          ))}
        </nav>
        <div className="px-6 pb-4">
          <div className="mb-4 flex items-center gap-2 sm:hidden"><LangToggle /><ThemeToggle /><span className="text-[13px] text-ink-3">Language and theme</span></div>
          <p className="mb-2 text-[12.5px] font-bold text-ink-3">{t('Subjects')}</p>
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => <Link key={c.id} to={`/categories/${c.id}`} onClick={() => setMenu(false)} className="rounded-lg border border-line px-2.5 py-1.5 text-[13px] font-semibold text-ink-2 hover:border-pen/40 hover:text-pen-700">{c.name}</Link>)}
          </div>
        </div>
        {!user && (
          <div className="mt-auto flex flex-col gap-2 border-t border-line p-5">
            <ButtonLink to="/register" block size="lg" variant="brand" onClick={() => setMenu(false)}>{t('Sign up free')}</ButtonLink>
            <ButtonLink to="/login" variant="secondary" block size="lg" onClick={() => setMenu(false)}>{t('Log in')}</ButtonLink>
          </div>
        )}
      </Sheet>

      <main id="main" tabIndex={-1} key={path} className={cn('site-main flex-1 animate-enter outline-none', student && 'pb-20 md:pb-0')}>{children}</main>

      {footer && <SiteFooter />}

      {student && (
        <nav className="fixed inset-x-0 bottom-0 z-30 glass border-t border-line shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.25)] md:hidden" aria-label="Student">
          <ul className="grid grid-cols-6">
            {studentNav.filter((n) => n.to !== '/profile' && n.to !== '/play').map((n) => {
              const active = isActive(path, n.to);
              const I = n.icon;
              return (
                <li key={n.to}>
                  <Link to={n.to} aria-current={active ? 'page' : undefined}
                    className={cn('flex flex-col items-center gap-0.5 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 text-[11px] font-bold', active ? 'text-violet' : 'text-ink-3')}>
                    <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-pen-50')}><I className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} /></span>{t(n.label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}

function SiteFooter() {
  const s = lookup.settings();
  const social = [
    { label: 'Instagram', href: s.instagramUrl, icon: FaInstagram, hover: 'hover:bg-[linear-gradient(45deg,#f9a825,#e1306c,#833ab4)]' },
    { label: 'WhatsApp', href: s.whatsappUrl, icon: FaWhatsapp, hover: 'hover:bg-[#25d366]' },
    { label: 'Facebook', href: s.facebookUrl, icon: FaFacebookF, hover: 'hover:bg-[#1877f2]' },
  ].filter((x) => x.href);
  const t = useT();
  const cols = [
    { title: 'Practice', links: [['Today’s quiz', '/quiz'], ['Quiz', '/play'], ['Kids quiz', '/kids'], ['Explore tests', '/explore'], ...(lookup.dailyTest() ? [['Daily mix', `/tests/${lookup.dailyTest()!.id}`]] : [])] },
    { title: 'Exams', links: lookup.popularTests(4).map((x) => [x.title, `/tests/${x.id}`]) },
    { title: 'Subjects', links: [...lookup.categories().slice(0, 4).map((c) => [c.name, `/categories/${c.id}`]), ['All categories', '/categories']] },
    { title: 'Medha Mitra', links: [['About', '/about'], ['Log in', '/login'], ['Create account', '/register'], ...(s.supportEmail ? [['Contact us', `mailto:${s.supportEmail}`]] : [])] },
  ];
  return (
    <footer className="bg-hero relative mt-24 overflow-hidden text-white">
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.5fr_repeat(4,1fr)] lg:px-8">
        <div className="max-w-xs">
          <Logo dark />
          <p className="mt-4 text-sm leading-relaxed text-white/60">{t('Timed practice tests in English and Telugu for students and exam aspirants across India.')}</p>
          <p className="mt-6 text-[12.5px] font-bold text-white/80">{t('Follow us')}</p>
          <ul className="mt-3 flex gap-2.5">
            {social.map(({ label, href, icon: I, hover }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Medha Mitra on ${label}`} title={label}
                  className={cn('flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/80 transition-all hover:-translate-y-0.5 hover:border-transparent hover:text-white', hover)}>
                  <I className="h-[18px] w-[18px]" />
                </a>
              </li>
            ))}
          </ul>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="text-sm font-bold text-white">{t(c.title)}</h4>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([label, to]) => <li key={label}>{to.startsWith('mailto:')
                ? <a href={to} className="text-sm text-white/60 transition-colors hover:text-white">{t(label)}</a>
                : <Link to={to} className="text-sm text-white/60 transition-colors hover:text-white">{t(label)}</Link>}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-[13px] text-white/45 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <span>© 2026 Medha Mitra (from GK Khazana by Siddhanthi).{''}</span>
          <span>Prices in Indian rupees, inclusive of GST.</span>
        </div>
      </div>
    </footer>
  );
}

export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8', className)}>{children}</div>;
}
