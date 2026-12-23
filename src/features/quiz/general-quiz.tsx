/**
 * General quiz: a self-playing stream of questions. Only the question is shown
 * (no options) for 10 seconds while the ball counts down; then the answer
 * appears in big letters, and 3 seconds later the next question slides in.
 * Visitors can pause, go back or skip. It only runs while it's on screen, and pauses when the tab is
 * hidden. No sign-in needed and nothing is saved.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCheck, LuChevronLeft, LuChevronRight, LuPause, LuPlay } from 'react-icons/lu';
import { GENERAL, type Lang, type Question } from '@/types';
import { LanguageButtons, pickLanguage } from '@/components/language-buttons';
import { ScrollRow } from '@/components/scroll-row';
import { lookup } from '@/services';
import { cn, OPTION_LETTERS } from '@/lib/utils';
import { useT } from '@/lib/i18n';
import { CricketBall } from '@/components/cricket-ball';
import { BeachBall } from '@/components/beach-ball';
import { KIDS_CATEGORY_ID } from '@/data/defaults';
import { inLanguage, isTeluguScript, langCounts, localize } from '@/lib/lang';
import { usePrefs } from '@/lib/prefs';
import { useDataVersion, useSession } from '@/hooks';
import { live } from '@/services/live/sync';
import { Link } from '@/app/router';

/** Topic chip colours in the Kids quiz, matching the beach ball. */
const KIDS_COLOURS = ['#ff4d5e', '#2f80ff', '#16b364', '#a855f7', '#ff8a1f', '#e0457b', '#0ea5b7'];

const ASK_MS = 10_000;
const REVEAL_MS = 3_000;
const TICK = 100;

/** Kids quiz questions without one of the Kids topics go under General. */
const kidsTopic = (q: Question) => {
  const subs = lookup.category(KIDS_CATEGORY_ID)?.subcategories ?? [];
  return subs.some((s) => s.name === q.published.subject) ? q.published.subject : GENERAL;
};

/** The quiz's questions in one subject (or topic) and one language. Every question type can play. */
function matching(filter: string, kids: boolean, lang?: Lang): Question[] {
  return lookup.questions().filter((q) => q.correct.length > 0 && (!lang || inLanguage(q, lang))
    && (kids
      // Kids quiz: the questions admins put in the Kids quiz; the tabs are its topics, General included.
      ? q.quizPools?.includes('kids') && (filter === 'all' || kidsTopic(q) === filter)
      // Quiz: the questions admins put in the Regular Quiz.
      : q.quizPools?.includes('quiz') && (filter === 'all' || q.categoryId === filter)));
}

/** Up to 12 of them, in a fresh order on every visit. */
function shuffled(list: Question[]): Question[] {
  const qs = [...list];
  for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
  return qs.slice(0, 12);
}

