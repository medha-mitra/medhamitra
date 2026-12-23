/**
 * Upload papers → Template: every question type, in every format the upload reads,
 * in English or English + Telugu, and the answer sheet. Also "download every template" as one .zip.
 */
import { useState } from 'react';
import { LuDownload, LuFileArchive } from 'react-icons/lu';
import type { QuestionType } from '@/types';
import { Button, Modal, Select, useToast } from '@/components/ui';
import { cn } from '@/lib/utils';
import { vendor } from '@/lib/file-readers';
import { QUIZ_POOL_NAMES, TEMPLATE_FORMATS, TEMPLATE_LANGS, TYPE_TITLES, buildQuizTemplate, buildTemplate, howToFill, type BuiltFile, type TemplateFormat, type TemplateKind, type TemplateLang, TEMPLATES_README as README } from '@/lib/templates';

/** The types offered in Upload papers > Question type in this paper ('all' = Mixed). */
export const KINDS: TemplateKind[] = ['all', 'single', 'multiple', 'truefalse', 'image', 'match'];
export const kindName = (k: TemplateKind) => (k === 'all' ? 'Mixed: different types in one paper' : TYPE_TITLES[k as QuestionType]);

export async function libs() {
  const [{ default: JSZip }, PDFLib] = await Promise.all([vendor('jszip.js'), vendor('pdf-lib.js')]);
  return { JSZip, PDFLib };
}

export function save(f: { filename: string; mime: string; data: Uint8Array | string | Blob }) {
  // CSV gets a byte-order mark so Excel shows Telugu correctly.
  const part = typeof f.data === 'string' && /csv/.test(f.mime) ? '﻿' + f.data : f.data;
  const url = URL.createObjectURL(part instanceof Blob ? part : new Blob([part as BlobPart], { type: f.mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: f.filename, rel: 'noopener' });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function TemplateModal({ answers = false, initialKind = 'all', initialLang = 'en', onClose }: { answers?: boolean; initialKind?: TemplateKind; initialLang?: TemplateLang; onClose: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<TemplateKind>(initialKind);
  const [lang, setLang] = useState<TemplateLang>(initialLang);
  const [format, setFormat] = useState<TemplateFormat>('xlsx');
  const [busy, setBusy] = useState<'one' | 'all' | null>(null);
  const pdfBlocked = !answers && lang !== 'en' && format === 'pdf';

  const downloadOne = async () => {
    setBusy('one');
    try {
      const f = await buildTemplate(answers ? 'answers' : kind, format, lang, await libs());
      save(f);
      toast({ tone: 'success', title: `Downloaded ${f.filename}` });
    } catch (e) { toast({ tone: 'error', title: 'Couldn’t make the template', description: (e as Error).message }); }
    finally { setBusy(null); }
  };

  const downloadAll = async () => {
    setBusy('all');
    try {
      const l = await libs();
      const zip = new l.JSZip();
      const add = (folder: string, f: BuiltFile) => zip.file(`${folder}/${f.filename}`, f.data);
      for (const fmt of TEMPLATE_FORMATS.map((x) => x.id)) {
        // One template per question type offered in Upload papers (the Mixed one is not needed here).
        for (const k of KINDS.filter((x) => x !== 'all')) {
          add(`English/${fmt}`, await buildTemplate(k, fmt, 'en', l));
          if (fmt !== 'pdf') {
            add(`English and Telugu/${fmt}`, await buildTemplate(k, fmt, 'bi', l));
            add(`Telugu only/${fmt}`, await buildTemplate(k, fmt, 'te', l));
          }
        }
        for (const pool of ['today', 'quiz', 'kids'] as const) for (const qk of ['single', 'truefalse', 'mixed'] as const) for (const lg of ['en', 'bi', 'te'] as const) {
          if (fmt === 'pdf' && lg !== 'en') continue;
          add(`Quizzes/${QUIZ_POOL_NAMES[pool].replace('’', '')}`, await buildQuizTemplate(fmt, lg, l, pool, qk));
        }
      }
      zip.file('README.txt', README);
      save({ filename: 'medha-mitra-upload-templates.zip', mime: 'application/zip', data: await zip.generateAsync({ type: 'uint8array' }) });
      toast({ tone: 'success', title: 'Downloaded every template', description: 'medha-mitra-upload-templates.zip' });
    } catch (e) { toast({ tone: 'error', title: 'Couldn’t make the templates', description: (e as Error).message }); }
    finally { setBusy(null); }
  };

  return (
    <Modal open onClose={onClose} size="lg" title={answers ? 'Answer sheet template' : 'Question paper templates'}
      description={answers ? 'Question numbers and answers: one letter, several letters for multiple correct (A, C), or True / False.' : 'An example of every question type, in the format you upload. Replace the examples with your questions.'}
      footer={<>
        {!answers && <Button variant="secondary" icon={<LuFileArchive className="h-4 w-4" />} loading={busy === 'all'} disabled={!!busy} onClick={downloadAll}>Download every template (.zip)</Button>}
        <Button variant="brand" icon={<LuDownload className="h-4 w-4" />} loading={busy === 'one'} disabled={!!busy || pdfBlocked} onClick={downloadOne}>Download template</Button>
      </>}>
      <div className="space-y-4">
        {!answers && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-medium text-ink-2">Question type
              <Select className="mt-1" value={kind} onChange={(e) => setKind(e.target.value as TemplateKind)} aria-label="Question type">
                {KINDS.map((k) => <option key={k} value={k}>{kindName(k)}</option>)}
              </Select>
            </label>
            <label className="block text-[13px] font-medium text-ink-2">Language
              <Select className="mt-1" value={lang} onChange={(e) => setLang(e.target.value as TemplateLang)} aria-label="Language">
                {TEMPLATE_LANGS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </Select>
            </label>
          </div>
        )}
        <div role="radiogroup" aria-label="Format" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {TEMPLATE_FORMATS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={format === f.id} onClick={() => setFormat(f.id)}
              className={cn('rounded-xl border-2 px-3 py-2.5 text-left text-[13.5px] font-semibold transition-colors', format === f.id ? 'border-pen bg-pen-50 text-ink' : 'border-line text-ink-2 hover:border-line-strong')}>
              {f.label}
            </button>
          ))}
        </div>
        {pdfBlocked
          ? <p role="alert" className="rounded-lg border border-marker/40 bg-marker-50 px-3 py-2 text-[13px] text-ink-2">PDF templates are English only (the built-in PDF fonts have no Telugu letters). For Telugu, choose Word, Excel, CSV, JSON or text.</p>
          : !answers && (
            <ul className="space-y-1 rounded-xl border border-line bg-paper p-3 text-[13px] text-ink-2">
              {howToFill(kind, lang).slice(2, -2).map((l) => <li key={l} lang={lang === 'te' ? 'te' : undefined}>{l}</li>)}
              <li className="text-ink-3">{format === 'xlsx' ? 'The Excel file has a second sheet, “How to fill”, with these notes.' : format === 'csv' || format === 'json' ? 'Keep the column names as they are.' : 'Keep the numbering, the [type] tag and the Answer line for each question.'}</li>
            </ul>
          )}
      </div>
    </Modal>
  );
}
