/**
 * Admin downloads: a category's questions, or the question bank as filtered, as an A4 PDF.
 * Layout: brand header, numbered questions with lettered options, then an answer key with
 * explanations. Uses pdf-lib from /vendor/ (loaded only when an admin downloads).
 *
 * The PDF uses the standard Helvetica font, which has no Telugu letters: it is the English paper.
 * (Telugu versions stay on the site.)
 */
import type { Question } from '@/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const vendor = (file: string): Promise<any> => import(/* @vite-ignore */ new URL(`/vendor/${file}`, window.location.href).href);

const LETTERS = 'ABCDEF';
const PURPLE = [0x51 / 255, 0x35 / 255, 0xd9 / 255] as const;
const NAVY = [0x17 / 255, 0x16 / 255, 0x38 / 255] as const;
const GREY = [0x55 / 255, 0x54 / 255, 0x77 / 255] as const;
const GOLD = [0xf6 / 255, 0xc7 / 255, 0x6b / 255] as const;

/** Characters Helvetica can't print, written the way a paper would. */
const SWAPS: Record<string, string> = {
  '₹': 'Rs. ', '−': '-', '–': '-', '—': ' - ', '×': 'x', '÷': '/', '≤': '<=', '≥': '>=', '≠': '!=', '√': 'sqrt ', 'π': 'pi', '∞': 'infinity',
  '→': '->', '←': '<-', '…': '...', ' ': ' ', '​': '', '•': '-', '✓': 'yes', '½': '1/2', '¼': '1/4', '¾': '3/4',
};

export async function downloadQuestionsPdf(opts: { title: string; subtitle?: string; questions: Question[]; fileName: string }) {
  const { PDFDocument, StandardFonts, rgb } = await vendor('pdf-lib.js');
  const doc = await PDFDocument.create();
  doc.setTitle(opts.title);
  doc.setAuthor('Medha Mitra (from GK Khazana by Siddhanthi)');
  doc.setCreator('Medha Mitra');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.HelveticaBoldOblique);

  // Keep only what the font can draw.
  const clean = (t: string) => [...(t ?? '').replace(/\s+/g, ' ').trim()].map((ch) => {
    if (SWAPS[ch] !== undefined) return SWAPS[ch];
    try { font.encodeText(ch); return ch; } catch { return ''; }
  }).join('').replace(/ {2,}/g, ' ');

  const W = 595.28, H = 841.89, M = 52, CW = W - M * 2;
  let page = doc.addPage([W, H]);
  let y = H - M;

  const wrap = (text: string, f: typeof font, size: number, width: number) => {
    const words = clean(text).split(' ');
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(next, size) <= width) { line = next; continue; }
      if (line) lines.push(line);
      // A single very long word: cut it.
      let rest = w;
      while (f.widthOfTextAtSize(rest, size) > width && rest.length > 1) {
        let n = rest.length;
        while (n > 1 && f.widthOfTextAtSize(rest.slice(0, n), size) > width) n--;
        lines.push(rest.slice(0, n)); rest = rest.slice(n);
      }
      line = rest;
    }
    if (line) lines.push(line);
    return lines;
  };
  const ensure = (h: number) => { if (y - h < M + 24) { page = doc.addPage([W, H]); y = H - M; } };
  const text = (s: string, x: number, size: number, f = font, color = NAVY) => page.drawText(s, { x, y, size, font: f, color: rgb(...color) });
  const paragraph = (s: string, x: number, size: number, f = font, color = NAVY, gap = 1.45) => {
    for (const l of wrap(s, f, size, CW - (x - M))) { ensure(size * gap); text(l, x, size, f, color); y -= size * gap; }
  };

  // Header: the name on its card, then the title.
  const card = 'Medha Mitra';
  const cw = italic.widthOfTextAtSize(card, 15) + 16;
  page.drawRectangle({ x: M, y: y - 22, width: cw, height: 24, color: rgb(...PURPLE) });
  page.drawText(card, { x: M + 8, y: y - 16, size: 15, font: italic, color: rgb(...GOLD) });
  page.drawText('from GK Khazana by Siddhanthi', { x: M + cw + 10, y: y - 15, size: 9, font, color: rgb(...GREY) });
  y -= 50;
  paragraph(opts.title, M, 18, bold);
  if (opts.subtitle) { y -= 2; paragraph(opts.subtitle, M, 10, font, GREY); }
  y -= 6;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: rgb(...PURPLE) });
  y -= 20;

  // Questions
  opts.questions.forEach((q, i) => {
    const n = `${i + 1}.`;
    const lines = wrap(q.text, bold, 11, CW - 24);
    ensure(lines.length * 16 + 22 + q.options.length * 15);
    if (q.passage) { paragraph(`Passage: ${q.passage}`, M + 24, 10, font, GREY); y -= 4; }
    text(n, M, 11, bold, PURPLE);
    for (const l of lines) { text(l, M + 24, 11, bold); y -= 16; }
    if (q.assertion) { paragraph(`Assertion (A): ${q.assertion}`, M + 24, 10.5); paragraph(`Reason (R): ${q.reason ?? ''}`, M + 24, 10.5); }
    if (q.matchPairs?.length) for (const p of q.matchPairs) paragraph(`${p.left}  -  ${p.right}`, M + 24, 10.5, font, GREY);
    if (q.imageDataUrl) paragraph('[This question has a picture: see it on the website.]', M + 24, 9.5, font, GREY);
    y -= 2;
    q.options.forEach((o, k) => paragraph(`(${LETTERS[k]})  ${o.text}`, M + 30, 10.5));
    y -= 10;
  });

  // Answer key
  page = doc.addPage([W, H]); y = H - M;
  paragraph('Answer key', M, 16, bold, PURPLE);
  y -= 4;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: rgb(...PURPLE) });
  y -= 18;
  opts.questions.forEach((q, i) => {
    const letters = q.correct.map((c) => LETTERS[q.options.findIndex((o) => o.id === c)] ?? '?').join(', ') || '-';
    const answerText = q.correct.map((c) => q.options.find((o) => o.id === c)?.text ?? '').filter(Boolean).join('; ');
    ensure(30);
    text(`${i + 1}.`, M, 10.5, bold, PURPLE);
    paragraph(`${letters}${answerText ? `  (${answerText})` : ''}`, M + 24, 10.5, bold);
    if (q.explanation?.trim()) paragraph(q.explanation, M + 24, 9.5, font, GREY);
    y -= 6;
  });

  // Page numbers
  const pages = doc.getPages();
  pages.forEach((p: typeof page, i: number) => {
    const label = `Medha Mitra  |  ${clean(opts.title)}  |  page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: M, y: 26, size: 8, font, color: rgb(...GREY) });
  });

  const bytes: Uint8Array = await doc.save();
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: opts.fileName });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
