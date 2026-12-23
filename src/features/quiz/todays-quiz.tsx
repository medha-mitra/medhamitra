import { useEffect, useMemo, useRef, useState } from 'react';
import { LuArrowLeft, LuArrowRight, LuCheck, LuX, LuRotateCcw, LuKeyboard, LuCrown } from 'react-icons/lu';
import { Link } from '@/app/router';
import { useDataVersion, useSession } from '@/hooks';
import { lookup, quizService, type QuizOutcome } from '@/services';
import { cn, formatDate, OPTION_LETTERS } from '@/lib/utils';
import { Bubble, Button, ButtonLink } from '@/components/ui';
import { ripple } from '@/components/ui/button';
import { useStartTest } from '@/features/examination/start-test';
import { live } from '@/services/live/sync';
import { usePrefs } from '@/lib/prefs';
import type { Lang } from '@/types';
import type { QuizItem } from '@/services/mock-quiz-service';
import { LANGS, langNameEn } from '@/lib/lang';
import { splitAnswer } from '@/services/mock-quiz-service';
import { LanguageButtons, pickLanguage } from '@/components/language-buttons';
import { ScrollRow } from '@/components/scroll-row';

/** Counts from 0 up to `to` once, for the score reveal. */
function useCountUp(to: number, ms = 700) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(to); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms); setN(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return n;
}

/** Score ring that draws itself, with a small confetti burst for a good score. */
function ScoreReveal({ score, total }: { score: number; total: number }) {
  const shown = useCountUp(score);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setDrawn(true)); return () => cancelAnimationFrame(id); }, []);
  const r = 34; const c = 2 * Math.PI * r;
  const colours = ['#4935e8', '#7657f6', '#315ae8'];
  return (
    <div className="relative h-20 w-20 shrink-0 animate-score">
      {score / total >= 0.6 && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return <span key={i} className="burst-piece" style={{ background: colours[i % 3], ['--x' as string]: `${Math.cos(a) * 64}px`, ['--y' as string]: `${Math.sin(a) * 64}px`, ['--r' as string]: `${i * 47}deg`, animationDelay: `${120 + (i % 3) * 40}ms` }} />;
          })}
        </div>
      )}
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="var(--color-marker-50)" stroke="var(--color-sunken)" strokeWidth="6" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--color-marker)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={drawn ? c * (1 - score / total) : c}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.2, 0.8, 0.2, 1)' }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-[26px] font-semibold leading-none tabular">
        {shown}<span className="text-[15px] text-ink-3">/{total}</span>
      </span>
    </div>
  );
}

const verdicts = ['Tomorrow is a new quiz.', 'A start. See the right answers below.', 'Not bad at all.', 'Good going.', 'Very good.', 'Perfect score!'];

