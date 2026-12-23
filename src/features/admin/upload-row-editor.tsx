/**
 * Upload papers, review step: one uploaded question, edited according to its type.
 *   Single answer / Image / Passage / Match: free options (2–6) and one correct answer.
 *   Multiple correct: free options and every correct answer ticked.
 *   True or false: just True and False.   Assertion and reason: the four standard options.
 */
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import type { ExtractedQuestion, QuestionType } from '@/types';
import { Badge, Button, Input, Select, Textarea } from '@/components/ui';
import { cn, OPTION_LETTERS } from '@/lib/utils';
import { questionTypeLabel } from '@/features/examination/question-view';
import { QUESTION_TYPES, answerLetters, fixedOptionsFor, parsePairs } from '@/lib/question-types';
import { QUIZ_TYPES, isQuizRow, retypeQuizRow, setQuizAnswer } from '@/lib/upload-rows';
import { ImageUpload } from './shared';
import { isTeluguScript } from '@/lib/lang';

/** "A,C" → "A and C"; true/false shows the word. */
export function answerLabel(r: Pick<ExtractedQuestion, 'type' | 'answer'>) {
  const l = answerLetters(r.answer);
  if (r.type === 'truefalse') return l[0] === 'A' ? 'True' : l[0] === 'B' ? 'False' : '';
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '';
}

