/**
 * Reads uploaded question papers and answer sheets in the browser:
 *  - Excel (.xlsx) → CSV text with the same columns as the CSV template
 *  - Word (.docx) and PDF → plain text, one line per line of the document
 * The libraries live in /vendor/ next to the site and load only when an admin uploads such a file.
 */

import { applyAnswerKeys, splitAnswerKeys } from './answer-key';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const vendor = (file: string): Promise<any> => import(/* @vite-ignore */ new URL(`/vendor/${file}`, window.location.href).href);

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const xml = (text: string) => new DOMParser().parseFromString(text, 'application/xml');
const colIndex = (ref: string) => [...ref.replace(/\d+/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/** First worksheet of an .xlsx file as CSV text. */
export async function xlsxToCsv(buf: ArrayBuffer): Promise<string> {
  const { default: JSZip } = await vendor('jszip.js');
  const zip = await JSZip.loadAsync(buf);
  const shared: string[] = [];
  const ss = zip.file('xl/sharedStrings.xml');
  if (ss) for (const si of Array.from(xml(await ss.async('string')).getElementsByTagName('si'))) shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join(''));
  const sheetName = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
  if (!sheetName) throw new Error('This Excel file has no worksheet.');
  const doc = xml(await zip.file(sheetName)!.async('string'));
  const rows: string[][] = [];
  for (const row of Array.from(doc.getElementsByTagName('row'))) {
    const cells: string[] = [];
    for (const c of Array.from(row.getElementsByTagName('c'))) {
      const t = c.getAttribute('t');
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      const value = t === 's' ? shared[Number(v)] ?? '' : t === 'inlineStr' ? Array.from(c.getElementsByTagName('t')).map((x) => x.textContent ?? '').join('') : v;
      cells[colIndex(c.getAttribute('r') ?? 'A1')] = value;
    }
    rows.push(Array.from(cells, (x) => x ?? ''));
  }
  // Header names as in the template: "Option A" → option_a, "Question (Telugu)" → question_te.
  if (rows[0]) rows[0] = rows[0].map((h) => h.trim().toLowerCase().replace(/\(telugu\)|telugu/g, 'te').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return rows.filter((r) => r.some((x) => x.trim())).map((r) => r.map(csvCell).join(',')).join('\n');
}

/** The text of a .docx file, one paragraph per line. */
export async function docxToText(buf: ArrayBuffer): Promise<string> {
  const { default: JSZip } = await vendor('jszip.js');
  const zip = await JSZip.loadAsync(buf);
  const body = zip.file('word/document.xml');
  if (!body) throw new Error('This doesn’t look like a Word (.docx) file.');
  const doc = xml(await body.async('string'));
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return Array.from(doc.getElementsByTagNameNS(W, 'p')).map((p) => {
    let line = '';
    for (const n of Array.from(p.getElementsByTagNameNS(W, '*'))) {
      if (n.localName === 't') line += n.textContent ?? '';
      else if (n.localName === 'tab') line += ' ';
      else if (n.localName === 'br') line += '\n';
    }
    return line;
  }).join('\n');
}

/** The text of a PDF, line by line (needs a PDF with real text; scanned images can't be read). */
export async function pdfToText(buf: ArrayBuffer): Promise<string> {
  const pdfjs = await vendor('pdf.js');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('/vendor/pdf.worker.js', window.location.href).href;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const lines: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    let line = '';
    let lastY: number | null = null;
    for (const item of content.items as { str: string; hasEOL?: boolean; transform: number[] }[]) {
      const y = Math.round(item.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2 && line.trim()) { lines.push(line); line = ''; }
      line += item.str;
      lastY = y;
      if (item.hasEOL) { lines.push(line); line = ''; lastY = null; }
    }
    if (line.trim()) lines.push(line);
  }
  const text = lines.join('\n');
  if (!text.replace(/\s/g, '')) throw new Error('No text could be read from this PDF. It may be a scanned image: please upload the Word or Excel version instead.');
  return text;
}

export interface TextQuestion {
  number: number; type?: string; text: string; options: string[]; answer: string; explanation: string;
  passage?: string; assertion?: string; reason?: string; image?: string; matchPairs?: { left: string; right: string }[];
  te?: { text: string; options: string[] };
  /** Quizzes: the answer written in Telugu ("సమాధానం: …" after the English answer). */
  answerTe?: string;
}

const TELUGU = /[ఀ-౿]/;

/**
 * Finds questions in plain text, the way most question papers are written:
 *   12. Which river is called the Dakshin Ganga?          (also "Q12.", "12)")
 *   (A) Godavari  (B) Krishna  (C) Kaveri  (D) Tungabhadra   (one per line or several on a line; a/b/c/d too)
 *   Answer: A        Explanation: …                          (both optional)
 * A Telugu line straight after the English question (or option) is kept as its Telugu version.
 * An answer list at the end, or after each section, fills answers that are missing (see answer-key.ts).
 *
 * Other question types (see the Word / PDF templates):
 *   12. [True or false] The Kosi is called the Sorrow of Bihar.     Answer: True
 *   12. [Multiple correct] Which are Union Territories? … options …  Answer: A, C
 *   12. [Passage]  then  Passage: …(any number of lines)  Question: …  options  Answer
 *   12. [Assertion and reason]  then  Assertion (A): …  Reason (R): …  Answer: A
 *   12. [Match the following] Match List I with List II.
 *       List I: A. Panipat | B. Plassey …   List II: 1. 1526 | 2. 1757 …   options like "A) A-1, B-2 …"
 *   12. [Image] Identify the monument.  Image: charminar.jpg  options  Answer
 * The [type] tag can also be a line "Type: …". Without it the type is worked out from the question.
 */
export function parseTextPaper(text: string): TextQuestion[] {
  const out: TextQuestion[] = [];
  let q: TextQuestion | null = null;
  let mode: 'text' | 'option' | 'explanation' | 'passage' | 'assertion' | 'reason' = 'text';
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const { body, blocks } = splitAnswerKeys(lines);
  /** How many questions came before each answer list. */
  const upTo: number[] = [];
  let afterKey = false;

  const splitOptions = (l: string) => {
    // "(A) one (B) two" or "A. one B. two" on one line
    const parts = l.split(/(?:^|\s)\(?([A-Fa-f])[).:]\s+/).slice(1);
    const opts: string[] = [];
    for (let i = 0; i < parts.length; i += 2) opts.push((parts[i + 1] ?? '').trim());
    return opts;
  };
  // "[True or false] The Kosi …" → type tag + the rest
  const takeTag = (t: string) => { const m = t.match(/^\[([^\]]{2,40})\]\s*(.*)$/); return m ? { type: m[1], rest: m[2] } : { type: undefined, rest: t }; };

  for (const [i, l] of body.entries()) {
    while (upTo.length < blocks.length && blocks[upTo.length].at <= i) { upTo.push(out.length + (q ? 1 : 0)); afterKey = true; }
    const start = l.match(/^(?:Q(?:uestion)?\.?\s*)?(\d{1,3})\s*[.)]\s*(.*)$/i);
    const opt = /^\(?[A-Fa-f][).:]\s+/.test(l);
    const ans = l.match(/^(?:ans(?:wer)?|correct(?: answer)?|సమాధానం|జవాబు|సరైన సమాధానం)\s*[:\-–]\s*(.+)$/i) ?? l.match(/^(?:ans(?:wer)?\.?|correct answer)\s+\(?([A-Fa-f](?:\s*,\s*[A-Fa-f])*|true|false)\)?\s*$/i);
    const exp = l.match(/^(?:explanation|exp|solution|sol|వివరణ)\s*[:.\-–]\s*(.*)$/i);
    const typeLine = l.match(/^(?:type|question type|రకం|ప్రశ్న రకం)\s*[:\-–]\s*(.+)$/i);
    const passage = l.match(/^(?:passage|paragraph|read the passage|పాఠ్యాంశం|పేరా|గద్యం)\s*[:\-–]\s*(.*)$/i);
    const question = l.match(/^(?:question|ప్రశ్న)\s*[:\-–]\s*(.+)$/i);
    const assertion = l.match(/^(?:assertion|నిశ్చితం|ప్రతిపాదన)\s*(?:\(\s*a\s*\))?\s*[:\-–]\s*(.+)$/i);
    const reason = l.match(/^(?:reason|కారణం)\s*(?:\(\s*r\s*\))?\s*[:\-–]\s*(.+)$/i);
    const list1 = l.match(/^(?:list|జాబితా)\s*(?:i|1)\s*[:\-–]\s*(.+)$/i);
    const list2 = l.match(/^(?:list|జాబితా)\s*(?:ii|2)\s*[:\-–]\s*(.+)$/i);
    const image = l.match(/^(?:image|picture|figure|చిత్రం|బొమ్మ)\s*[:\-–]\s*(.+)$/i);
    // "12. <Telugu>" right after question 12 in English is its Telugu version.
    if (start && q && Number(start[1]) === q.number && TELUGU.test(start[2]) && !TELUGU.test(q.text)) { q.te = { text: start[2], options: [] }; mode = 'text'; continue; }
    if (start && !(mode === 'passage' && !takeTag(start[2]).type && q && !q.options.length && Number(start[1]) !== q.number + 1)) {
      if (q) out.push(q);
      afterKey = false;
      const tagged = takeTag(start[2]);
      q = { number: Number(start[1]), type: tagged.type, text: tagged.rest, options: [], answer: '', explanation: '' };
      mode = 'text';
      // Options written on the same line as the question
      const inline = tagged.rest.match(/^(.*?)\s+\(?[Aa][).]\s+(.*)$/);
      if (inline && /\(?[Bb][).]\s+/.test(inline[2])) { q.text = inline[1]; q.options = splitOptions(`A) ${inline[2]}`); mode = 'option'; }
      continue;
    }
    if (!q || afterKey) continue;
    // "Section B" just before a question is a heading, not part of the last option.
    if (/^(?:section|part|విభాగం|భాగం)\s*[-–:]?\s*(?:[A-F]|\d|[IVX]+)\s*(?:[-–:(].*)?$/i.test(l) && /^(?:Q(?:uestion)?\.?\s*)?\d{1,3}\s*[.)]/i.test(body[i + 1] ?? '')) continue;
    if (typeLine) { q.type = typeLine[1]; continue; }
    if (ans) {
      // A Telugu answer after an English one is its Telugu version (quizzes write the answer itself).
      const a = ans[1].trim();
      if (TELUGU.test(a) && q.answer && !TELUGU.test(q.answer)) q.answerTe = a; else q.answer = a;
      continue;
    }
    if (exp) { q.explanation = exp[1]; mode = 'explanation'; continue; }
    if (passage) { q.passage = passage[1]; mode = 'passage'; continue; }
    if (question) { q.text = q.text ? `${q.text} ${question[1]}` : question[1]; mode = 'text'; continue; }
    if (assertion) { q.assertion = assertion[1]; mode = 'assertion'; continue; }
    if (reason) { q.reason = reason[1]; mode = 'reason'; continue; }
    if (list1 || list2) {
      const items = (list1 ?? list2)![1].split(/\s*\|\s*/).filter(Boolean);
      const pairs = q.matchPairs ?? [];
      items.forEach((it, i) => { pairs[i] = { left: pairs[i]?.left ?? '', right: pairs[i]?.right ?? '', [list1 ? 'left' : 'right']: it }; });
      q.matchPairs = pairs; mode = 'text'; continue;
    }
    if (image) { q.image = image[1]; continue; }
    if (opt && mode !== 'passage') {
      const opts = splitOptions(l);
      if (TELUGU.test(l) && q.options.length >= opts.length && q.te) { q.te.options.push(...opts); continue; }
      q.options.push(...opts); mode = 'option'; continue;
    }
    if (TELUGU.test(l) && mode === 'text' && !TELUGU.test(q.text)) { q.te = { text: l, options: [] }; continue; }
    if (mode === 'explanation') q.explanation += ` ${l}`;
    else if (mode === 'passage') q.passage = `${q.passage ?? ''}${q.passage ? '\n' : ''}${l}`;
    else if (mode === 'assertion') q.assertion += ` ${l}`;
    else if (mode === 'reason') q.reason += ` ${l}`;
    else if (mode === 'option' && q.options.length) q.options[q.options.length - 1] += ` ${l}`;
    else if (q.te && TELUGU.test(l)) q.te.text += ` ${l}`;
    else q.text = q.text ? `${q.text} ${l}` : l;
  }
  if (q) out.push(q);

  // Answer lists at the end of the paper, or of each section, fill the answers that are missing.
  while (upTo.length < blocks.length) upTo.push(out.length);
  applyAnswerKeys(out, blocks, upTo);
  return out
    .filter((x) => x.text.trim() || x.assertion?.trim() || x.matchPairs?.length)
    .map((x) => ({ ...x, options: x.options.slice(0, 6), te: x.te ? { text: x.te.text, options: x.options.map((_, k) => x.te!.options[k] ?? '') } : undefined }));
}
