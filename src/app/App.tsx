import { useEffect, type ReactNode } from 'react';
import { LuShieldOff, LuWrench } from 'react-icons/lu';
import { matchPath, navigate, setReturnTo, usePath } from './router';
import { useSession } from '@/hooks';
import { lookup } from '@/services';
import type { Role } from '@/types';
import { ToastProvider, EmptyState, ButtonLink } from '@/components/ui';
import { SiteLayout, PageContainer } from '@/components/layout/site-layout';
import { AdminLayout } from '@/components/layout/admin-layout';
import { AuthModalProvider } from '@/features/auth/auth-modal';
import { StartTestProvider } from '@/features/examination/start-test';
import { CommandPaletteProvider } from '@/components/layout/command-palette';

import { HomePage } from '@/features/public/home-page';
import { ExplorePage } from '@/features/public/explore-page';
import { CategoriesPage } from '@/features/public/categories-page';
import { CategoryPage } from '@/features/public/category-page';
import { TestDetailsPage } from '@/features/public/test-details-page';
import { AboutPage } from '@/features/public/about-page';
import { QuizPage } from '@/features/quiz/quiz-page';
import { LoginPage, RegisterPage, ForgotPasswordPage, NewPasswordPage } from '@/features/auth/auth-pages';
import { DashboardPage } from '@/features/student/dashboard-page';
import { MyTestsPage } from '@/features/student/my-tests-page';
import { ResultsListPage } from '@/features/results/results-list-page';
import { ProfilePage } from '@/features/student/profile-page';
import { RevisionPage } from '@/features/study/revision-page';
import { GeneralQuizPage, KidsQuizPage } from '@/features/quiz/general-quiz-page';
import { AdminReportsPage } from '@/features/admin/reports-page';
import { ExamPage } from '@/features/examination/exam-page';
import { ResultPage } from '@/features/results/result-page';
import { CheckoutPage } from '@/features/payments/checkout-page';
import { AdminOverviewPage } from '@/features/admin/overview-page';
import { AdminCategoriesPage } from '@/features/admin/categories-page';
import { AdminTestsPage } from '@/features/admin/tests-page';
import { AdminTestEditorPage } from '@/features/admin/test-editor-page';
import { AdminTestPreviewPage } from '@/features/admin/test-preview-page';
import { AdminQuestionBankPage } from '@/features/admin/question-bank-page';
import { AdminBulkUploadPage } from '@/features/admin/bulk-upload-page';
import { AdminUsersPage } from '@/features/admin/users-page';
import { AdminPaymentsPage } from '@/features/admin/payments-page';
import { AdminAnalyticsPage } from '@/features/admin/analytics-page';
import { AdminSettingsPage } from '@/features/admin/settings-page';

type Shell = 'site' | 'bare' | 'admin';
interface RouteDef { path: string; shell: Shell; role?: Role; render: (p: Record<string, string>) => ReactNode }

