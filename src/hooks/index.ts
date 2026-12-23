import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { authService, mockDb, lookup } from '@/services';
import type { User } from '@/types';

/** Re-renders whenever mock data changes (stands in for realtime / cache invalidation). */
export function useDataVersion() {
  return useSyncExternalStore(mockDb.subscribe, mockDb.version, mockDb.version);
}

export interface QueryState<T> { data: T | undefined; loading: boolean; error: Error | null; reload: () => void }

/**
 * Minimal async query hook. Keeps previous data while refetching after a
 * mutation, so only the first load shows a skeleton.
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]): QueryState<T> {
  const version = useDataVersion();
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: Error | null }>({ data: undefined, loading: true, error: null });
  const depKey = JSON.stringify(deps);
  const lastKey = useRef(depKey);

  useEffect(() => {
    let alive = true;
    // Live site: until the first load from the database is done, keep showing the loading state
    // (instead of a flash of "nothing here"); the data arriving re-runs this.
    if (!lookup.ready()) { setState((s) => ({ ...s, loading: true })); return () => { alive = false; }; }
    const keyChanged = lastKey.current !== depKey;
    lastKey.current = depKey;
    setState((s) => ({ data: keyChanged ? s.data : s.data, loading: s.data === undefined || keyChanged, error: null }));
    fn().then(
      (data) => alive && setState({ data, loading: false, error: null }),
      (error: Error) => alive && setState((s) => ({ ...s, loading: false, error })),
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depKey, version, tick]);

  return { ...state, reload: useCallback(() => setTick((t) => t + 1), []) };
}

export function useSession(): { user: User | null } {
  useDataVersion();
  return { user: authService.currentUser() };
}

export function useCountdown(totalSec: number, onExpire: () => void, running = true) {
  const [endsAt] = useState(() => Date.now() + totalSec * 1000);
  const [left, setLeft] = useState(totalSec);
  const expired = useRef(false);
  const cb = useRef(onExpire);
  cb.current = onExpire;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const l = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(l);
      if (l === 0 && !expired.current) { expired.current = true; cb.current(); }
    }, 250);
    return () => window.clearInterval(id);
  }, [endsAt, running]);
  return left;
}

export function useMediaQuery(query: string) {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [match, setMatch] = useState(get);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

export const useReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)');

export function useDebounced<T>(value: T, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}

export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function useLockBody(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [locked]);
}

export function useStableMemo<T>(fn: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(fn, deps);
}
