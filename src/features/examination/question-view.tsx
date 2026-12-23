/** Question rendering shared by the exam, result review, admin preview and question bank. */
import { LuCheck, LuX } from 'react-icons/lu';
import type { Lang, Question } from '@/types';
import { cn, OPTION_LETTERS } from '@/lib/utils';
import { localize, hasTelugu, isTeluguScript } from '@/lib/lang';
import { Bubble } from '@/components/ui';
import { ripple } from '@/components/ui/button';

export const questionTypeLabel: Record<Question['type'], string> = {
  single: 'Single answer', multiple: 'Multiple correct', truefalse: 'True or false', image: 'Image-based',
  passage: 'Passage-based', assertion: 'Assertion and reason', match: 'Match the following',
};

export function QuestionStem({ question, compact = false, lang = 'en' }: { question: Question; compact?: boolean; lang?: Lang }) {
  const q = localize(question, lang);
  const te = (lang === 'te' && hasTelugu(question)) || isTeluguScript(q.text);
  return (
    <div className="space-y-4" lang={te ? 'te' : 'en'}>
      {q.passage && (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-line bg-paper p-4 scrollbar-thin">
          <p className="mb-1.5 text-[12.5px] font-medium text-ink-3">Read the passage</p>
          <p data-q-body className="text-[15px] leading-[1.7] text-ink-2">{q.passage}</p>
        </div>
      )}
      <p data-q-text className={cn('whitespace-pre-line font-display font-bold leading-snug tracking-[-0.01em] text-ink', compact ? 'text-[17px]' : 'text-[20px] sm:text-[22px]')}>{q.text}</p>
      {q.imageDataUrl && (
        <figure className="overflow-hidden rounded-lg border border-line bg-paper">
          <img src={q.imageDataUrl} alt={q.imageAlt ?? 'Question illustration'} className="mx-auto max-h-64 w-full object-contain" />
        </figure>
      )}
      {q.assertion && (
        <div data-q-body className="space-y-2 rounded-lg border border-line bg-paper p-4 text-[15px] leading-relaxed">
          <p><span className="mr-2 font-semibold text-ink">{te ? 'నిశ్చితం (A)' : 'Assertion (A)'}</span><span className="text-ink-2">{q.assertion}</span></p>
          <p><span className="mr-2 font-semibold text-ink">{te ? 'కారణం (R)' : 'Reason (R)'}</span><span className="text-ink-2">{q.reason}</span></p>
        </div>
      )}
      {q.matchPairs && (
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full text-left text-[14.5px]">
            <thead className="bg-paper text-[12.5px] text-ink-3"><tr><th className="px-3 py-2 font-medium">{te ? 'జాబితా I' : 'List I'}</th><th className="px-3 py-2 font-medium">{te ? 'జాబితా II' : 'List II'}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {q.matchPairs.map((p) => <tr key={p.left}><td className="px-3 py-2 text-ink">{p.left}</td><td className="px-3 py-2 text-ink-2">{p.right}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
      {q.type === 'multiple' && <p className="text-[13.5px] font-medium text-pen-700">Select all that apply.</p>}
    </div>
  );
}

export function OptionList({ question: original, selected, onToggle, mode = 'answer', lang = 'en', readOnly = false }: {
  question: Question; selected: string[]; onToggle?: (optionId: string) => void; mode?: 'answer' | 'review' | 'preview'; lang?: Lang;
  /** Answer mode, but locked (e.g. during a language quick view). */
  readOnly?: boolean;
}) {
  const question = localize(original, lang);
  const multi = question.type === 'multiple';
  return (
    <ul data-options data-short={question.options.length >= 2 && question.options.every((o) => o.text.length <= 42) ? '' : undefined}
      className="space-y-2.5" role={mode === 'answer' ? (multi ? 'group' : 'radiogroup') : 'list'} aria-label="Answer options" lang={(lang === 'te' && hasTelugu(original)) || isTeluguScript(question.options[0]?.text) ? 'te' : 'en'}>
      {question.options.map((o, i) => {
        const isSel = selected.includes(o.id);
        const isCorrect = question.correct.includes(o.id);
        let state: 'empty' | 'filled' | 'correct' | 'wrong' | 'missed' = isSel ? 'filled' : 'empty';
        let row = isSel ? 'border-violet bg-pen-50 ring-1 ring-violet shadow-[0_0_0_4px_var(--frame-line),0_10px_28px_-14px_var(--frame-blue)]' : 'border-line bg-surface hover:border-pen/50 hover:shadow-[0_8px_22px_-14px_var(--frame-blue)]';
        let tag: React.ReactNode = null;
        if (mode !== 'answer') {
          row = 'border-line bg-surface';
          if (isCorrect && (isSel || mode === 'preview')) { state = 'correct'; row = 'border-ok/50 bg-ok-50'; }
          else if (isCorrect) { state = 'missed'; row = 'border-ok/40 border-dashed bg-surface'; }
          else if (isSel) { state = 'wrong'; row = 'border-wrong/50 bg-wrong-50'; }
          if (mode === 'review') {
            if (isSel && isCorrect) tag = <span className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-medium text-ok"><LuCheck className="h-4 w-4" />Your answer</span>;
            else if (isSel) tag = <span className="ml-auto inline-flex items-center gap-1 text-[12.5px] font-medium text-wrong"><LuX className="h-4 w-4" />Your answer</span>;
            else if (isCorrect) tag = <span className="ml-auto text-[12.5px] font-medium text-ok">Correct answer</span>;
          }
        }
        const content = (
          <>
            <Bubble letter={OPTION_LETTERS[i]} state={state} size={30} className={isSel && mode === 'answer' ? 'animate-fill' : ''} />
            <span data-opt-text className="min-w-0 flex-1 pt-[5px] text-[15.5px] font-medium leading-snug text-ink">{o.text}</span>
            {tag}
          </>
        );
        return (
          <li key={o.id}>
            {mode === 'answer' ? (
              <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={isSel} onClick={() => onToggle?.(o.id)} disabled={readOnly}
                onPointerDown={readOnly ? undefined : (e) => ripple(e, 'var(--color-pen)')}
                className={cn('relative flex min-h-[56px] w-full items-start gap-3.5 overflow-hidden rounded-xl border px-3.5 py-3 text-left transition-[border-color,background-color,box-shadow,transform] duration-200 hover:-translate-y-px active:scale-[0.99]', row, isSel && 'animate-select',
                  readOnly && 'cursor-default hover:border-line hover:bg-surface active:scale-100')}>
                {content}
              </button>
            ) : (
              <div className={cn('flex w-full flex-wrap items-start gap-3.5 rounded-xl border px-3.5 py-3', row)}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
