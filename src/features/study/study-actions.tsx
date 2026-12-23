/** Bookmark and "report a problem" buttons shown beside a question. */
import { useState } from 'react';
import { LuBookmark, LuBookmarkCheck, LuFlag } from 'react-icons/lu';
import type { ReportReason } from '@/types';
import { reportReasons, studyService } from '@/services';
import { useDataVersion, useSession } from '@/hooks';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';
import { Button, Field, Modal, Select, Textarea, useToast } from '@/components/ui';

const chip = 'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold transition-colors';

export function BookmarkButton({ questionId, className }: { questionId: string; className?: string }) {
  useDataVersion();
  const { user } = useSession();
  const toast = useToast();
  if (!user || user.role !== 'student') return null;
  const on = studyService.isBookmarked(user.id, questionId);
  return (
    <button aria-pressed={on} className={cn(chip, on ? 'bg-marker-50 text-marker-ink' : 'text-ink-3 hover:bg-sunken hover:text-ink', className)}
      onClick={() => { const now = studyService.toggleBookmark(user.id, questionId); toast({ tone: 'success', title: now ? 'Saved to Revision' : 'Removed from Revision' }); }}>
      {on ? <LuBookmarkCheck className="h-4 w-4" /> : <LuBookmark className="h-4 w-4" />}{on ? 'Bookmarked' : 'Bookmark'}
    </button>
  );
}

export function ReportButton({ questionId, testId, className }: { questionId: string; testId?: string; className?: string }) {
  const { user } = useSession();
  const toast = useToast();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('wrong-answer');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user || user.role !== 'student') return null;
  const send = async () => {
    setBusy(true);
    try {
      await studyService.report({ userId: user.id, questionId, testId, reason, note });
      setOpen(false); setNote('');
      toast({ tone: 'success', title: 'Report sent', description: 'Thanks. Our team will check this question.' });
    } catch (e) { toast({ tone: 'error', title: 'Report not sent', description: (e as Error).message }); }
    finally { setBusy(false); }
  };
  return (
    <>
      <button className={cn(chip, 'text-ink-3 hover:bg-sunken hover:text-ink', className)} onClick={() => setOpen(true)}>
        <LuFlag className="h-4 w-4" />{t('Report')}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} size="sm" title="Report this question" description="Tell us what’s wrong. Your test keeps running while this is open."
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={send}>Send report</Button></>}>
        <div className="space-y-4">
          <Field label="What’s wrong?">{(p) => (
            <Select {...p} value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              {Object.entries(reportReasons).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          )}</Field>
          <Field label="Details" optional>{(p) => <Textarea {...p} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the correct answer should be B." />}</Field>
        </div>
      </Modal>
    </>
  );
}
