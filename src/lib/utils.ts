import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Level } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export const num = (n: number) => new Intl.NumberFormat('en-IN').format(n);

export const compact = (n: number) =>
  n >= 100000 ? `${(n / 100000).toFixed(1).replace(/\.0$/, '')}L` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n);

export const formatDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso).toLocaleDateString('en-IN', opts);

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(1, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d > 1 ? 's' : ''} ago`;
  return formatDate(iso);
}

export const clock = (totalSec: number) => {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export const minutesLabel = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m} min ${s ? `${s} s` : ''}`.trim() : `${s} s`;
};

export const difficultyLabel: Record<Level, string> = { general: 'General', easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');

export const pluralize = (n: number, word: string, plural = `${word}s`) => `${num(n)} ${n === 1 ? word : plural}`;

export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Standard papers have 20 questions. */
export const QUESTIONS_PER_TEST = 20;
/** Every test is 10 minutes, the same for every student. */
export const TEST_MINUTES = 10;
export const testMinutes = (_t?: { questionIds: string[] }) => TEST_MINUTES;
