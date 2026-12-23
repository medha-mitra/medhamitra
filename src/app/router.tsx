/**
 * Tiny hash router. Paths look like Next.js app routes ("/tests/t01") and are
 * stored in the URL hash as "#/tests/t01" so the site works as a single file.
 * Database ids are UUIDs (they contain "-"), so the path keeps its "/" separators.
 * Older links in the "#tests-t01" form still open the right page.
 * Phase 2: replace with Next.js file-system routing — each route below maps to
 * an app/<path>/page.tsx file.
 */
import { forwardRef, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const toHash = (path: string) => { const parts = path.split('/').filter(Boolean); return parts.length ? '/' + parts.join('/') : ''; };
const fromHash = (hash: string) => {
  const h = hash.replace(/^#/, '');
  if (h.startsWith('/')) return '/' + h.split('/').filter(Boolean).join('/');
  return '/' + h.split('-').filter(Boolean).join('/');   // old "#tests-t01" links
};

/**
 * Deep links: a hosted site (e.g. Vercel) may be opened at a real path such as
 * /admin/tests. Convert it once into the equivalent hash route so it works.
 */
function adoptPathname() {
  if (typeof window === 'undefined') return;
  const { pathname, hash, search } = window.location;
  if (hash || pathname === '/' || /\.html?$/i.test(pathname)) return;
  const h = toHash(pathname);
  if (h) window.history.replaceState(null, '', `/${search}#${h}`);
}
adoptPathname();

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const getPath = () => fromHash(window.location.hash);

export function usePath() {
  return useSyncExternalStore(subscribe, getPath, () => '/');
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const h = toHash(path);
  const target = h ? `#${h}` : '#';
  if (opts.replace) window.location.replace(target);
  else if (window.location.hash !== target) window.location.hash = h;
  window.scrollTo({ top: 0 });
}

export function back(fallback = '/') {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback);
}

export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const s = path.split('/').filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}

/** Remembers where to go after logging in (e.g. the test the guest picked). */
let returnTo: string | null = null;
export const setReturnTo = (p: string | null) => { returnTo = p; };
export const takeReturnTo = () => { const r = returnTo; returnTo = null; return r; };

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string };

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, onClick, ...rest }, ref) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  const h = toHash(to);
  return <a ref={ref} href={h ? `#${h}` : '#'} onClick={handle} {...rest} />;
});
