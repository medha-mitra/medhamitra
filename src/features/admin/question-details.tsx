import { LuCheck, LuCrown } from 'react-icons/lu';
import type { Lang, Question, QuizPool } from '@/types';
import { hasTelugu, inLanguage, isTeluguScript, LANGS, langName, localize } from '@/lib/lang';
import { hasDraftTags, levelName } from '@/lib/sections';
import { lookup } from '@/services';
import { cn, formatDate, OPTION_LETTERS } from '@/lib/utils';
import { Badge } from '@/components/ui';
import { questionTypeLabel } from '@/features/examination/question-view';

export const POOL_NAMES: Record<QuizPool, string> = { quiz: 'Regular Quiz', today: 'Today’s Quiz', kids: 'Kids Quiz' };
export const POOLS: QuizPool[] = ['quiz', 'today', 'kids'];

/** Languages a question is complete in, plus a warning when its Telugu version is unfinished. */
export function LanguageBadges({ q }: { q: Question }) {
  return <>
    {LANGS.filter((l) => inLanguage(q, l)).map((l) => <Badge key={l} tone={l === 'te' ? 'right' : 'outline'} lang={l}>{langName[l]}</Badge>)}
    {hasTelugu(q) && !inLanguage(q, 'te') && <Badge tone="wrong" title="Some options or parts have no Telugu yet, so students don’t see this question in Telugu.">Telugu incomplete</Badge>}
  </>;
}

/** Everything about a question on one card: full text, every option, the right answer, tags and explanation. */
export function QuestionDetails({ q, className }: { q: Question; className?: string }) {
  const versions: Lang[] = isTeluguScript(q.text) ? ['te'] : hasTelugu(q) ? ['en', 'te'] : ['en'];
  return (
    <div className={cn('space-y-3', className)}>
      <div className={cn('grid gap-4', versions.length > 1 && 'lg:grid-cols-2')}>
        {versions.map((l) => <Version key={l} q={localize(q, l)} lang={l} titled={versions.length > 1} />)}
      </div>
      {q.imageDataUrl && <img src={q.imageDataUrl} alt={q.imageAlt ?? 'Question picture'} className="max-h-48 rounded-lg border border-line object-contain" />}
      <p className="whitespace-pre-wrap break-words rounded-lg bg-marker-50 px-3 py-2 text-[13.5px] leading-relaxed text-ink-2"><span className="font-semibold">Explanation: </span>{q.explanation.trim() || <span className="text-ink-4">none written</span>}{q.te?.explanation?.trim() && <span className="mt-1 block" lang="te">{q.te.explanation}</span>}</p>
      <QuestionMeta q={q} />
    </div>
  );
}

function Version({ q, lang, titled }: { q: Question; lang: Lang; titled: boolean }) {
  return (
    <div className="min-w-0" lang={lang}>
      {titled && <p className="mb-1 text-[12px] font-bold text-ink-3">{langName[lang]}</p>}
      {q.passage && <p className="mb-2 whitespace-pre-wrap break-words rounded-lg border border-line bg-paper p-3 text-[13.5px] leading-relaxed text-ink-2">{q.passage}</p>}
      <p className="whitespace-pre-wrap break-words text-[15px] font-semibold leading-snug text-ink">{q.text}</p>
      {q.assertion && <p className="mt-2 text-[13.5px] text-ink-2"><b>A:</b> {q.assertion}<br /><b>R:</b> {q.reason}</p>}
      {!!q.matchPairs?.length && <ul className="mt-2 text-[13.5px] text-ink-2">{q.matchPairs.map((p, i) => <li key={i} className="grid grid-cols-2 gap-3 border-b border-line py-1"><span>{p.left}</span><span>{p.right}</span></li>)}</ul>}
      <ul className="mt-2.5 space-y-1.5">
        {q.options.map((o, i) => {
          const on = q.correct.includes(o.id);
          return (
            <li key={o.id} className={cn('flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-[14px]', on ? 'border-ok/60 bg-ok-50 font-semibold text-ink' : 'border-line text-ink-2')}>
              <span className={cn('shrink-0', on ? 'text-ok' : 'text-ink-4')}>{OPTION_LETTERS[i]}.</span><span className="min-w-0 flex-1 break-words">{o.text}</span>
              {on && <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-ok"><LuCheck className="h-3.5 w-3.5" />Correct</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function QuestionMeta({ q }: { q: Question }) {
  const tests = lookup.allTests().filter((t) => t.questionIds.includes(q.id));
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
      <Badge>{lookup.category(q.categoryId)?.name ?? 'No category'} › {q.subject}</Badge>
      <Badge tone="pen">{questionTypeLabel[q.type]}</Badge>
      <Badge tone="outline">Level: {levelName[q.difficulty]}</Badge>
      <LanguageBadges q={q} />
      {q.premium && <PremiumBadge />}
      {POOLS.filter((p) => q.quizPools?.includes(p)).map((p) => <Badge key={p} tone="marker">{POOL_NAMES[p]}</Badge>)}
      <Badge tone={hasDraftTags(q) ? 'marker' : 'right'}>{hasDraftTags(q) ? `Sorting not published (students see ${q.published.subject}, ${levelName[q.published.difficulty]})` : 'Sorting published'}</Badge>
      <span className="text-ink-4">In {tests.length} test{tests.length === 1 ? '' : 's'} · added {formatDate(q.createdAt)}</span>
    </div>
  );
}

export const PremiumBadge = () => <Badge tone="marker" className="font-bold"><LuCrown className="h-3 w-3" />Premium</Badge>;
