import { useState } from 'react';
import { LuArrowLeft, LuPencil, LuSend, LuEyeOff, LuClock, LuListChecks, LuAward } from 'react-icons/lu';
import { Link, navigate } from '@/app/router';
import { useQuery } from '@/hooks';
import { lookup, testService } from '@/services';
import { inr, testMinutes } from '@/lib/utils';
import { Badge, Button, Card, EmptyState, Skeleton, Tabs, useToast } from '@/components/ui';
import { DifficultyMeter } from '@/components/brand';
import { AdminHeader } from '@/components/layout/admin-layout';
import { OptionList, QuestionStem, questionTypeLabel } from '@/features/examination/question-view';
import type { Lang } from '@/types';
import { hasTelugu } from '@/lib/lang';
import { PublishStatus } from './shared';

export function AdminTestPreviewPage({ id }: { id: string }) {
  const toast = useToast();
  const { data, loading } = useQuery(() => testService.getTest(id), [id]);
  const [showAnswers, setShowAnswers] = useState<'student' | 'answers'>('answers');
  const [lang, setLang] = useState<Lang>('en');
  const [busy, setBusy] = useState(false);
  if (loading) return <Skeleton className="h-[500px] rounded-xl" />;
  if (!data) return <EmptyState title="Test not found" action={<Button onClick={() => navigate('/admin/tests')}>Back to tests</Button>} />;
  const { test, questions, category } = data;

  const toggle = async () => {
    setBusy(true);
    try {
      const next = test.status === 'published' ? 'draft' : 'published';
      await testService.setTestStatus(test.id, next);
      toast({ tone: 'success', title: next === 'published' ? 'Test published' : 'Test unpublished' });
    } catch (e) { toast({ tone: 'error', title: 'Couldn’t publish', description: (e as Error).message }); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Link to="/admin/tests" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"><LuArrowLeft className="h-4 w-4" />All tests</Link>
      <AdminHeader title="Preview" description="Exactly what students will see, question by question."
        actions={<>
          <Button variant="secondary" icon={<LuPencil className="h-4 w-4" />} onClick={() => navigate(`/admin/tests/${test.id}/edit`)}>Edit</Button>
          <Button loading={busy} variant={test.status === 'published' ? 'secondary' : 'primary'} icon={test.status === 'published' ? <LuEyeOff className="h-4 w-4" /> : <LuSend className="h-4 w-4" />} onClick={toggle}>
            {test.status === 'published' ? 'Unpublish' : 'Publish'}
          </Button>
        </>} />
      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-3"><span>{category?.name}</span><PublishStatus status={test.status} />{test.price ? <Badge tone="marker">{inr(test.price)}</Badge> : <Badge tone="pen">Free</Badge>}</div>
        <h2 className="mt-3 font-display text-[28px] font-semibold leading-tight tracking-[-0.01em]">{test.title}</h2>
        <p className="mt-2 max-w-2xl text-ink-2">{test.description}</p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
          <span className="inline-flex items-center gap-1.5"><LuListChecks className="h-4 w-4 text-ink-4" />{questions.length} questions</span>
          <span className="inline-flex items-center gap-1.5"><LuClock className="h-4 w-4 text-ink-4" />{testMinutes(test)} min</span>
          <span className="inline-flex items-center gap-1.5"><LuAward className="h-4 w-4 text-ink-4" />{questions.length * test.marksPerQuestion} marks</span>
          {lookup.section(test).difficulty !== 'general' && <DifficultyMeter level={lookup.section(test).difficulty} />}
        </div>
        <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-ink-3">{test.instructions.map((i) => <li key={i}>{i}</li>)}</ul>
      </Card>
      <div className="mb-4 mt-8 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">Questions</h2>
        <div className="flex flex-wrap gap-2">
          <Tabs size="sm" value={lang} onChange={setLang} aria-label="Preview language" items={[{ value: 'en', label: 'English' }, { value: 'te', label: `తెలుగు (${questions.filter(hasTelugu).length}/${questions.length})` }]} />
          <Tabs size="sm" value={showAnswers} onChange={setShowAnswers} items={[{ value: 'answers', label: 'With answers' }, { value: 'student', label: 'Student view' }]} />
        </div>
      </div>
      {questions.length === 0 ? <EmptyState title="No questions in this test" description="Add questions before publishing." action={<Button onClick={() => navigate(`/admin/tests/${test.id}/edit`)}>Add questions</Button>} /> : (
        <div className="space-y-4">
          {questions.map((q, i) => (
            <Card key={q.id} className="p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2 text-[13px]"><span className="font-semibold">Question {i + 1}</span><Badge>{questionTypeLabel[q.type]}</Badge></div>
              <QuestionStem question={q} compact lang={lang} />
              <div className="mt-5"><OptionList question={q} selected={[]} mode={showAnswers === 'answers' ? 'preview' : 'answer'} lang={lang} /></div>
              {showAnswers === 'answers' && q.explanation && <p className="mt-4 rounded-lg bg-marker-50 p-3.5 text-sm leading-relaxed text-ink-2"><span className="font-semibold">Explanation (hidden from students for now). </span>{q.explanation}</p>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
