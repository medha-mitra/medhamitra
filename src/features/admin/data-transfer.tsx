import { useRef, useState } from 'react';
import { LuDownload, LuUpload, LuCopy, LuCircleCheck, LuCircleAlert, LuFileSpreadsheet } from 'react-icons/lu';
import { transferService, type DatasetKey, type ImportPlan } from '@/services';
import { downloadText, parseCsv, readFileText } from '@/lib/csv';
import { Button, Checkbox, Modal, useToast } from '@/components/ui';
import { fileSize } from './shared';

/** Download / Upload buttons for any admin dataset. Upload overrides matching records by id. */
export function DataTransfer({ dataset, compact = false }: { dataset: DatasetKey; compact?: boolean }) {
  const info = transferService.info(dataset);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size={compact ? 'sm' : 'md'} icon={<LuDownload className="h-4 w-4" />} onClick={() => setExportOpen(true)}>Download</Button>
      {info.canUpload && <Button variant="secondary" size={compact ? 'sm' : 'md'} icon={<LuUpload className="h-4 w-4" />} onClick={() => setImportOpen(true)}>Upload</Button>}
      {exportOpen && <ExportModal dataset={dataset} onClose={() => setExportOpen(false)} />}
      {importOpen && <ImportModal dataset={dataset} onClose={() => setImportOpen(false)} />}
    </>
  );
}

export function ExportModal({ dataset, onClose, csvOverride, filenameOverride, title }: {
  dataset?: DatasetKey; onClose: () => void; csvOverride?: string; filenameOverride?: string; title?: string;
}) {
  const toast = useToast();
  const info = dataset ? transferService.info(dataset) : null;
  const { csv, count } = csvOverride !== undefined ? { csv: csvOverride, count: csvOverride.trim().split(/\r?\n/).length - 1 } : transferService.exportCsv(dataset!);
  const filename = filenameOverride ?? info!.filename;
  const lines = csv.trim().split(/\r?\n/);
  return (
    <Modal open onClose={onClose} size="lg" title={title ?? `Download ${info!.label.toLowerCase()}`}
      description="A CSV file opens in Excel, Google Sheets or Numbers. Edit it and upload it back to override the data."
      footer={<>
        <Button variant="secondary" icon={<LuCopy className="h-4 w-4" />} onClick={async () => {
          try { await navigator.clipboard.writeText(csv); toast({ tone: 'success', title: 'CSV copied', description: 'Paste it into a spreadsheet.' }); }
          catch { toast({ tone: 'error', title: 'Copy isn’t allowed here', description: 'Select the preview text and copy it instead.' }); }
        }}>Copy CSV</Button>
        <Button variant="brand" icon={<LuDownload className="h-4 w-4" />} onClick={async () => {
          const r = await downloadText(filename, csv);
          if (r === 'saved') toast({ tone: 'success', title: `Downloaded ${filename}` });
          else if (r === 'blocked') toast({ tone: 'error', title: 'Downloads aren’t available here', description: 'Use Copy CSV instead.' });
        }}>Download {filename}</Button>
      </>}>
      <div className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
        <LuFileSpreadsheet className="h-8 w-8 text-ok" />
        <div className="min-w-0"><p className="truncate text-sm font-bold">{filename}</p><p className="text-[12.5px] text-ink-3">{count} rows, {lines[0].split(',').length} columns, {fileSize(new Blob([csv]).size)}</p></div>
      </div>
      <pre className="mt-4 max-h-64 overflow-auto rounded-xl border border-line bg-surface p-3 font-mono text-[11.5px] leading-relaxed text-ink-2 scrollbar-thin">{lines.slice(0, 12).join('\n')}{lines.length > 12 ? `\n… ${lines.length - 12} more rows` : ''}</pre>
    </Modal>
  );
}

function ImportModal({ dataset, onClose }: { dataset: DatasetKey; onClose: () => void }) {
  const toast = useToast();
  const info = transferService.info(dataset);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removeMissing, setRemoveMissing] = useState(false);

  const choose = async (f?: File) => {
    if (!f) return;
    setPlan(null); setError(null); setFile({ name: f.name, size: f.size });
    if (!/\.csv$/i.test(f.name)) { setError('Upload a .csv file. In Excel or Google Sheets use File > Download > CSV.'); return; }
    setBusy(true);
    try {
      const { headers, rows } = parseCsv(await readFileText(f));
      if (!rows.length) throw new Error('The file has no data rows.');
      setPlan(await transferService.planImport(dataset, rows, headers));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const [applying, setApplying] = useState(false);
  const apply = async () => {
    if (!plan || applying) return;
    setApplying(true);
    try { await plan.apply(removeMissing); }
    catch (e) { setError((e as Error).message); return; }
    finally { setApplying(false); }
    toast({ tone: 'success', title: `${info.label} updated`, description: `${plan.updated} updated, ${plan.created} added${removeMissing && plan.removed ? `, ${plan.removed} removed` : ''}.` });
    onClose();
  };

  return (
    <Modal open onClose={onClose} size="lg" title={`Upload ${info.label.toLowerCase()}`}
      description="Upload an edited CSV. Rows with an existing id overwrite that record; rows with a new or empty id are added."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="brand" loading={applying} disabled={!plan || plan.created + plan.updated + (removeMissing ? plan.removed : 0) === 0} onClick={apply}>Override {info.label.toLowerCase()}</Button>
      </>}>
      <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files[0]); }}
        className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-line-strong px-4 py-5 text-left transition-colors hover:border-pen hover:bg-pen-50/40">
        <LuUpload className="h-6 w-6 text-pen" />
        <span><span className="block text-sm font-bold">{file ? file.name : 'Choose a CSV file or drop it here'}</span>
          <span className="block text-[12.5px] text-ink-3">{file ? fileSize(file.size) : `Columns: ${info.columns.join(', ')}`}</span></span>
      </button>
      {busy && <p className="mt-4 text-sm text-ink-3">Checking the file…</p>}
      {error && <p className="mt-4 flex items-start gap-2 rounded-xl bg-wrong-50 p-3 text-sm text-wrong"><LuCircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      {plan && (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['Will update', plan.updated, 'text-pen'], ['Will add', plan.created, 'text-ok'], ['Rows with problems', plan.errors.length, plan.errors.length ? 'text-wrong' : 'text-ink-3']].map(([l, v, c]) => (
              <div key={l as string} className="rounded-xl bg-paper p-3"><p className={`font-display text-2xl font-semibold ${c}`}>{v as number}</p><p className="text-[12px] font-medium text-ink-3">{l as string}</p></div>
            ))}
          </div>
          {plan.errors.length > 0 && (
            <ul className="max-h-32 space-y-1 overflow-auto rounded-xl border border-wrong/25 bg-wrong-50/60 p-3 text-[13px] text-wrong scrollbar-thin">
              {plan.errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          {plan.errors.length > 0 && <p className="text-[12.5px] text-ink-3">Rows with problems are skipped. Everything else is applied.</p>}
          {info.canRemoveMissing && plan.removed > 0 && (
            <Checkbox checked={removeMissing} onChange={setRemoveMissing} label={<span className="text-[13px]">Also remove the {plan.removed} records that aren’t in this file</span>} />
          )}
          {plan.created + plan.updated > 0 && <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ok"><LuCircleCheck className="h-4 w-4" />Ready to override.</p>}
        </div>
      )}
    </Modal>
  );
}
