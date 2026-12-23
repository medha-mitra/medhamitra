/**
 * Student-facing sorting. A test sits in the section its questions point to,
 * using only the tags an admin has published. If most questions (60%+) share a
 * subcategory or level, the test takes it; otherwise it stays in General.
 */
import { GENERAL, type Level, type Question, type QuestionTags, type Test } from '@/types';

export const LEVELS: Level[] = ['general', 'easy', 'medium', 'hard'];
export const levelName: Record<Level, string> = { general: 'General', easy: 'Easy', medium: 'Medium', hard: 'Hard' };

function majority<T extends string>(values: T[], fallback: T): T {
  if (!values.length) return fallback;
  const counts = new Map<T, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return n / values.length >= 0.6 ? top : fallback;
}

export function sectionOf(test: Test, questions: Question[]): QuestionTags {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const tags = test.questionIds.map((id) => byId.get(id)?.published).filter((t): t is QuestionTags => !!t);
  return {
    subject: majority(tags.map((t) => t.subject), GENERAL),
    difficulty: majority<Level>(tags.map((t) => t.difficulty), 'general'),
  };
}

/** True when a question's draft tags differ from what students see. */
export const hasDraftTags = (q: Question) => q.subject !== q.published.subject || q.difficulty !== q.published.difficulty;

/** Label like "Modern India · Hard", or null when both are General. */
export function sectionLabel(t: QuestionTags) {
  const parts = [t.subject !== GENERAL ? t.subject : '', t.difficulty !== 'general' ? levelName[t.difficulty] : ''].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
