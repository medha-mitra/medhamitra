/**
 * Preview: the test exactly as a student takes it (same order, numbers, language rule and layout), where an
 * admin can also correct a question on the spot. Edits here change the one record in the question bank.
 */
import { useEffect, useState } from 'react';
import { LuArrowLeft, LuCheck, LuChevronLeft, LuChevronRight, LuClock, LuEye, LuEyeOff, LuListChecks, LuPencil, LuSend, LuX } from 'react-icons/lu';
import type { Lang, Question } from '@/types';
import { Link, navigate } from '@/app/router';
import { useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { inLanguage, isTeluguScript, langCounts, langName, langNameEn, localize } from '@/lib/lang';
import { TYPE_TITLES_TE } from '@/lib/question-types';
import { cn, OPTION_LETTERS, testMinutes } from '@/lib/utils';
import { Badge, Button, Card, EmptyState, Field, Input, Skeleton, Textarea, useToast } from '@/components/ui';
import { AdminHeader } from '@/components/layout/admin-layout';
import { LanguageButtons, pickLanguage } from '@/components/language-buttons';
import { OptionList, QuestionStem, questionTypeLabel } from '@/features/examination/question-view';
import { PublishStatus } from './shared';
import { usePublish } from './publish-dialog';
import { QuestionEditor } from './question-editor';
import { QuestionMeta } from './question-details';

export function AdminTestPreviewPage({ id }: { id: string }) {
  const { data, loading } = useQuery(() => testService.getTest(id), [id]);
  const publish = usePublish();
  const [wanted, setLang] = useState<Lang>('en');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [showKey, setShowKey] = useState(false);
  const [editing, setEditing] = useState(false);
  const [full, setFull] = useState<Question | null>(null);
  const questions = data?.questions ?? [];
  const counts = langCounts(questions);
  const lang = pickLanguage(wanted, counts);
  // The paper a student gets in this language: the same questions, in the same order.
  const paper = questions.filter((q) => inLanguage(q, lang));
  const at = Math.min(index, Math.max(0, paper.length - 1));
  const q = paper[at];
  useEffect(() => { setEditing(false); }, [lang, at]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (editing || full || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'ArrowRight') setIndex(Math.min(paper.length - 1, at + 1));
      if (e.key === 'ArrowLeft') setIndex(Math.max(0, at - 1));
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [editing, full, at, paper.length]);

  if (loading) return <Skeleton className="h-[500px] rounded-xl" />;
  if (!data) return <EmptyState title="Test not found" action={<Button onClick={() => navigate('/admin/tests')}>Back to tests</Button>} />;
  const { test, category } = data;
  const live = test.status === 'published';
  const choose = (o: string) => setAnswers((a) => {
    const cur = a[q.id] ?? [];
    return { ...a, [q.id]: q.type === 'multiple' ? (cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o]) : cur[0] === o ? [] : [o] };
  });

  return (
    <>
      <Link to={`/admin/tests/${test.id}/edit`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />Edit test</Link>
      <AdminHeader title="Preview" description={<span className="inline-flex flex-wrap items-center gap-2">What students see. {category?.name}<PublishStatus status={test.status} /></span>}
        actions={<>
          <Button variant="secondary" icon={<LuPencil className="h-4 w-4" />} onClick={() => navigate(`/admin/tests/${test.id}/edit`)}>Edit test</Button>
          <Button variant={live ? 'secondary' : 'primary'} disabled={publish.busy} icon={live ? <LuEyeOff className="h-4 w-4" /> : <LuSend className="h-4 w-4" />} onClick={() => publish.ask(test)}>{live ? 'Unpublish' : 'Publish'}</Button>
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <LanguageButtons value={lang} onChange={(l) => { setLang(l); setIndex(0); }} counts={counts} showCounts label="Preview language" />
        <Button size="sm" variant={showKey ? 'primary' : 'secondary'} aria-pressed={showKey} icon={<LuCheck className="h-4 w-4" />} onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide answers' : 'Show answers'}</Button>
        {paper.length < questions.length && <p className="text-[13px] text-ink-3">{paper.length} of {questions.length} questions are in {langNameEn[lang]}, so students get {paper.length}.</p>}
      </div>

      {!q ? <EmptyState title="No questions in this test" description="Add questions before publishing." action={<Button onClick={() => navigate(`/admin/tests/${test.id}/edit`)}>Add questions</Button>} /> : (
        <div className="exam-shell overflow-hidden rounded-2xl border border-line bg-paper" data-testid="preview-exam">
          <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="break-words text-[15px] font-bold text-ink">{test.title}</p>
              <p className="flex flex-wrap gap-x-3 text-[12.5px] text-ink-3"><span className="inline-flex items-center gap-1"><LuListChecks className="h-3.5 w-3.5" />{paper.length} questions, {paper.length * test.marksPerQuestion} marks</span><span lang={lang}>{langName[lang]}</span></p>
            </div>
            <span className="flex items-center gap-1.5 rounded-xl bg-night px-3 py-1.5 font-mono text-[17px] font-bold text-white tabular" title="The timer doesn’t run in the preview"><LuClock className="h-4 w-4" />{String(testMinutes(test)).padStart(2, '0')}:00</span>
          </div>
          <div className="grid gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_260px]">
            <Card className="exam-paper min-w-0 p-4 sm:p-7">
              <div className="mb-5 flex flex-wrap items-center gap-2.5 text-[13px]">
                <span className="rounded-full bg-brand px-3 py-1 text-[12.5px] font-bold text-white">Question {at + 1}</span><span className="font-semibold text-ink-3">of {paper.length}</span>
                <Badge>{lang === 'te' ? TYPE_TITLES_TE[q.type] : questionTypeLabel[q.type]}</Badge>
                <span className="ml-auto rounded-md bg-ok-50 px-1.5 py-0.5 text-[12px] font-bold text-ok">+{test.marksPerQuestion}</span>
              </div>
              {editing ? <InlineEdit key={`${q.id}-${lang}`} q={q} lang={lang} onClose={() => setEditing(false)} /> : <>
                <QuestionStem question={q} lang={lang} />
                <div className="mt-6"><OptionList question={q} selected={answers[q.id] ?? []} onToggle={choose} mode={showKey ? 'preview' : 'answer'} lang={lang} /></div>
                {showKey && localize(q, lang).explanation && <p className="mt-4 rounded-lg bg-marker-50 p-3.5 text-sm leading-relaxed text-ink-2"><span className="font-semibold">Explanation. </span>{localize(q, lang).explanation}</p>}
                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line/70 pt-5">
                  <Button size="sm" variant="secondary" icon={<LuPencil className="h-4 w-4" />} onClick={() => setEditing(true)}>Edit answer and options</Button>
                  <Button size="sm" variant="ghost" onClick={() => setFull(q)}>Edit everything</Button>
                  <div className="ml-auto flex gap-2">
                    <Button variant="secondary" disabled={at === 0} icon={<LuChevronLeft className="h-4 w-4" />} onClick={() => setIndex(at - 1)}>Previous</Button>
                    <Button disabled={at >= paper.length - 1} iconRight={<LuChevronRight className="h-4 w-4" />} onClick={() => setIndex(at + 1)}>Next</Button>
                  </div>
                </div>
                <div className="mt-4 border-t border-dashed border-line pt-3"><p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-ink-4"><LuEye className="h-3.5 w-3.5" />Only admins see this line</p><QuestionMeta q={q} /></div>
              </>}
            </Card>
            <Card className="h-fit p-4">
              <p className="text-sm font-semibold text-ink">Questions</p>
              <ul className="mt-3 grid max-h-[50vh] grid-cols-[repeat(auto-fill,minmax(38px,1fr))] gap-2 overflow-y-auto p-1 scrollbar-thin">
                {paper.map((x, i) => (
                  <li key={x.id}><button onClick={() => setIndex(i)} aria-label={`Question ${i + 1}`} aria-current={i === at ? 'step' : undefined}
                    className={cn('flex aspect-square w-full items-center justify-center rounded-xl border text-[13px] font-bold tabular', answers[x.id]?.length ? 'border-ok bg-ok text-white' : 'border-line-strong bg-sunken text-ink-2', i === at && 'ring-2 ring-pen ring-offset-2 ring-offset-surface')}>{i + 1}</button></li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
      <Card className="mt-4 p-5"><p className="text-sm font-semibold">Instructions students read first</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-3">{test.instructions.map((i) => <li key={i}>{i}</li>)}</ul></Card>
      {full && <QuestionEditor initial={full} onClose={() => setFull(null)} />}
      {publish.dialog}
    </>
  );
}

/** Edit the wording, options and right answer in the language on screen, then save to the question bank. */
function InlineEdit({ q, lang, onClose }: { q: Question; lang: Lang; onClose: () => void }) {
  const toast = useToast();
  // A question written in Telugu keeps its text in the main fields; a bilingual one has a Telugu version.
  const inTe = lang === 'te' && !isTeluguScript(q.text);
  const shown = localize(q, lang);
  const [text, setText] = useState(shown.text);
  const [options, setOptions] = useState(shown.options.map((o) => o.text));
  const [correct, setCorrect] = useState(q.correct);
  const [explanation, setExplanation] = useState(inTe ? q.te?.explanation ?? '' : q.explanation);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const multi = q.type === 'multiple';
  const fixed = q.type === 'truefalse' || q.type === 'assertion';
  const save = async () => {
    if (saving) return;
    const clean = options.map((o) => o.trim());
    if (!text.trim()) return setError('Write the question text.');
    if (clean.some((o) => !o)) return setError('Every option needs text.');
    if (new Set(clean.map((o) => o.toLowerCase())).size !== clean.length) return setError('Two options are the same. Make each option different.');
    if (!correct.length) return setError('Choose the correct answer.');
    if (multi && correct.length < 2) return setError('“Multiple correct” needs at least two correct options.');
    const next: Question = inTe
      ? { ...q, correct, te: { ...q.te!, text: text.trim(), options: clean, explanation: explanation.trim() } }
      : { ...q, correct, text: text.trim(), explanation: explanation.trim(), options: q.options.map((o, i) => ({ ...o, text: clean[i] })) };
    if (!inLanguage(next, lang)) return setError(`Write this question in ${langNameEn[lang]}.`);
    setSaving(true); setError(null);
    try {
      await testService.saveQuestion(next);
      const changed = lookup.allTests().filter((t) => t.questionIds.includes(q.id)).length;
      toast({ tone: 'success', title: 'Question saved', description: `Updated in the question bank and in ${changed} test${changed === 1 ? '' : 's'}. Students get it from their next start.` });
      onClose();
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  return (
    <div className="space-y-4" data-testid="inline-edit">
      <Field label={`Question (${langNameEn[lang]})`}>{(p) => <Textarea {...p} rows={3} lang={lang} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
      <div>
        <p className="mb-1.5 text-[13px] font-medium text-ink-2">Options. Select {multi ? 'every correct answer' : 'the correct answer'}.</p>
        <ul className="space-y-2">
          {options.map((o, i) => {
            const oid = q.options[i].id; const on = correct.includes(oid);
            return (
              <li key={oid} className={cn('flex items-center gap-2.5 rounded-xl border p-2', on ? 'border-ok/60 bg-ok-50' : 'border-line')}>
                <input type={multi ? 'checkbox' : 'radio'} name="correct" checked={on} aria-label={`Option ${OPTION_LETTERS[i]} is correct`} className="ml-1 h-4 w-4 accent-[var(--color-ok)]"
                  onChange={() => setCorrect(multi ? (on ? correct.filter((c) => c !== oid) : [...correct, oid]) : [oid])} />
                <span className="w-4 text-[13px] font-bold text-ink-3">{OPTION_LETTERS[i]}</span>
                <div className="flex-1"><Input value={o} lang={lang} disabled={fixed} aria-label={`Option ${OPTION_LETTERS[i]} text`} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} /></div>
              </li>
            );
          })}
        </ul>
        {fixed && <p className="mt-1.5 text-[12.5px] text-ink-3">The option wording is fixed for this question type. Choose which one is correct.</p>}
      </div>
      <Field label={`Explanation (${langNameEn[lang]})`} optional>{(p) => <Textarea {...p} rows={2} lang={lang} value={explanation} onChange={(e) => setExplanation(e.target.value)} />}</Field>
      {error && <p role="alert" className="rounded-lg bg-wrong-50 px-3 py-2 text-[13.5px] text-wrong">{error}</p>}
      <div className="flex gap-2"><Button loading={saving} icon={<LuCheck className="h-4 w-4" />} onClick={save}>Save to question bank</Button><Button variant="secondary" disabled={saving} icon={<LuX className="h-4 w-4" />} onClick={onClose}>Cancel</Button></div>
    </div>
  );
}
