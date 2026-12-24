// Domain types shared by mock data, services and UI.
// These mirror the shape the future backend (e.g. Supabase tables) should expose.

export type Role = 'student' | 'admin';

/**
 * Who a signed-in student is for access purposes. Guests (not signed in) are
 * "free users": they only get the home-page quiz.
 * - registered: signed up; every test is open during the free trial (Settings > trial days, 7 by default)
 * - paid: has bought at least one test
 * - privileged: one of the 10 static lifetime logins; everything is open
 */
export type UserType = 'registered' | 'paid' | 'privileged';

export type Difficulty = 'easy' | 'medium' | 'hard';
/** A question's level. Every question starts at 'general'. */
export type Level = Difficulty | 'general';
/** Default subcategory for every question until an admin sorts it. */
export const GENERAL = 'General';

export type Lang = 'en' | 'te';

export type QuestionType =
  | 'single'
  | 'multiple'
  | 'truefalse'
  | 'image'
  | 'passage'
  | 'assertion'
  | 'match';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Last day of the registration trial (ISO). Every test is open until then. */
  trialEndsAt: string;
  /** Static lifetime login (one of ten). Login uses loginId instead of email. */
  privileged?: boolean;
  loginId?: string;
  city: string;
  phone?: string;
  targetExam?: string;
  joinedAt: string; // ISO date
  status: 'active' | 'suspended';
  lastActiveAt: string;
}

export interface Subcategory {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: CategoryIcon;
  order: number;
  subcategories: Subcategory[];
  imageDataUrl?: string;
  /** The database slug (e.g. 'telugu'), when loaded from the database. */
  slug?: string;
}

export type CategoryIcon =
  | 'globe' | 'newspaper' | 'trophy' | 'music' | 'landmark' | 'map' | 'atom'
  | 'scale' | 'vote' | 'clapper' | 'puzzle' | 'sigma' | 'target' | 'book'
  | 'palette' | 'banknote' | 'cpu' | 'shuffle';

export interface Subject {
  id: string;
  name: string;
  categoryId: string;
}

export interface AnswerOption {
  id: string;
  text: string;
}

export interface MatchPair {
  left: string;
  right: string;
}

/** Subcategory + level, as students see them after publishing. */
export interface QuestionTags { subject: string; difficulty: Level }

/** Telugu version of a question, entered by an admin. Options follow the English order. */
export interface TeluguText {
  text: string;
  options: string[];
  passage?: string;
  assertion?: string;
  reason?: string;
  /** Match the following: the two lists in Telugu, row by row. */
  matchPairs?: MatchPair[];
  explanation?: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  categoryId: string;
  /** Draft subcategory. Starts as "General"; students see `published` until an admin publishes. */
  subject: string;
  /** Draft level. Starts as "general". */
  difficulty: Level;
  /** The tags students currently see. */
  published: QuestionTags;
  /** Optional Telugu translation added by an admin. */
  te?: TeluguText;
  text: string;
  passage?: string;
  imageDataUrl?: string;
  imageAlt?: string;
  assertion?: string;
  reason?: string;
  matchPairs?: MatchPair[];
  options: AnswerOption[];
  correct: string[]; // option ids
  explanation: string;
  createdAt: string;
  /** Quizzes this question appears in: Today's quiz, the Quiz, the Kids quiz. */
  quizPools?: QuizPool[];
  /** Premium question: in quizzes it shows only to students with an active trial, a purchase or a lifetime login. */
  premium?: boolean;
  /** When it was put into Today's quiz (set by the database). Shown first on that day. */
  todaySince?: string;
}

export type QuizPool = 'today' | 'quiz' | 'kids';

/** A signed-in student's answer to a quiz question (Today's quiz never repeats these). */
export interface QuizAnswer { userId: string; questionId: string; pool: QuizPool; correct: boolean; at: string }

export interface Test {
  id: string;
  title: string;
  categoryId: string;
  subject: string;
  description: string;
  questionIds: string[];
  difficulty: Difficulty;
  marksPerQuestion: number;
  price: number; // 0 = free
  /** 'premium' = the ₹100 Premium Preparation Mock section. */
  kind?: 'standard' | 'premium';
  status: 'published' | 'draft';
  /** The test's language: English only, English + Telugu, or Telugu only (worked out from its questions). */
  language?: TestLanguage;
  /** How many of its questions exist in each language, from the database. */
  langCounts?: Record<Lang, number>;
  featured: boolean;
  attempts: number; // popularity counter
  rating: number;
  createdAt: string;
  instructions: string[];
}

