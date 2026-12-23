import { useRef, useState } from 'react';
import type { Test } from '@/types';
import { testService } from '@/services';
import { ConfirmDialog, useToast } from '@/components/ui';
import { pluralize } from '@/lib/utils';

/**
 * Publish / unpublish with a confirmation. Nothing is sent until the admin confirms, a second click while the
 * request runs does nothing, and the status on screen changes only after the database has confirmed.
 * `before` runs first (the test editor saves unsaved changes there); throw to stop.
 */
export function usePublish(onDone?: (status: Test['status']) => void) {
  const toast = useToast();
  const [ask, setAsk] = useState<{ test: Pick<Test, 'id' | 'title' | 'status' | 'questionIds'>; before?: () => Promise<string | void> } | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const publishing = ask?.test.status !== 'published';
  const confirm = async () => {
    if (!ask || running.current) return;
    running.current = true; setBusy(true);
    try {
      const id = (await ask.before?.()) || ask.test.id;
      const next: Test['status'] = publishing ? 'published' : 'draft';
      await testService.setTestStatus(id, next);
      toast({ tone: 'success', title: publishing ? `Published ${ask.test.title}` : `Unpublished ${ask.test.title}`, description: publishing ? 'Students can see and take it now.' : 'Students can no longer see it. Results are kept.' });
      setAsk(null);
      onDone?.(next);
    } catch (e) {
      toast({ tone: 'error', title: publishing ? 'Couldn’t publish the test' : 'Couldn’t unpublish the test', description: (e as Error).message });
    } finally { running.current = false; setBusy(false); }
  };
  const dialog = (
    <ConfirmDialog open={!!ask} onClose={() => { if (!running.current) setAsk(null); }} onConfirm={confirm} loading={busy} tone={publishing ? 'primary' : 'danger'}
      title={publishing ? 'Publish this test?' : 'Unpublish this test?'} confirmLabel={publishing ? 'Confirm Publish' : 'Confirm Unpublish'}
      description={ask && <>
        <p className="rounded-lg bg-paper px-3 py-2.5 text-[15px] font-semibold text-ink">{ask.test.title}</p>
        <p className="mt-3">{publishing
          ? <>Students will see this test straight away, with its {pluralize(ask.test.questionIds.length, 'question')}. You can unpublish it at any time.</>
          : <>Students will no longer see or start this test. Anyone taking it now can finish, and past results are kept. You can publish it again at any time.</>}</p>
        <p className="mt-2 text-ink-3">Nothing changes until you confirm.</p>
      </>} />
  );
  return { ask: (test: NonNullable<typeof ask>['test'], before?: () => Promise<string | void>) => setAsk({ test, before }), dialog, busy };
}
