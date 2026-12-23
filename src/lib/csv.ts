/** Minimal RFC 4180 CSV helpers used by admin download and upload. */

export type CsvRow = Record<string, string>;

const needsQuotes = /[",\n\r]/;

export function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return needsQuotes.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Parses CSV text into objects keyed by the (trimmed, lower-cased) header row. */
export function parseCsv(text: string): { headers: string[]; rows: CsvRow[] } {
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x.trim() !== '')) records.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== '')) records.push(row);
  const [head = [], ...body] = records;
  const headers = head.map((h) => h.trim().toLowerCase());
  return { headers, rows: body.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}

export const splitList = (v: string | undefined) => (v ?? '').split('|').map((x) => x.trim()).filter(Boolean);

type DownloadsNs = { save: (r: { filename: string; data: string }) => Promise<{ status: string }> };
type ClaudeHost = { use?: (name: string) => Promise<unknown> };

/**
 * Saves a text file for the viewer. Inside the hosted Claude preview it uses the
 * platform's downloads capability (the viewer confirms); elsewhere a normal
 * browser download. Resolves 'saved', 'declined' or 'blocked'.
 */
export async function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): Promise<'saved' | 'declined' | 'blocked'> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude;
  if (host?.use) {
    try {
      const downloads = (await host.use('downloads')) as DownloadsNs | null;
      if (downloads) {
        try { await downloads.save({ filename, data: text }); return 'saved'; }
        catch (e) { return (e as { code?: string })?.code === 'declined' ? 'declined' : 'blocked'; }
      }
    } catch { /* fall through to a plain download */ }
  }
  try {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return 'saved';
  } catch {
    return 'blocked';
  }
}

export const readFileText = (f: File) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result));
  r.onerror = () => rej(new Error('The file couldn’t be read.'));
  r.readAsText(f);
});