/** What comes with the question besides its text: passage, assertion and reason, or the lists to match. */
function Extras({ item }: { item: QuizItem }) {
  const q = item.question;
  if (!q) return null;
  const te = q.text !== '' && /[\u0C00-\u0C7F]/.test(q.text);
  return <>
    {q.passage && <p className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-paper p-3.5 text-[14.5px] leading-relaxed text-ink-2">{q.passage}</p>}
    {q.assertion && <div className="mt-3 space-y-1.5 rounded-xl border border-line bg-paper p-3.5 text-[14.5px] text-ink-2"><p><b className="text-ink">{te ? 'నిశ్చితం (A)' : 'Assertion (A)'}:</b> {q.assertion}</p><p><b className="text-ink">{te ? 'కారణం (R)' : 'Reason (R)'}:</b> {q.reason}</p></div>}
    {!!q.matchPairs?.length && <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-[14.5px]">{q.matchPairs.map((p, i) => <li key={i} className="grid grid-cols-2 gap-3 px-3.5 py-2"><span className="text-ink">{p.left}</span><span className="text-ink-2">{p.right}</span></li>)}</ul>}
  </>;
}

/**
 * The day's questions, open to everyone. One question at a time; results and
 * the right answers appear in the same card after submitting. No sign-in needed.
 */
export function TodaysQuiz({ className }: { className?: string }) {
  const { user } = useSession();
  const start = useStartTest();
  useDataVersion();
  const { uiLang } = usePrefs();
  const [wanted, setLang] = useState<Lang>(uiLang === 'te' ? 'te' : 'en');
  const [categoryId, setCategoryId] = useState('all');
  // A language with nothing today is switched off, so the quiz opens in one that has questions.
  const allLangs = quizService.languageCounts();
  const lang = pickLanguage(wanted, allLangs);
  const counts = quizService.categoryCounts(lang);
  const cats = lookup.allCategories().filter((c) => counts.get(c.id) || c.id === categoryId);
  const filter = { lang, categoryId };
  // Pick again when the pool really changes (it has loaded, was added to), the filter changes or someone signs in or out.
  const poolKey = lookup.questions().filter((q) => q.quizPools?.includes('today')).map((q) => q.id).sort().join();
  const [round, setRound] = useState<{ items: QuizItem[]; answers: Record<string, string> | null }>(() => quizService.getTodaysQuiz(filter));
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [results, setResults] = useState<QuizOutcome[] | null>(null);
  const open = (r: typeof round) => { setRound(r); setIndex(0); setAnswers(r.answers ?? {}); setResults(r.answers ? quizService.grade(r.items, r.answers) : null); };
  const seen = useRef('');
  useEffect(() => {
    const key = `${lang}|${categoryId}|${user?.id}`;
    // Don't pull questions away from someone in the middle of answering.
    if (seen.current === key && Object.keys(answers).length) return;
    seen.current = key;
    open(quizService.getTodaysQuiz(filter));
  }, [poolKey, lang, categoryId, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const typedRef = useRef<HTMLInputElement>(null);
  const items = round.items;
  const item = items[Math.min(index, items.length - 1)];
  const total = items.length;
  const answered = items.filter((q) => (answers[q.id] ?? '').trim()).length;
  const cat = lookup.category(item?.categoryId ?? '');
  const locked = live.lockedPremium('today');

  // After picking an option, glide on to the next question.
  const advance = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(advance.current), []);
  const go = (i: number) => { window.clearTimeout(advance.current); setDir(i > index ? 1 : -1); setIndex(i); };
  const pick = (optionId: string) => {
    if (item.kind === 'choice' && item.multi) {
      setAnswers((a) => { const cur = splitAnswer(a[item.id]); return { ...a, [item.id]: (cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId]).join('|') }; });
      return;
    }
    setAnswers((a) => ({ ...a, [item.id]: optionId }));
    window.clearTimeout(advance.current);
    if (index < total - 1) advance.current = window.setTimeout(() => { setDir(1); setIndex((i) => Math.min(total - 1, i + 1)); }, 520);
  };
  const submit = () => {
    window.clearTimeout(advance.current);
    quizService.save(filter, answers, items);
    open(quizService.getTodaysQuiz(filter));
  };
  const retake = () => open({ items: round.items, answers: null });

  const header = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[25px] font-semibold tracking-[-0.015em] text-ink">Today’s quiz</h2>
          <p className="text-[13.5px] text-ink-2">{formatDate(new Date().toISOString(), { day: 'numeric', month: 'long' })}, {total} question{total === 1 ? '' : 's'}</p>
        </div>
        <LanguageButtons value={lang} onChange={setLang} counts={allLangs} label="Quiz language" />
      </div>
      {(cats.length > 1 || categoryId !== 'all') && (
        <ScrollRow label="Quiz categories" className="mt-3">
          {[{ id: 'all', name: 'All categories' }, ...cats].map((c) => (
            <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)}
              className={cn('whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors', categoryId === c.id ? 'bg-pen text-white' : 'bg-pen-50 text-pen-700 hover:bg-pen-100')}>{c.name}</button>
          ))}
        </ScrollRow>
      )}
      {locked > 0 && <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-marker-50 px-3 py-2 text-[13px] text-ink-2"><LuCrown className="h-4 w-4 shrink-0 text-marker-ink" />{locked} more premium question{locked === 1 ? '' : 's'} open{locked === 1 ? 's' : ''} with a free trial or any paid test.</p>}
    </>
  );

  if (!lookup.ready()) {
    return (
      <div className={cn('light-scope card-white quiz-card rounded-2xl border p-5 sm:p-6', className)} aria-busy="true">
        {header}
        <div className="mt-6 space-y-3" aria-label="Loading today’s quiz">
          {[70, 100, 100, 100, 100].map((w, i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-[#f1eefe]" style={{ width: `${w}%` }} />)}
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className={cn('light-scope card-white quiz-card rounded-2xl border p-5 sm:p-6', className)}>
        {header}
        <p role="status" className="mt-6 rounded-xl bg-paper px-4 py-6 text-center text-[14.5px] text-ink-2">
          {live.quizPoolState('today').error ? 'Today’s questions couldn’t load. Please refresh the page.'
            : `${LANGS.some((l) => quizService.done({ lang: l, categoryId: 'all' })) || user ? 'You have answered every' : 'There are no'} ${langNameEn[lang]} question${LANGS.some((l) => quizService.done({ lang: l, categoryId: 'all' })) || user ? '' : 's'} here${user ? '' : ' yet'}. Choose another category or come back tomorrow.`}
        </p>
      </div>
    );
  }

  const more = results ? quizService.added(filter) : [];
  if (results) {
    const score = results.filter((r) => r.correct).length;
    return (
      <div className={cn('light-scope card-white quiz-card rounded-2xl border p-5 sm:p-6', className)} aria-live="polite">
        {header}
        <div className="flex items-center gap-5 py-5">
          <ScoreReveal score={score} total={total} />
          <div className="animate-rise [animation-delay:250ms]">
            <p className="font-display text-[22px] font-semibold leading-tight text-ink">{verdicts[Math.round((score / total) * 5)]}</p>
            <p className="mt-1 text-[14px] text-ink-3">{user ? 'A new quiz is ready every morning.' : 'No account needed. A new quiz is ready every morning.'}</p>
          </div>
        </div>
        <ol className="space-y-2.5">
          {results.map((r, i) => (
            <li key={r.item.id} style={{ animationDelay: `${350 + i * 90}ms` }} className={cn('animate-rise rounded-lg border p-3', r.correct ? 'border-ok/30 bg-ok-50/50' : 'border-wrong/25 bg-wrong-50/50')}>
              <div className="flex items-start gap-2.5">
                <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white', r.correct ? 'bg-ok' : 'bg-wrong')}>
                  {r.correct ? <LuCheck className="h-3 w-3" strokeWidth={3} /> : <LuX className="h-3 w-3" strokeWidth={3} />}
                </span>
                <div className="min-w-0 text-[14px]">
                  <p className="whitespace-pre-line font-semibold text-ink">{i + 1}. {r.item.text}</p>
                  {r.item.image && <img src={r.item.image} alt={r.item.imageAlt ?? 'Question picture'} className="mt-2 max-h-28 rounded-lg border border-line object-contain" />}
                  <p className="mt-1 text-ink-2">
                    {r.correct ? <>Your answer: <b>{r.correctText}</b></> : <>
                      {r.answer ? <>You said <b className="text-wrong">{r.answerText}</b>. </> : 'Not answered. '}
                      Correct answer: <b className="text-ok">{r.correctText}</b>
                    </>}
                  </p>
                  {lookup.settings().showExplanations && r.item.explanation && <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{r.item.explanation}</p>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          {more.length > 0 && <Button variant="brand" onClick={() => open({ items: more, answers: null })}>Answer {more.length} new question{more.length === 1 ? '' : 's'}</Button>}
          <Button onClick={() => { const d = lookup.dailyTest(); if (d) start(d.id); }}>Try a full timed test</Button>
          <Button variant="secondary" icon={<LuRotateCcw className="h-4 w-4" />} onClick={retake}>Retake today’s quiz</Button>
          {!user && <ButtonLink to="/register" variant="ghost">Sign up to save your scores</ButtonLink>}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('light-scope card-white quiz-card rounded-2xl border p-5 sm:p-7', className)}>
      {header}
      {live.quizPoolState('today').error && !items.some((x) => x.kind === 'choice') && (
        <p role="alert" className="mt-4 rounded-lg border border-wrong/30 bg-wrong-50 px-3 py-2 text-[13px] text-ink-2">
          Today’s questions couldn’t load, so only the typed question is shown. The database replied: <span className="font-mono text-wrong">{live.quizPoolState('today').error}</span>
        </p>
      )}
      <div className="mt-5 flex items-center gap-1.5" aria-label={`Question ${index + 1} of ${total}`}>
        {items.map((q, i) => (
          <button key={q.id} onClick={() => go(i)} aria-label={`Go to question ${i + 1}`}
            className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#ECE8FB]">
            <span className={cn('absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
              i === index ? 'w-full bg-pen' : (answers[q.id] ?? '').trim() ? 'w-full bg-pen/45' : 'w-0 bg-pen')} />
          </button>
        ))}
      </div>
      <div key={item.id} className={cn('mt-4 min-h-[260px]', dir === 1 ? 'animate-slide-left' : 'animate-slide-right')}>
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="text-ink-2">Question {index + 1}</span>
          {cat && <span className="rounded-full border border-[#DCD4FF] bg-[#EDE9FF] px-2.5 py-0.5 text-[12.5px] text-pen">{cat.name}</span>}
        </p>
        <p className="mt-2 whitespace-pre-line text-[19px] font-semibold leading-snug text-ink">{item.text}</p>
        <Extras item={item} />
        {item.image && (
          <figure className="mt-3 overflow-hidden rounded-xl border border-line bg-paper">
            <img src={item.image} alt={item.imageAlt ?? 'Question picture'} className="mx-auto max-h-56 w-full object-contain" />
          </figure>
        )}
        {item.kind === 'choice' ? (
          <ul className="mt-4 space-y-2" role={item.multi ? 'group' : 'radiogroup'} aria-label="Options">
            {item.multi && <li className="text-[13.5px] font-medium text-pen-700">{lang === 'te' ? 'సరైనవన్నీ ఎంచుకోండి.' : 'Select all that apply.'}</li>}
            {item.options.map((o, i) => {
              const on = splitAnswer(answers[item.id]).includes(o.id);
              return (
                <li key={o.id} className="animate-rise" style={{ animationDelay: `${60 + i * 55}ms` }}>
                  <button role={item.multi ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => pick(o.id)} onPointerDown={(e) => ripple(e, 'var(--color-pen)')}
                    className={cn('relative flex w-full items-center gap-3.5 overflow-hidden rounded-xl border px-4 py-3 text-left text-[15.5px] font-medium transition-[border-color,background-color,box-shadow,transform] duration-200 hover:-translate-y-px active:scale-[0.98]',
                      on ? 'animate-select border-pen bg-[#EDE9FF] shadow-[0_0_0_3px_rgb(81_53_217/0.14)]' : 'border-[#E4DEFF] bg-white hover:border-pen/60 hover:bg-[#F8F7FF] hover:shadow-[0_8px_18px_-12px_rgb(81_53_217/0.45)]')}>
                    <Bubble letter={OPTION_LETTERS[i]} state={on ? 'filled' : 'empty'} size={30} className={on ? 'animate-fill' : '!border-[#D9D2FF] !text-pen'} />
                    <span className="flex-1 text-ink">{o.text}</span>
                    {on && <svg viewBox="0 0 16 16" className="h-4 w-4 text-pen" aria-hidden><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24" className="animate-draw" /></svg>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (index < total - 1) go(index + 1); else submit(); }}>
            <label htmlFor={`typed-${item.id}`} className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink-2"><LuKeyboard className="h-4 w-4 text-ink-3" />Type your answer</label>
            <input id={`typed-${item.id}`} ref={typedRef} value={answers[item.id] ?? ''} onChange={(e) => setAnswers((a) => ({ ...a, [item.id]: e.target.value }))}
              autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Your answer"
              className="h-12 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-4 focus:border-pen focus:outline-none focus:ring-3 focus:ring-pen/15" />
            <p className="mt-1.5 text-[12.5px] text-ink-3">Capital letters and small spelling slips don’t count against you.</p>
          </form>
        )}
      </div>
      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#ECE8FB] pt-4">
        <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => go(index - 1)} className="text-pen hover:bg-[#EDE9FF]" icon={<LuArrowLeft className="h-4 w-4" />}>Back</Button>
        <span className="text-[12.5px] text-ink-3 tabular">{answered} of {total} answered</span>
        {index < total - 1
          ? <Button onClick={() => go(index + 1)} className="px-6" iconRight={<LuArrowRight className="h-4 w-4" />}>Next</Button>
          : <Button size="sm" disabled={answered === 0} onClick={submit}>Submit answers</Button>}
      </div>
      <p className="mt-3 text-center text-[12px] text-ink-4">No sign-in needed. {user ? '' : <><Link to="/register" className="font-semibold text-pen hover:underline">Create an account</Link> to keep your scores.</>}</p>
    </div>
  );
}
