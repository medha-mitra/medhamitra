/** Site preferences kept in the browser: colour theme and menu language. */
import { useSyncExternalStore } from 'react';
import type { Lang } from '@/types';

export type Theme = 'light' | 'dark';
interface Prefs { theme: Theme; uiLang: Lang }

const KEY = 'mitramedha-prefs-v3';
const listeners = new Set<() => void>();

function load(): Prefs {
  const base: Prefs = { theme: 'light', uiLang: 'en' };
  try { return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>) }; } catch { return base; }
}
let prefs = load();

function apply() {
  document.documentElement.dataset.theme = prefs.theme;
  document.documentElement.lang = prefs.uiLang;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', prefs.theme === 'dark' ? '#120a4c' : '#ffffff');
}
apply();

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
  apply();
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs, () => prefs);
export const getPrefs = () => prefs;