/** Route table. Each entry maps to a Next.js app/ route in Phase 2 (see README). */
const routes: RouteDef[] = [
  { path: '/', shell: 'site', render: () => <HomePage /> },
  { path: '/explore', shell: 'site', render: () => <ExplorePage /> },
  { path: '/categories', shell: 'site', render: () => <CategoriesPage /> },
  { path: '/categories/:id', shell: 'site', render: (p) => <CategoryPage id={p.id} /> },
  { path: '/about', shell: 'site', render: () => <AboutPage /> },
  { path: '/quiz', shell: 'site', render: () => <QuizPage /> },
  { path: '/tests/:id', shell: 'site', render: (p) => <TestDetailsPage id={p.id} /> },
  { path: '/login', shell: 'bare', render: () => <LoginPage /> },
  { path: '/register', shell: 'bare', render: () => <RegisterPage /> },
  { path: '/forgot', shell: 'bare', render: () => <ForgotPasswordPage /> },
  { path: '/password', shell: 'bare', render: () => <NewPasswordPage /> },

  { path: '/dashboard', shell: 'site', role: 'student', render: () => <DashboardPage /> },
  { path: '/mytests', shell: 'site', role: 'student', render: () => <MyTestsPage /> },
  { path: '/results', shell: 'site', role: 'student', render: () => <ResultsListPage /> },
  { path: '/results/:id', shell: 'site', role: 'student', render: (p) => <ResultPage attemptId={p.id} /> },
  { path: '/profile', shell: 'site', role: 'student', render: () => <ProfilePage /> },
  { path: '/play', shell: 'site', render: () => <GeneralQuizPage /> },
  { path: '/kids', shell: 'site', render: () => <KidsQuizPage /> },
  { path: '/revision', shell: 'site', role: 'student', render: () => <RevisionPage /> },
  { path: '/checkout/:testId', shell: 'bare', role: 'student', render: (p) => <CheckoutPage testId={p.testId} /> },
  { path: '/exam/:id', shell: 'bare', role: 'student', render: (p) => <ExamPage testId={p.id} /> },

  { path: '/admin', shell: 'admin', role: 'admin', render: () => <AdminOverviewPage /> },
  { path: '/admin/categories', shell: 'admin', role: 'admin', render: () => <AdminCategoriesPage /> },
  { path: '/admin/tests', shell: 'admin', role: 'admin', render: () => <AdminTestsPage /> },
  { path: '/admin/tests/new', shell: 'admin', role: 'admin', render: () => <AdminTestEditorPage /> },
  { path: '/admin/tests/:id/edit', shell: 'admin', role: 'admin', render: (p) => <AdminTestEditorPage id={p.id} /> },
  { path: '/admin/tests/:id/preview', shell: 'admin', role: 'admin', render: (p) => <AdminTestPreviewPage id={p.id} /> },
  { path: '/admin/questions', shell: 'admin', role: 'admin', render: () => <AdminQuestionBankPage /> },
  { path: '/admin/questions/:cat', shell: 'admin', role: 'admin', render: (p) => <AdminQuestionBankPage categoryId={p.cat} /> },
  { path: '/admin/questions/:cat/:sub', shell: 'admin', role: 'admin', render: (p) => <AdminQuestionBankPage categoryId={p.cat} subject={p.sub} /> },
  { path: '/admin/upload', shell: 'admin', role: 'admin', render: () => <AdminBulkUploadPage /> },
  { path: '/admin/users', shell: 'admin', role: 'admin', render: () => <AdminUsersPage /> },
  { path: '/admin/payments', shell: 'admin', role: 'admin', render: () => <AdminPaymentsPage /> },
  { path: '/admin/analytics', shell: 'admin', role: 'admin', render: () => <AdminAnalyticsPage /> },
  { path: '/admin/reports', shell: 'admin', role: 'admin', render: () => <AdminReportsPage /> },
  { path: '/admin/settings', shell: 'admin', role: 'admin', render: () => <AdminSettingsPage /> },
];

function RedirectToLogin({ path }: { path: string }) {
  useEffect(() => { setReturnTo(path); navigate('/login', { replace: true }); }, [path]);
  return null;
}

function WrongRole({ need }: { need: Role }) {
  return (
    <PageContainer className="py-20">
      <EmptyState icon={<LuShieldOff className="h-5 w-5" />}
        title={need === 'admin' ? 'This area is for administrators' : 'This page is for student accounts'}
        description={need === 'admin' ? 'Log in with an administrator account to open the admin portal.' : 'You’re signed in as an administrator. Log in with a student account to attempt tests.'}
        action={<ButtonLink to={need === 'admin' ? '/' : '/admin'} variant="secondary">{need === 'admin' ? 'Back to home' : 'Go to admin portal'}</ButtonLink>} />
    </PageContainer>
  );
}

function NotFound() {
  return (
    <PageContainer className="py-24">
      <EmptyState title="We couldn’t find that page" description="The link may be out of date. Head back to explore tests."
        action={<ButtonLink to="/explore">Explore tests</ButtonLink>} />
    </PageContainer>
  );
}

