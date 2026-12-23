import { LuClock, LuKeyboard, LuListChecks, LuUserCheck } from 'react-icons/lu';
import { PageHeader, ButtonLink } from '@/components/ui';
import { PageContainer } from '@/components/layout/site-layout';
import { TodaysQuiz } from './todays-quiz';

export function QuizPage() {
  const facts = [
    { icon: LuListChecks, title: 'New questions first', text: 'Questions added today come first, then a daily mix from different subjects. Choose a language, and a category if you like.' },
    { icon: LuClock, title: 'About three minutes', text: 'No timer. Take as long as you like and change answers before you submit.' },
    { icon: LuKeyboard, title: 'Typed answers are forgiving', text: 'Capital letters and small spelling slips are accepted.' },
    { icon: LuUserCheck, title: 'No sign-in needed', text: 'Your result shows right here. Sign up if you want to keep your scores.' },
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: 'Home', to: '/' }, { label: 'Today’s quiz' }]} title="Today’s quiz"
        description="A fresh quiz every morning, open to everyone. Answer, submit and see the right answers straight away." />
      <PageContainer className="grid grid-cols-1 gap-10 py-10 sm:py-14 lg:grid-cols-[1.15fr_1fr] [&>*]:min-w-0">
        <TodaysQuiz />
        <aside className="space-y-6">
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {facts.map(({ icon: I, title, text }) => (
              <li key={title} className="flex gap-3.5 p-4">
                <I className="mt-0.5 h-5 w-5 shrink-0 text-pen" />
                <div><p className="font-semibold text-ink">{title}</p><p className="mt-0.5 text-[14px] leading-relaxed text-ink-3">{text}</p></div>
              </li>
            ))}
          </ul>
          <div className="bg-hero rounded-xl p-6 text-white">
            <p className="font-display text-[22px] font-semibold">Want the real thing?</p>
            <p className="mt-1.5 text-[14.5px] text-white/70">Twenty-question timed tests with a question palette and full analysis.</p>
            <ButtonLink to="/explore" variant="onDark" className="mt-4">Explore timed tests</ButtonLink>
          </div>
        </aside>
      </PageContainer>
    </>
  );
}
