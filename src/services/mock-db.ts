/**
 * The in-browser store. It starts empty and is filled from the Supabase database by
 * services/live/sync.ts, which also sends every change made here back to the database.
 * Screens read it through the services; nothing is kept in localStorage.
 */
import type {
  ActivityItem, AnalyticsSnapshot, Attempt, Bookmark, Category, QuestionReport, PlatformSettings, Purchase, Question, QuizAnswer, Test, Transaction, User,
} from '@/types';
import { DEFAULT_SETTINGS } from '@/data/defaults';

export interface DbState {
  users: User[];
  categories: Category[];
  tests: Test[];
  questions: Question[];
  attempts: Attempt[];
  purchases: Purchase[];
  transactions: Transaction[];
  settings: PlatformSettings;
  activity: ActivityItem[];
  analytics: AnalyticsSnapshot;
  bookmarks: Bookmark[];
  reports: QuestionReport[];
  /** Signed-in students' quiz answers (Today's quiz skips questions they already answered). */
  quizAnswers: QuizAnswer[];
  sessionUserId: string | null;
  /** True once the first load from the database has finished. */
  loaded?: boolean;
}

const empty = (): DbState => ({
  users: [], categories: [], tests: [], questions: [], attempts: [], purchases: [], transactions: [],
  settings: { ...DEFAULT_SETTINGS }, activity: [], analytics: { userGrowth: [], revenue: [], attemptsDaily: [], activeUsers: 0 },
  bookmarks: [], reports: [], quizAnswers: [], sessionUserId: null, loaded: false,
});

let state: DbState = empty();
let version = 0;
const listeners = new Set<() => void>();
const writeHooks = new Set<(prev: DbState, next: DbState) => void>();

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

export const db = {
  read: () => state,
  version: () => version,
  write(updater: (draft: DbState) => DbState) {
    const prev = state;
    state = updater(state);
    emit();
    for (const h of writeHooks) h(prev, state);
  },
  /** Live site: called after every change with the state before and after (see services/live/sync.ts). */
  onWrite(hook: (prev: DbState, next: DbState) => void) {
    writeHooks.add(hook);
    return () => writeHooks.delete(hook);
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** New record ids: real UUIDs, so a new test or question has its database id at once. */
export const uid = (prefix: string) => (typeof crypto !== 'undefined' && 'randomUUID' in crypto
  ? crypto.randomUUID()
  : `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`);

/** Kept for the services' call sites: no artificial delay any more. */
export const latency = (_min = 0, _max = 0) => Promise.resolve();