const titles: Record<string, string> = {
  '/': 'Practise like it’s exam day', '/explore': 'Explore tests', '/categories': 'Categories', '/categories/:id': 'Category', '/about': 'About', '/quiz': 'Today’s quiz', '/kids': 'Kids quiz',
  '/tests/:id': 'Test details', '/login': 'Log in', '/register': 'Create account', '/forgot': 'Reset password', '/password': 'New password', '/dashboard': 'Dashboard',
  '/mytests': 'My tests', '/results': 'Results', '/results/:id': 'Your result', '/profile': 'Profile', '/revision': 'Revision', '/play': 'Quiz', '/admin/reports': 'Question reports', '/checkout/:testId': 'Checkout',
  '/exam/:id': 'Exam in progress', '/admin': 'Admin overview', '/admin/categories': 'Admin categories',
  '/admin/tests': 'Admin tests', '/admin/tests/new': 'New test', '/admin/tests/:id/edit': 'Edit test', '/admin/tests/:id/preview': 'Preview test',
  '/admin/questions': 'Question bank', '/admin/questions/:cat': 'Question bank', '/admin/questions/:cat/:sub': 'Question bank', '/admin/upload': 'Upload question papers', '/admin/users': 'Users',
  '/admin/payments': 'Payments', '/admin/analytics': 'Analytics', '/admin/settings': 'Settings',
};

/** Keeps the browser tab title meaningful, including the test or category name where there is one. */
function useDocumentTitle(pattern: string | undefined, params: Record<string, string>) {
  useEffect(() => {
    let name = pattern ? titles[pattern] : 'Page not found';
    if (pattern === '/categories/:id') name = lookup.category(params.id)?.name ?? name;
    if (pattern === '/tests/:id' || pattern === '/exam/:id') name = lookup.test(params.id)?.title ?? name;
    const site = lookup.settings().platformName?.trim();
    document.title = `${name} | ${!site || site === 'Medha Mitra' ? 'Medha Mitra (from GK Khazana by Siddhanthi)' : site}`;
  }, [pattern, params.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Router() {
  const path = usePath();
  const { user } = useSession();
  let found: { route: RouteDef; params: Record<string, string> } | null = null;
  for (const route of routes) { const params = matchPath(route.path, path); if (params) { found = { route, params }; break; } }
  useDocumentTitle(found?.route.path, found?.params ?? {});
  let match: { route: RouteDef; params: Record<string, string> } | null = null;
  for (const route of routes) {
    const params = matchPath(route.path, path);
    if (params) { match = { route, params }; break; }
  }
  if (!match) return <SiteLayout><NotFound /></SiteLayout>;
  const { route, params } = match;

  // Admin > Settings > Maintenance mode: everyone except admins sees a short "back soon" page
  // (the log-in pages stay open so an admin can still sign in).
  if (lookup.settings().maintenanceMode && user?.role !== 'admin' && !['/login', '/password', '/forgot-password'].includes(path)) {
    return <SiteLayout><Maintenance /></SiteLayout>;
  }

  if (route.role && !user) return <RedirectToLogin path={path} />;
  // Administrators can also open every student page (dashboard, tests, results…) to see the site as students do.
  if (route.role && user && user.role !== route.role && !(route.role === 'student' && user.role === 'admin')) return <SiteLayout><WrongRole need={route.role} /></SiteLayout>;

  const page = route.render(params);
  if (route.shell === 'admin') return <AdminLayout>{page}</AdminLayout>;
  if (route.shell === 'bare') return <div key={path} className="animate-enter">{page}</div>;
  return <SiteLayout>{page}</SiteLayout>;
}

function Maintenance() {
  const s = lookup.settings();
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pen-50 text-pen" aria-hidden><LuWrench className="h-7 w-7" /></span>
      <h1 className="mt-6 font-display text-[34px] font-semibold leading-tight text-ink">We’ll be back soon</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{s.platformName || 'Medha Mitra'} is getting an update. Please check again in a little while.</p>
      {s.supportEmail && <p className="mt-4 text-[14.5px] text-ink-3">Need help? <a className="font-semibold text-pen hover:underline" href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></p>}
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AuthModalProvider>
        <StartTestProvider>
          <CommandPaletteProvider>
            <Router />
          </CommandPaletteProvider>
        </StartTestProvider>
      </AuthModalProvider>
    </ToastProvider>
  );
}