export interface Attempt {
  id: string;
  userId: string;
  testId: string;
  startedAt: string;
  submittedAt: string;
  answers: Record<string, string[]>; // questionId -> selected option ids
  marked: string[];
  timeTakenSec: number;
  autoSubmitted: boolean;
  /** Language chosen before the test. Answers are option ids, so they don't depend on it. */
  language?: Lang;
  /** The questions that were in the paper when it was taken. */
  questionIds?: string[];
  /** The marks the server gave. Editing a question later doesn't change them. */
  marks?: { score: number; maxScore: number; correct: number; incorrect: number };
  /** The questions exactly as they were in this attempt (loaded for the answer review). */
  paper?: Question[];
  /** The server's record of the started test; it is marked against those questions. */
  sittingId?: string;
}

export type QuestionOutcome = 'correct' | 'incorrect' | 'unattempted';

export interface QuestionResult {
  question: Question;
  selected: string[];
  outcome: QuestionOutcome;
  marks: number;
}

export interface Result {
  attempt: Attempt;
  test: Test;
  score: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number; // 0-100 of attempted
  percentage: number; // score / max
  percentile: number; // simulated
  perQuestion: QuestionResult[];
}

export interface Purchase {
  id: string;
  userId: string;
  testId: string;
  kind: 'test';
  amount: number;
  createdAt: string;
  transactionId: string;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet';
export type TransactionStatus = 'success' | 'failed' | 'pending';

export interface Transaction {
  id: string;
  userId: string;
  testId: string;
  amount: number;
  method: PaymentMethod;
  status: TransactionStatus;
  createdAt: string;
  reference: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  /** Days of full access after signing up. */
  trialDays: number;
  /** Price of each Premium Preparation Mock. */
  premiumMockPrice: number;
  /** Students don't see explanations for now; admins can still write them. */
  showExplanations: boolean;
  /** Every paid standard test costs this. */
  paidTestPrice: number;
  allowRegistrations: boolean;
  maintenanceMode: boolean;
  showLeaderboards: boolean;
  instagramUrl: string;
  whatsappUrl: string;
  facebookUrl: string;
}

export interface ActivityItem {
  id: string;
  kind: 'signup' | 'attempt' | 'purchase' | 'publish' | 'upload';
  text: string;
  at: string;
}

export interface MonthlyPoint { month: string; value: number }
export interface DailyPoint { day: string; free: number; paid: number }

export interface AnalyticsSnapshot {
  userGrowth: MonthlyPoint[];
  revenue: MonthlyPoint[];
  attemptsDaily: DailyPoint[];
  activeUsers: number;
}

export type TestLanguage = 'en' | 'bi' | 'te';

export interface TestFilters {
  query: string;
  /** English only, Telugu only, English + Telugu, or any. */
  language?: TestLanguage | 'all';
  categories: string[];
  difficulty: Level | 'all';
  access: 'all' | 'free' | 'paid';
  sort: 'popular' | 'newest' | 'rating' | 'price-low' | 'price-high';
}

/** Rows read from an uploaded paper, checked before saving. */
export interface ExtractedQuestion {
  number: number;
  /** The question type (from the file's type column / tag, or worked out from the question). */
  type: QuestionType;
  text: string;
  options: string[];
  /** Correct option letters: "B", or "A,C" for multiple correct. */
  answer: string;
  /** Where the answer came from: the paper itself, the separate answer sheet, a manual fix, or nowhere yet. */
  answerSource: 'paper' | 'sheet' | 'manual' | 'missing';
  explanation: string;
  /** Passage-based: the passage. Assertion and reason: the two statements. Match: the two lists. */
  passage?: string;
  assertion?: string;
  reason?: string;
  matchPairs?: MatchPair[];
  /** Image-based: the file name or link written in the paper, and the picture once attached. */
  image?: string;
  imageDataUrl?: string;
  /** Bilingual uploads: Telugu question and options, side by side with English. */
  te?: { text: string; options: string[]; passage?: string; assertion?: string; reason?: string };
  /** Draft subcategory and level for this row (default General). */
  subject?: string;
  difficulty?: Level;
  errors: string[];
  /** Already in the question bank: that question is used, not saved again. */
  saved?: { id: string };
  /** The test (or quiz) of the same kind that already has this question. */
  repeatOf?: string;
}

/** A question a student saved to revise later. */
export interface Bookmark { userId: string; questionId: string; createdAt: string }

export type ReportReason = 'wrong-answer' | 'typo' | 'translation' | 'unclear' | 'other';
/** A student's report that something is wrong with a question. */
export interface QuestionReport {
  id: string; userId: string; questionId: string; testId?: string;
  reason: ReportReason; note: string; status: 'open' | 'resolved'; createdAt: string;
}

export interface LeaderboardRow { rank: number; userId: string; name: string; city: string; percentage: number; score: number; timeTakenSec: number; you: boolean }
