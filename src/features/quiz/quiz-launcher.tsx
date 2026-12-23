/**
 * The Quiz and the Kids quiz start the same way: only a big ball shows at first, with
 * "Click to see / the quiz" written in white on either side of its seam. Clicking it
 * sends the ball away and opens the self-playing quiz.
 * Quiz: a red cricket ball whose stitches run along the seam while it sways.
 * Kids quiz: a bouncing, colourful beach ball.
 */
import { useState } from 'react';
import { LuX } from 'react-icons/lu';
import { cn } from '@/lib/utils';
import { CricketBall, type BallWords } from '@/components/cricket-ball';
import { BeachBall } from '@/components/beach-ball';
import { GeneralQuiz } from './general-quiz';
import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';

const WORDS: Record<'quiz' | 'kids', Record<'en' | 'te', BallWords>> = {
  quiz: {
    en: { left: ['Click', 'to see'], right: ['the', 'quiz'], size: 5.6 },
    te: { left: ['క్విజ్', 'చూడటానికి'], right: ['క్లిక్', 'చేయండి'], size: 3.4 },
  },
  kids: {
    en: { left: ['Click', 'to play'], right: ['kids', 'quiz'], size: 5.8 },
    te: { left: ['ఆడటానికి'], right: ['క్లిక్', 'చేయండి'], size: 4.2 },
  },
};

export function QuizLauncher({ className, kids = false }: { className?: string; kids?: boolean }) {
  const t = useT();
  const { uiLang } = usePrefs();
  const [state, setState] = useState<'idle' | 'bowling' | 'open'>('idle');
  const start = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return setState('open');
    setState('bowling');
    window.setTimeout(() => setState('open'), 520);
  };

  if (state === 'open') {
    return (
      <div className={cn('relative animate-pop', className)}>
        <button onClick={() => setState('idle')} aria-label={kids ? 'Close the kids quiz' : 'Close the quiz'}
          className="absolute -top-3 -right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#16132e] shadow-lift transition-transform hover:scale-105 active:scale-95">
          <LuX className="h-4 w-4" />
        </button>
        <GeneralQuiz kids={kids} />
      </div>
    );
  }

  const words = WORDS[kids ? 'kids' : 'quiz'][uiLang === 'te' ? 'te' : 'en'];
  const label = kids ? t('Click to play the kids quiz') : t('Click to see the quiz');
  const ballSize = 'h-[240px] w-[240px] sm:h-[300px] sm:w-[300px]';

  return (
    <div className={cn('flex flex-col items-center justify-center py-10 text-center', className)}>
      <button onClick={start} disabled={state === 'bowling'} aria-label={label}
        className={cn('group relative rounded-full outline-none focus-visible:ring-4',
          kids ? 'focus-visible:ring-[#2f80ff]/50' : 'focus-visible:ring-white/60',
          state === 'bowling' && 'ball-bowl')}>
        {kids ? (
          <>
            {/* The ball bounces on a soft shadow. */}
            <span aria-hidden className="ball-shadow absolute -bottom-6 left-1/2 h-5 w-3/5 -translate-x-1/2 rounded-[50%] bg-[#0b1440] blur-[6px]" />
            <span className="relative block transition-transform duration-300 group-hover:scale-[1.04] group-active:scale-95">
              <span className="ball-bounce block"><BeachBall size={300} words={words} className={ballSize} /></span>
            </span>
          </>
        ) : (
          <>
            <span aria-hidden className="absolute inset-[-20px] rounded-full bg-white/10 ring-1 ring-white/25 transition-transform duration-500 group-hover:scale-105" />
            <span aria-hidden className="absolute inset-[-42px] rounded-full ring-1 ring-white/15 ball-pulse" />
            <span className="relative block transition-transform duration-300 group-hover:scale-[1.03] group-active:scale-95">
              <span className="ball-sway block"><CricketBall size={300} words={words} className={ballSize} /></span>
            </span>
          </>
        )}
      </button>
      <p className={cn('mt-14 max-w-xs text-[14.5px]', kids ? 'font-semibold text-[#3b3f6b]' : 'text-white/75')}>
        {kids ? t('Easy questions about animals, nature, numbers and India. No sign-in needed.') : t('A new question every 13 seconds. No sign-in needed.')}
      </p>
    </div>
  );
}
