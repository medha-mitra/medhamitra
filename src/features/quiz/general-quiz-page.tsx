import { PageContainer } from '@/components/layout/site-layout';
import { useT } from '@/lib/i18n';
import { QuizLauncher } from './quiz-launcher';

/** /play: the Quiz on the same night-indigo band as on the home page. */
export function GeneralQuizPage() {
  const t = useT();
  return (
    <div className="quiz-band">
      <PageContainer className="py-12 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-center font-display text-[36px] font-semibold leading-tight tracking-[-0.015em] text-white sm:text-[46px]">{t('Quiz')}</h1>
          <p className="mx-auto mt-3 max-w-lg text-center text-[16px] leading-relaxed text-white/80">{t('A question every few seconds from all ten subjects. The answer appears after 10 seconds, and 3 seconds later the next question slides in.')}</p>
          <QuizLauncher className="mt-12" />
        </div>
      </PageContainer>
    </div>
  );
}

/** /kids: the Kids quiz on its sunny band. */
export function KidsQuizPage() {
  const t = useT();
  return (
    <div className="kids-band relative overflow-hidden">
      <span aria-hidden className="kids-cloud left-[6%] top-10 h-10 w-28" />
      <span aria-hidden className="kids-cloud right-[8%] top-28 h-8 w-20" />
      <PageContainer className="relative py-12 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <h1 className="kids-title text-center text-[36px] font-extrabold leading-tight tracking-[-0.01em] text-[#1d2150] sm:text-[46px]">{t('Kids quiz')}</h1>
          <p className="mx-auto mt-3 max-w-lg text-center text-[16px] leading-relaxed text-[#3b3f6b]">{t('A fun quiz for children and young students: animals, nature, numbers, our body and India. Each answer pops up in big letters after 10 seconds.')}</p>
          <QuizLauncher kids className="mt-12" />
        </div>
      </PageContainer>
    </div>
  );
}
