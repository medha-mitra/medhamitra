import { useState } from 'react';
import { LuFileDown } from 'react-icons/lu';
import type { Question } from '@/types';
import { Button, useToast } from '@/components/ui';
import { downloadQuestionsPdf } from '@/lib/pdf-export';
import { lookup } from '@/services';

const fileSafe = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'questions';

/** Admin only: downloads the given questions as a PDF (grouped by category, then the answer key). */
export function PdfButton({ title, questions, size = 'md', label = 'Download PDF' }: { title: string; questions: () => Question[]; size?: 'sm' | 'md'; label?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const qs = questions();
    if (!qs.length) { toast({ tone: 'error', title: 'No questions to download', description: 'Change the filters or add questions first.' }); return; }
    setBusy(true);
    try {
      await downloadQuestionsPdf({ title, questions: qs, categories: lookup.allCategories(), fileName: `medha-mitra-${fileSafe(title).slice(0, 60)}-${new Date().toLocaleDateString('en-CA')}.pdf` });
      toast({ tone: 'success', title: 'PDF downloaded', description: `${qs.length} question${qs.length === 1 ? '' : 's'} with the answer key.` });
    } catch (e) {
      toast({ tone: 'error', title: 'The PDF couldn’t be made', description: (e as Error).message });
    } finally { setBusy(false); }
  };
  return (
    <Button variant="secondary" size={size === 'sm' ? 'sm' : undefined} loading={busy} onClick={run} icon={<LuFileDown className="h-4 w-4" />}
      aria-label={label === 'PDF' ? `Download ${title} as PDF` : undefined}>
      {label}
    </Button>
  );
}