export function RowEditor({ r, quiz, onChange, onRetype }: {
  r: ExtractedQuestion; quiz: boolean;
  onChange: (patch: Partial<ExtractedQuestion>) => void;
  onRetype: (type: QuestionType) => void;
}) {
  const n = r.number;
  const fixed = !!fixedOptionsFor(r.type);
  const letters = answerLetters(r.answer);
  const types = quiz ? QUIZ_TYPES : QUESTION_TYPES;
  const setAnswer = (answer: string) => onChange({ answer, answerSource: answer ? 'manual' : 'missing' });
  const setOption = (k: number, v: string) => onChange({ options: r.options.map((x, j) => (j === k ? v : x)) });
  const removeOption = (k: number) => {
    const options = r.options.filter((_, j) => j !== k);
    // Answers after the removed option move up one letter; the removed one is dropped.
    const answer = letters.flatMap((l) => { const i = OPTION_LETTERS.indexOf(l); return i === k ? [] : [OPTION_LETTERS[i > k ? i - 1 : i]]; }).join(',');
    onChange({ options, answer, te: r.te ? { ...r.te, options: r.te.options.filter((_, j) => j !== k) } : r.te });
  };
  if (quiz && (isQuizRow(r) || r.type === 'truefalse')) return <QuizRowEditor r={r} onChange={onChange} />;
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[220px_1fr] sm:items-center">
        <Select aria-label={`Question ${n} type`} value={r.type} onChange={(e) => onRetype(e.target.value as QuestionType)}>
          {types.map((t) => <option key={t} value={t}>{questionTypeLabel[t]}</option>)}
        </Select>
        <p className="text-[12.5px] text-ink-3">
          {r.type === 'truefalse' ? 'Options are always True and False.'
            : r.type === 'assertion' ? 'The four standard Assertion and Reason options are filled in for you.'
              : r.type === 'multiple' ? 'Tick every correct option.'
                : 'One correct option.'}
          {quiz && ' Quizzes take single-answer and true-or-false questions only.'}
        </p>
      </div>

      {r.type === 'passage' && (
        <Textarea rows={4} value={r.passage ?? ''} placeholder="The passage students read before answering" aria-label={`Question ${n} passage`} onChange={(e) => onChange({ passage: e.target.value })} />
      )}
      <RowPicture r={r} onChange={onChange} />

      <Textarea rows={2} value={r.text} onChange={(e) => onChange({ text: e.target.value })} aria-label={`Question ${n} text`} />

      {r.type === 'assertion' && (
        <div className="grid gap-2">
          <Input value={r.assertion ?? ''} placeholder="Assertion (A)" aria-label={`Question ${n} assertion`} onChange={(e) => onChange({ assertion: e.target.value })} />
          <Input value={r.reason ?? ''} placeholder="Reason (R)" aria-label={`Question ${n} reason`} onChange={(e) => onChange({ reason: e.target.value })} />
        </div>
      )}
      {r.type === 'match' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {(['left', 'right'] as const).map((side) => (
            <Textarea key={side} rows={4} aria-label={`Question ${n} ${side === 'left' ? 'List I' : 'List II'}`}
              placeholder={side === 'left' ? 'List I, one per line\nA. Panipat\nB. Plassey' : 'List II, one per line\n1. 1526\n2. 1757'}
              value={(r.matchPairs ?? []).map((p) => p[side]).join('\n')}
              onChange={(e) => {
                const other = (r.matchPairs ?? []).map((p) => p[side === 'left' ? 'right' : 'left']).join('\n');
                onChange({ matchPairs: side === 'left' ? parsePairs(e.target.value, other) : parsePairs(other, e.target.value) });
              }} />
          ))}
        </div>
      )}

      {r.te && (
        <div lang="te" className="space-y-2 rounded-lg bg-pen-50/50 p-2.5">
          <Textarea rows={2} value={r.te.text} placeholder="Question in Telugu" onChange={(e) => onChange({ te: { ...r.te!, text: e.target.value } })} aria-label={`Question ${n} text in Telugu`} />
          {r.type === 'passage' && <Textarea rows={3} value={r.te.passage ?? ''} placeholder="Passage in Telugu" aria-label={`Question ${n} passage in Telugu`} onChange={(e) => onChange({ te: { ...r.te!, passage: e.target.value } })} />}
          {r.type === 'assertion' && <>
            <Input value={r.te.assertion ?? ''} placeholder="Assertion (A) in Telugu" aria-label={`Question ${n} assertion in Telugu`} onChange={(e) => onChange({ te: { ...r.te!, assertion: e.target.value } })} />
            <Input value={r.te.reason ?? ''} placeholder="Reason (R) in Telugu" aria-label={`Question ${n} reason in Telugu`} onChange={(e) => onChange({ te: { ...r.te!, reason: e.target.value } })} />
          </>}
          {!fixed && (
            <div className="grid gap-2 sm:grid-cols-2">
              {r.options.map((_, k) => (
                <Input key={k} value={r.te!.options[k] ?? ''} placeholder={`${OPTION_LETTERS[k]} in Telugu`} aria-label={`Question ${n} option ${OPTION_LETTERS[k]} in Telugu`}
                  onChange={(e) => onChange({ te: { ...r.te!, options: r.options.map((__, j) => (j === k ? e.target.value : r.te!.options[j] ?? '')) } })} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Options, and the correct answer picked the way this type needs */}
      <div className="grid gap-2 sm:grid-cols-2">
        {r.options.map((o, k) => {
          const L = OPTION_LETTERS[k];
          const on = letters.includes(L);
          return (
            <div key={k} className="flex items-center gap-2">
              <button type="button" aria-pressed={on} aria-label={`Mark option ${L} of question ${n} correct`}
                onClick={() => setAnswer(r.type === 'multiple' ? (on ? letters.filter((x) => x !== L) : [...letters, L]).sort().join(',') : L)}
                className={cn('flex h-8 w-8 shrink-0 items-center justify-center border-[1.5px] text-[12.5px] font-bold transition-colors', r.type === 'multiple' ? 'rounded-md' : 'rounded-full',
                  on ? 'border-ok bg-ok text-white' : 'border-ink-4 text-ink-3 hover:border-ok hover:text-ok')}>{L}</button>
              <Input value={o} disabled={fixed} aria-invalid={!o.trim() || undefined} aria-label={`Question ${n} option ${L}`} onChange={(e) => setOption(k, e.target.value)} />
              {!fixed && r.options.length > 2 && (
                <Button size="icon-sm" variant="ghost" aria-label={`Remove option ${L} of question ${n}`} onClick={() => removeOption(k)}><LuTrash2 className="h-4 w-4" /></Button>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!fixed && r.options.length < 6 && (
          <Button size="sm" variant="ghost" icon={<LuPlus className="h-4 w-4" />} onClick={() => onChange({ options: [...r.options, ''], te: r.te ? { ...r.te, options: [...r.te.options, ''] } : r.te })}>Add option</Button>
        )}
        <span className="text-[12.5px] text-ink-3">{r.type === 'multiple' ? 'Tap every correct letter.' : 'Tap the correct letter.'}</span>
      </div>
      <Input value={r.explanation} placeholder="Explanation (optional, hidden from students for now)" aria-label={`Question ${n} explanation`} onChange={(e) => onChange({ explanation: e.target.value })} />
    </div>
  );
}

/** The picture of a question: required for picture questions, optional for every other type. */
function RowPicture({ r, onChange }: { r: ExtractedQuestion; onChange: (patch: Partial<ExtractedQuestion>) => void }) {
  const named = r.image?.trim();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper p-2.5">
      <ImageUpload value={r.imageDataUrl} onChange={(imageDataUrl) => onChange({ imageDataUrl, ...(imageDataUrl ? {} : r.type === 'image' ? {} : { image: undefined }) })}
        label={named && !/^https?:/i.test(named) ? `Attach ${named}` : r.type === 'image' ? 'Attach picture' : 'Attach a picture (optional)'} />
      {named && !r.imageDataUrl && <span className="text-[12.5px] text-ink-3">The paper names “{named}”. Attach that picture here.</span>}
    </div>
  );
}

/** A quiz question: the question and the one answer shown when time is up. No options to choose from. */
function QuizRowEditor({ r, onChange }: { r: ExtractedQuestion; onChange: (patch: Partial<ExtractedQuestion>) => void }) {
  const n = r.number;
  const tf = r.type === 'truefalse';
  const lang = !r.te && isTeluguScript(r.text) ? 'te' : 'en';
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[220px_1fr] sm:items-center">
        <Select value={tf ? 'truefalse' : 'qa'} aria-label={`Question ${n} type`} onChange={(e) => onChange({ ...retypeQuizRow(r, e.target.value === 'truefalse', lang), answerSource: 'manual' })}>
          <option value="qa">Question and answer</option>
          <option value="truefalse">True or false</option>
        </Select>
        <p className="text-[12.5px] text-ink-3">{tf ? 'Pick whether the statement is true or false.' : 'Quizzes show the question, then this answer. No options are needed.'}</p>
      </div>
      <Textarea rows={2} value={r.text} onChange={(e) => onChange({ text: e.target.value })} aria-label={`Question ${n} text`} />
      <RowPicture r={r} onChange={onChange} />
      {tf ? (
        <Select value={r.answer} aria-label={`Question ${n} answer`} aria-invalid={!r.answer || undefined} onChange={(e) => onChange({ answer: e.target.value, answerSource: e.target.value ? 'manual' : 'missing' })}>
          <option value="">Choose the answer</option>
          <option value="A">{r.options[0]}</option>
          <option value="B">{r.options[1]}</option>
        </Select>
      ) : (
        <Input value={r.options[0] ?? ''} placeholder="Answer, e.g. New Delhi" aria-label={`Question ${n} answer`} aria-invalid={!r.options[0]?.trim() || undefined}
          onChange={(e) => onChange({ ...setQuizAnswer(e.target.value), answerSource: e.target.value.trim() ? 'manual' : 'missing' })} />
      )}
      {r.te && tf && (
        <div lang="te" className="rounded-lg bg-pen-50/50 p-2.5">
          <Textarea rows={2} value={r.te.text} placeholder="Question in Telugu" onChange={(e) => onChange({ te: { ...r.te!, text: e.target.value } })} aria-label={`Question ${n} text in Telugu`} />
        </div>
      )}
      {r.te && !tf && (
        <div lang="te" className="space-y-2 rounded-lg bg-pen-50/50 p-2.5">
          <Textarea rows={2} value={r.te.text} placeholder="Question in Telugu" onChange={(e) => onChange({ te: { ...r.te!, text: e.target.value } })} aria-label={`Question ${n} text in Telugu`} />
          <Input value={r.te.options[0] ?? ''} placeholder="Answer in Telugu" aria-label={`Question ${n} answer in Telugu`} onChange={(e) => onChange({ te: { ...r.te!, options: [e.target.value] } })} />
        </div>
      )}
      <Input value={r.explanation} placeholder="Explanation (optional)" aria-label={`Question ${n} explanation`} onChange={(e) => onChange({ explanation: e.target.value })} />
    </div>
  );
}

/** The collapsed view of an uploaded question. */
export function RowSummary({ r, quiz = false }: { r: ExtractedQuestion; quiz?: boolean }) {
  const letters = answerLetters(r.answer);
  if (quiz && r.type === 'truefalse') return (
    <>
      <p className="text-[14.5px] whitespace-pre-line font-semibold leading-snug text-ink">{r.text}</p>
      {r.te?.text && <p lang="te" className="mt-1 whitespace-pre-line text-[14px] leading-snug text-ink-2">{r.te.text}</p>}
      {r.imageDataUrl ? <img src={r.imageDataUrl} alt="" className="mt-2 h-16 w-24 rounded object-cover ring-1 ring-line" /> : r.image?.trim() && <Badge tone="wrong" className="mt-2">Picture needed</Badge>}
      <p className="mt-2 text-[13.5px] text-ink-2">True or false · Answer: <b className="text-ok">{r.answer === 'A' ? r.options[0] : r.answer === 'B' ? r.options[1] : '—'}</b></p>
    </>
  );
  if (quiz && isQuizRow(r)) return (
    <>
      <p className="text-[14.5px] whitespace-pre-line font-semibold leading-snug text-ink">{r.text}</p>
      {r.te?.text && <p lang="te" className="mt-1 whitespace-pre-line text-[14px] leading-snug text-ink-2">{r.te.text}</p>}
      {r.imageDataUrl ? <img src={r.imageDataUrl} alt="" className="mt-2 h-16 w-24 rounded object-cover ring-1 ring-line" /> : r.image?.trim() && <Badge tone="wrong" className="mt-2">Picture needed</Badge>}
      <p className="mt-2 text-[13.5px] text-ink-2">Answer: <b className="text-ok">{r.options[0] || '—'}</b>{r.te?.options[0] && <span lang="te"> / <b className="text-ok">{r.te.options[0]}</b></span>}</p>
    </>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="pen">{questionTypeLabel[r.type]}</Badge>
        {r.imageDataUrl ? <img src={r.imageDataUrl} alt="" className="h-10 w-14 rounded object-cover ring-1 ring-line" /> : (r.type === 'image' || r.image?.trim()) && <Badge tone="wrong">Picture needed</Badge>}
      </div>
      {r.type === 'passage' && r.passage && <p className="mt-2 line-clamp-2 rounded-lg bg-paper px-3 py-2 text-[13px] text-ink-2">{r.passage}</p>}
      <p className="mt-1.5 text-[14.5px] whitespace-pre-line font-semibold leading-snug text-ink">{r.text}</p>
      {r.te?.text && <p lang="te" className="mt-1 whitespace-pre-line text-[14px] leading-snug text-ink-2">{r.te.text}</p>}
      {r.type === 'assertion' && (
        <div className="mt-1.5 space-y-0.5 text-[13.5px] text-ink-2"><p><b>A:</b> {r.assertion}</p><p><b>R:</b> {r.reason}</p></div>
      )}
      {r.type === 'match' && (
        <table className="mt-1.5 text-[13px] text-ink-2"><tbody>
          {(r.matchPairs ?? []).map((p, k) => <tr key={k}><td className="pr-6">{p.left}</td><td>{p.right}</td></tr>)}
        </tbody></table>
      )}
      <ul className="mt-2 grid gap-x-4 gap-y-1 text-[13px] text-ink-2 sm:grid-cols-2">
        {r.options.map((o, k) => (
          <li key={k} className={cn(letters.includes(OPTION_LETTERS[k]) && 'font-bold text-ok')}>{OPTION_LETTERS[k]}. {o}</li>
        ))}
      </ul>
    </>
  );
}