/** The quiz clock: a spinning cricket ball with the seconds left beside it. */
function Countdown({ msLeft, revealed, paused, kids }: { msLeft: number; revealed: boolean; paused: boolean; kids?: boolean }) {
  const secs = Math.ceil(msLeft / 1000);
  return (
    <div className="flex shrink-0 items-center gap-2.5" aria-hidden>
      <span className="relative">
        {kids ? <BeachBall size={46} spinning={!revealed && !paused} /> : <CricketBall size={46} spinning={!revealed && !paused} />}
        {revealed && <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-ok text-white ring-2 ring-white"><LuCheck className="h-3 w-3" /></span>}
      </span>
      {!revealed && (
        <span className={cn('w-8 font-display text-[24px] font-semibold leading-none tabular', secs <= 3 ? 'text-wrong' : 'text-ink')}>{secs}<span className="text-[13px] font-medium text-ink-3">s</span></span>
      )}
    </div>
  );
}

export function GeneralQuiz({ className, kids = false }: { className?: string; kids?: boolean }) {
  const t = useT();
  const { uiLang } = usePrefs();
  const cats = lookup.allCategories();
  const { user } = useSession();
  const [cat, setCat] = useState('all');
  // Re-check when the data arrives from the database (the quiz may open before it has loaded),
  // but only reshuffle when the set of questions itself changes.
  useDataVersion();
  const poolName = kids ? 'kids' : 'quiz';
  const poolState = live.quizPoolState(poolName);
  // English / Telugu switch at the top right of the card (starts in the site's language).
  const [wanted, setViewLang] = useState<Lang>(uiLang === 'te' ? 'te' : 'en');
  useEffect(() => setViewLang(uiLang === 'te' ? 'te' : 'en'), [uiLang]);
  const counts = langCounts(matching('all', kids));
  const viewLang = pickLanguage(wanted, counts);
  const locked = live.lockedPremium(poolName);
  const found = matching(cat, kids, viewLang);
  const foundKey = found.map((x) => x.id).join(',');
  const questions = useMemo(() => shuffled(found), [foundKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'reveal'>('ask');
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(true);
  const box = useRef<HTMLDivElement>(null);

  const raw = questions[index % Math.max(1, questions.length)];
  const q = raw ? localize(raw, viewLang) : raw;
  const running = !paused && inView && visible && !!q;
  // Longer to read: a passage, two lists or an assertion gets twice the time.
  const askMs = q && (q.passage || q.assertion || q.matchPairs?.length) ? ASK_MS * 2 : ASK_MS;
  const phaseMs = phase === 'ask' ? askMs : REVEAL_MS;

  // Only play while on screen and while the tab is visible. Re-attached when the questions arrive,
  // because the card (and so `box`) only exists once there is a question to show.
  const hasQuestion = !!q;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
  }, [hasQuestion]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsed((e) => e + TICK), TICK);
    return () => window.clearInterval(id);
  }, [running]);

  const goTo = (i: number) => { setIndex((i + questions.length) % questions.length); setPhase('ask'); setElapsed(0); };

  useEffect(() => {
    if (elapsed < phaseMs) return;
    if (phase === 'ask') { setPhase('reveal'); setElapsed(0); }
    else goTo(index + 1);
  }, [elapsed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setIndex(0); setPhase('ask'); setElapsed(0); }, [cat, viewLang]);
  // A subject with nothing in the newly chosen language: back to all subjects.
  useEffect(() => { if (cat !== 'all' && !found.length) setCat('all'); }, [cat, found.length]);

  if (!q) {
    // No question to show: say why, in the quiz's own card, instead of an empty space.
    const quizName = kids ? 'Kids quiz' : 'Quiz';
    const isAdmin = user?.role === 'admin';
    return (
      <div className={cn('light-scope card-white overflow-hidden border', kids ? 'kids-card rounded-[28px]' : 'glow-frame rounded-2xl border-line', className)}>
        <div className="flex items-start gap-4 p-6 sm:p-8" role={poolState.error ? 'alert' : 'status'} aria-live="polite">
          <span className="shrink-0">{kids ? <BeachBall size={46} spinning={!poolState.loaded} /> : <CricketBall size={46} spinning={!poolState.loaded} />}</span>
          <div className="min-w-0 text-[15px] leading-relaxed text-ink-2">
            {!poolState.loaded ? (
              <p className="font-semibold text-ink">{t('Loading the questions…')}</p>
            ) : poolState.error ? (
              <>
                <p className="font-semibold text-ink">The {quizName} couldn’t load its questions.</p>
                <p className="mt-1">The database replied: <span className="font-mono text-[13px] text-wrong">{poolState.error}</span></p>
                {isAdmin && <p className="mt-2 text-[14px] text-ink-3">To fix it, run <span className="font-mono text-[13px]">supabase/migrations/0013_quiz_pools.sql</span> in the Supabase SQL Editor, then reload this page.</p>}
              </>
            ) : (
              <>
                <p className="font-semibold text-ink">No questions have been added to the {quizName} yet.</p>
                <p className="mt-1">{locked > 0 ? `${locked} premium question${locked === 1 ? '' : 's'} open${locked === 1 ? 's' : ''} with a free trial or any paid test.` : 'An administrator needs to add questions to it. Please check back soon.'}</p>
                {isAdmin && (
                  <p className="mt-2 text-[14px] text-ink-3">
                    Add them in <Link to="/admin/upload" className="font-semibold text-pen hover:underline">Upload papers</Link> (choose {quizName}),
                    or tick “{kids ? 'Kids Quiz' : 'Regular Quiz'}” beside a question in the question bank.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
  const revealed = phase === 'reveal';
  const answer = q.options.filter((o) => q.correct.includes(o.id)).map((o) => o.text).join(', ');
  const category = lookup.category(q.categoryId);
  const usable = kids
    ? [GENERAL, ...(lookup.category(KIDS_CATEGORY_ID)?.subcategories ?? []).map((s) => s.name)]
        .filter((name) => matching(name, true, viewLang).length)
        .map((name) => ({ id: name, name }))
    : cats.filter((c) => matching(c.id, false, viewLang).length);
  const topicName = kids ? kidsTopic(q) : category?.name;

  return (
    <div ref={box} className={cn('light-scope card-white overflow-hidden border', kids ? 'kids-card rounded-[28px]' : 'glow-frame rounded-2xl border-line', className)}>
      <ScrollRow label={kids ? 'Kids quiz topics' : 'Quiz subjects'} className={cn('border-b px-4 py-2 sm:px-6', kids ? 'border-[#ffe3a3] bg-[#fff8e6]' : 'border-line bg-paper')}>
        {[{ id: 'all', name: kids ? 'All topics' : 'All subjects' }, ...usable].map((c, i) => (
          <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}
            className={cn('shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors',
              kids
                ? cat === c.id ? 'text-white shadow-[0_6px_14px_-8px_rgb(0_0_0/0.5)]' : 'bg-white text-[#2b2f5c] ring-1 ring-[#f1dca8] hover:bg-[#fff1cc]'
                : cat === c.id ? 'bg-[linear-gradient(135deg,#4935e8_0%,#4935e8_35%,#7657f6_100%)] text-white shadow-[0_6px_16px_-8px_var(--btn-glow)]' : 'bg-pen-50 text-pen-700 hover:bg-pen-100')}
            style={kids && cat === c.id ? { background: KIDS_COLOURS[i % KIDS_COLOURS.length] } : undefined}>
            {t(c.name)}
          </button>
        ))}
      </ScrollRow>

      <div className="p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <Countdown msLeft={Math.max(0, phaseMs - elapsed)} revealed={revealed} paused={paused || !inView} kids={kids} />
          <div className="min-w-0 flex-1">
            <LanguageButtons value={viewLang} onChange={setViewLang} counts={counts} label="Quiz language" className="float-right mb-1 ml-3" />
            <p className="text-[13px] text-ink-3">
              Question {index + 1} of {questions.length}{topicName && <> · <span className={cn('font-semibold', kids ? 'text-[#e0457b]' : 'text-royal')}>{t(topicName)}</span></>}
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-ink-3" aria-live="polite">
              {paused ? 'Paused' : revealed ? 'Next question in a moment…' : `Think of your answer. It appears in ${askMs / 1000} seconds.`}
            </p>
          </div>
        </div>

        <div key={`${cat}-${index}`} className="slide-in mt-5">
          <h3 lang={isTeluguScript(q.text) ? 'te' : undefined} className={cn('whitespace-pre-line font-bold leading-snug text-ink', kids ? 'text-[21px] sm:text-[24px]' : 'text-[19px] sm:text-[21px]')}>{q.text}</h3>
          {q.passage && <p className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-paper p-3.5 text-[15px] leading-relaxed text-ink-2">{q.passage}</p>}
          {q.assertion && <p className="mt-3 rounded-xl border border-line bg-paper p-3.5 text-[15px] leading-relaxed text-ink-2"><b>A:</b> {q.assertion}<br /><b>R:</b> {q.reason}</p>}
          {!!q.matchPairs?.length && <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-[15px]">{q.matchPairs.map((p, i) => <li key={i} className="grid grid-cols-2 gap-3 px-3.5 py-2"><span>{p.left}</span><span>{p.right}</span></li>)}</ul>}
          {(q.type === 'multiple' || q.type === 'assertion' || q.type === 'match') && q.options.length > 1 && <ul className="mt-3 grid gap-1.5 text-[15px] text-ink-2 sm:grid-cols-2">{q.options.map((o, i) => <li key={o.id}><b className="text-ink">{OPTION_LETTERS[i]}.</b> {o.text}</li>)}</ul>}
          {q.imageDataUrl && (
            <figure className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper">
              <img src={q.imageDataUrl} alt={q.imageAlt ?? 'Question picture'} className="mx-auto max-h-60 w-full object-contain" />
            </figure>
          )}
          {/* No options: the answer appears on its own, in big letters, when time is up. */}
          <div className="mt-5 flex min-h-[132px] items-center justify-center rounded-2xl border-2 border-dashed border-line px-4 py-6 text-center transition-colors sm:min-h-[150px]"
            style={revealed ? { borderStyle: 'solid', borderColor: 'var(--color-ok)', background: 'var(--color-ok-50)' } : undefined}>
            {revealed ? (
              <div className="animate-pop" role="status">
                <p className="text-[13px] font-bold uppercase tracking-[0.12em] text-ok">{t('Answer')}</p>
                <p lang={isTeluguScript(answer) ? 'te' : undefined} className={cn('mt-1.5 font-display font-bold leading-tight text-ink', answer.length > 40 ? 'text-[22px] sm:text-[28px]' : 'text-[34px] sm:text-[46px]')}>{answer}</p>
              </div>
            ) : (
              <p className="text-[15px] font-medium text-ink-3">{askMs === ASK_MS ? t('Think of your answer: it appears in 10 seconds, in big letters') : 'Think of your answer'}</p>
            )}
          </div>
        </div>

        {locked > 0 && <p className="mt-4 rounded-lg bg-marker-50 px-3 py-2 text-[13px] text-ink-2">{locked} more premium question{locked === 1 ? '' : 's'} open{locked === 1 ? 's' : ''} with a free trial or any paid test.</p>}
        {/* Progress through the current step: thin bar under the question. */}
        <div className="mt-6 h-1 overflow-hidden rounded-full bg-sunken" aria-hidden>
          <div className={cn('h-full rounded-full', revealed ? 'bg-ok' : kids ? 'bg-[#ffb020]' : 'bg-royal')} style={{ width: `${Math.min(100, (elapsed / phaseMs) * 100)}%`, transition: `width ${TICK}ms linear` }} />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={() => goTo(index - 1)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-[14px] font-semibold text-ink-2 hover:bg-sunken" aria-label="Previous question">
            <LuChevronLeft className="h-4 w-4" />Previous
          </button>
          <button onClick={() => setPaused((p) => !p)} aria-pressed={paused}
            className={cn('inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-semibold text-white transition-transform active:scale-95',
              kids ? 'bg-[linear-gradient(135deg,#ff4d5e,#ff8a1f)] shadow-[0_8px_20px_-8px_rgb(255_77_94/0.7)]' : 'bg-[linear-gradient(135deg,#4935e8_0%,#4935e8_35%,#7657f6_100%)] shadow-[0_8px_20px_-8px_var(--btn-glow)]')}>
            {paused ? <><LuPlay className="h-4 w-4" />Play</> : <><LuPause className="h-4 w-4" />Pause</>}
          </button>
          <button onClick={() => (revealed ? goTo(index + 1) : (setPhase('reveal'), setElapsed(0)))} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-[14px] font-semibold text-ink-2 hover:bg-sunken">
            {revealed ? 'Next' : 'Show answer'}<LuChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
