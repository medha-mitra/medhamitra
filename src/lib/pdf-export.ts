/**
 * Admin downloads: questions as an A4 PDF, grouped by category and subcategory, in English and Telugu.
 * First a summary with the counts, then numbered questions, then the answer key with explanations.
 * Uses pdf-lib, fontkit and the fonts in /vendor/ (loaded only when an admin downloads).
 */
import type { Category, Question } from '@/types';
import { hasTelugu, inLanguage, isTeluguScript, localize } from './lang';
import { categoryBreakdown, groupBySubcategory } from './question-stats';
import { levelName } from './sections';
import { Typesetter, vendor, type Face, type Line, type Rgb } from './pdf-type';

/* eslint-disable @typescript-eslint/no-explicit-any */
const LETTERS = 'ABCDEF';
const hex = (s: string): Rgb => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as unknown as Rgb;
const PURPLE = hex('4935e8'), INK = hex('171638'), GREY = hex('5a5976'), PALE = hex('f1effd'), LINE = hex('d9d6ea'), WHITE = hex('ffffff');
const W = 595.28, H = 841.89, M = 48, TOP = H - 64, BOTTOM = 58, CW = W - M * 2;
const TYPES: Record<Question['type'], string> = { single: 'Single answer', multiple: 'Multiple correct', truefalse: 'True or false', image: 'Image-based', passage: 'Passage-based', assertion: 'Assertion and reason', match: 'Match the following' };
const POOLS = { quiz: 'Regular Quiz', today: 'Today’s Quiz', kids: 'Kids Quiz' } as const;

/** Something with a height that can be drawn with its top at y. */
type Item = { h: number; draw: (page: any, top: number) => void };

export async function downloadQuestionsPdf(opts: { title: string; questions: Question[]; categories: Category[]; fileName: string }) {
  const bytes = await questionsPdf(opts);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: opts.fileName });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Any picture the browser can show, as PNG or JPEG for the PDF. */
async function picture(doc: any, src: string): Promise<any | null> {
  try {
    const blob = await (await fetch(src)).blob();
    const raw = new Uint8Array(await blob.arrayBuffer());
    if (blob.type === 'image/png') return await doc.embedPng(raw);
    if (blob.type === 'image/jpeg') return await doc.embedJpg(raw);
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth || 800; c.height = img.naturalHeight || 600;
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await doc.embedPng(c.toDataURL('image/png'));
  } catch { return null; }
}

export async function questionsPdf({ title, questions, categories }: { title: string; questions: Question[]; categories: Category[] }): Promise<Uint8Array> {
  const lib = await vendor('pdf-lib.js');
  const { PDFDocument, rgb } = lib;
  const doc = await PDFDocument.create();
  doc.setTitle(title); doc.setAuthor('Medha Mitra'); doc.setCreator('Medha Mitra'); doc.setLanguage('en-IN');
  const type = await Typesetter.create(lib, doc);

  let page: any; let y = 0; let section = '';
  const running: { page: any; section: string }[] = [];
  const newPage = () => { page = doc.addPage([W, H]); y = TOP; running.push({ page, section }); };
  const place = (i: Item) => { if (y - i.h < BOTTOM) newPage(); i.draw(page, y); y -= i.h; };
  /** Keep items together on one page when they fit on one; a longer block flows on, but never leaves its first lines alone. */
  const block = (items: Item[]) => {
    const h = items.reduce((n, i) => n + i.h, 0);
    const head = items.slice(0, 4).reduce((n, i) => n + i.h, 0);
    if (y - (h <= TOP - BOTTOM ? h : head) < BOTTOM && y < TOP) newPage();
    items.forEach(place);
  };
  const gap = (h: number): Item => ({ h, draw: () => {} });
  const lineItem = (l: Line, x: number, size: number, color: Rgb, face: Face, lead: number, mark?: { l: Line; x: number; color: Rgb; face: Face }): Item => ({
    h: size * lead, draw: (p, top) => { const b = top - size * (lead * 0.5 + 0.36); type.draw(p, l, x, b, size, color, face); if (mark) type.draw(p, mark.l, mark.x, b, size, mark.color, mark.face); },
  });
  /** Wrapped text, with an optional mark ("A.", "12.") hanging to its left. */
  const text = (s: string, x: number, size: number, o: { color?: Rgb; face?: Face; mark?: string; markX?: number; markColor?: Rgb; right?: number } = {}): Item[] => {
    const lead = isTeluguScript(s) ? 1.72 : 1.5;
    return type.wrap(s, size, W - M - x - (o.right ?? 0), o.face).map((l, i) => lineItem(l, x, size, o.color ?? INK, o.face ?? 'regular', lead,
      i === 0 && o.mark ? { l: type.wrap(o.mark, size, 200, 'bold')[0], x: o.markX ?? x - 20, color: o.markColor ?? PURPLE, face: 'bold' } : undefined));
  };
  const boxed = (items: Item[], x: number): Item[] => items.map((i, n) => ({ h: i.h, draw: (p: any, top: number) => {
    p.drawRectangle({ x: x - 8, y: top - i.h - (n === items.length - 1 ? 3 : 0), width: W - M - x + 8, height: i.h + (n === 0 ? 3 : 0) + (n === items.length - 1 ? 3 : 0), color: rgb(...PALE) });
    i.draw(p, top);
  } }));
  const rule = (color = LINE, t = 0.7): Item => ({ h: 1, draw: (p, top) => p.drawLine({ start: { x: M, y: top }, end: { x: W - M, y: top }, thickness: t, color: rgb(...color) }) });

  // ---- groups
  const seen = new Set<string>();
  const list = questions.filter((q) => !seen.has(q.id) && seen.add(q.id));
  const cats = [...categories].sort((a, b) => a.order - b.order).filter((c) => list.some((q) => q.categoryId === c.id));
  const { rows } = categoryBreakdown(cats, list, []);
  const groups = cats.map((c) => ({ category: c, subs: groupBySubcategory(c, list.filter((q) => q.categoryId === c.id)) }));
  const total = groups.reduce((n, g) => n + g.subs.reduce((k, s) => k + s.questions.length, 0), 0);

  // ---- first page: title and counts
  section = title; newPage();
  page.drawRectangle({ x: 0, y: H - 112, width: W, height: 112, color: rgb(...PURPLE) });
  type.draw(page, type.wrap('Medha Mitra', 24, CW, 'bold')[0], M, H - 58, 24, WHITE, 'bold');
  type.draw(page, type.wrap('from GK Khazana by Siddhanthi', 10, CW)[0], M, H - 78, 10, hex('dcd8ff'));
  y = H - 140;
  const day = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  block([...text(title, M, 19, { face: 'bold' }), ...text(`${total} question${total === 1 ? '' : 's'} in ${cats.length} categor${cats.length === 1 ? 'y' : 'ies'}, with the answer key at the end. Downloaded on ${day}.`, M, 10, { color: GREY }), gap(14)]);
  const cols: [string, number][] = [['Questions', 60], ['English', 52], ['Telugu', 48], ['Premium', 56]];
  const right0 = W - M - cols.reduce((n, [, w]) => n + w, 0);
  const row = (name: string, vals: (string | number)[], o: { head?: boolean; strong?: boolean; x?: number } = {}): Item => {
    const face: Face = o.head || o.strong ? 'bold' : 'regular'; const size = 9.5; const x = o.x ?? M + 8;
    const lines = type.wrap(name, size, right0 - x - 10, face); const lh = 16;
    return { h: lines.length * lh + 4, draw: (p, top) => {
      const h = lines.length * lh + 4;
      if (o.head || o.strong) p.drawRectangle({ x: M, y: top - h, width: CW, height: h, color: rgb(...(o.head ? PURPLE : PALE)) });
      else p.drawLine({ start: { x: M, y: top - h }, end: { x: W - M, y: top - h }, thickness: 0.5, color: rgb(...LINE) });
      const c = o.head ? WHITE : INK;
      lines.forEach((l, i) => type.draw(p, l, x, top - 13.5 - i * lh, size, c, face));
      let cx = right0;
      vals.forEach((v, i) => { cx += cols[i][1]; const l = type.wrap(String(v), size, 200, face)[0]; type.draw(p, l, cx - 8 - l.width, top - 13.5, size, c, face); });
    } };
  };
  place(row('Category and subcategory', cols.map(([l]) => l), { head: true }));
  for (const r of rows) {
    block([row(r.category.name, [r.stats.total, r.stats.en, r.stats.te, r.stats.premium], { strong: true }),
      ...r.subs.filter((s) => s.stats.total).map((s) => row(s.name, [s.stats.total, s.stats.en, s.stats.te, s.stats.premium], { x: M + 24 }))]);
  }
  if (rows.length > 1) place(row('Total', [total, rows.reduce((n, r) => n + r.stats.en, 0), rows.reduce((n, r) => n + r.stats.te, 0), rows.reduce((n, r) => n + r.stats.premium, 0)], { strong: true }));

  // ---- questions
  const X = M + 28;
  let n = 0;
  const numbered: { q: Question; n: number }[] = [];
  for (const g of groups) {
    section = g.category.name;
    if (groups.length > 1) newPage(); else { running[0].section = section; y -= 22; }
    const count = g.subs.reduce((k, s) => k + s.questions.length, 0);
    const name = type.wrap(g.category.name, 16, CW - 130, 'bold');
    const bandH = name.length * 24 + 14;
    let heading: Item[] = [{ h: bandH + 12, draw: (p, top) => {
      p.drawRectangle({ x: M, y: top - bandH, width: CW, height: bandH, color: rgb(...PURPLE) });
      name.forEach((l, i) => type.draw(p, l, M + 14, top - 24 - i * 24, 16, WHITE, 'bold'));
      const c = type.wrap(`${count} question${count === 1 ? '' : 's'}`, 10, 200, 'bold')[0];
      type.draw(p, c, W - M - 14 - c.width, top - 23, 10, WHITE, 'bold');
    } }];
    for (const s of g.subs) {
      heading.push(...text(`${s.name === 'General' ? 'General (no subcategory)' : s.name} · ${s.questions.length} question${s.questions.length === 1 ? '' : 's'}`, M, 12, { face: 'bold', color: PURPLE }), rule(PURPLE, 1), gap(9));
      for (const q of s.questions) {
        n += 1; numbered.push({ q, n });
        // English first, then its Telugu version; a question written only in Telugu appears once.
        const versions = hasTelugu(q) && !isTeluguScript(q.text) ? [q, localize(q, 'te')] : [q];
        const items: Item[] = [...heading]; heading = [];
        versions.forEach((v, i) => items.push(...text(v.text, X, i ? 11 : 11.5, { face: 'bold', ...(i === 0 ? { mark: `${n}.`, markX: M } : {}) })));
        for (const v of versions) {
          if (v.passage) items.push(gap(6), ...boxed(text(v.passage, X + 8, 10, { color: GREY, right: 8 }), X + 8), gap(5));
          if (v.assertion) { const te = isTeluguScript(v.assertion); items.push(gap(3), ...text(`${te ? 'నిశ్చితం (A)' : 'Assertion (A)'}: ${v.assertion}`, X, 10.5), ...text(`${te ? 'కారణం (R)' : 'Reason (R)'}: ${v.reason ?? ''}`, X, 10.5)); }
          if (v.matchPairs?.length) {
            items.push(gap(4));
            const half = (W - M - X) / 2;
            v.matchPairs.forEach((m) => {
              const l = type.wrap(m.left, 10, half - 14), r = type.wrap(m.right, 10, half - 14); const h = Math.max(l.length, r.length) * 17 + 3;
              items.push({ h, draw: (p, top) => { l.forEach((x, i) => type.draw(p, x, X, top - 13 - i * 17, 10, INK)); r.forEach((x, i) => type.draw(p, x, X + half, top - 13 - i * 17, 10, INK)); p.drawLine({ start: { x: X, y: top - h }, end: { x: W - M, y: top - h }, thickness: 0.4, color: rgb(...LINE) }); } });
            });
          }
        }
        if (q.imageDataUrl) {
          const img = await picture(doc, q.imageDataUrl);
          if (img) { const k = Math.min(300 / img.width, 190 / img.height, 1); const w = img.width * k, h = img.height * k; items.push(gap(6), { h: h + 4, draw: (p, top) => p.drawImage(img, { x: X, y: top - h, width: w, height: h }) }); }
          else items.push(...text('[The picture for this question couldn’t be added. See it on the website.]', X, 9.5, { color: GREY }));
        }
        items.push(gap(3));
        q.options.forEach((o, k) => {
          const te = versions[1]?.options[k]?.text;
          const both = te && te !== o.text ? `${o.text}  /  ${te}` : o.text;
          const oneLine = type.wrap(both, 10.5, W - M - X - 20).length === 1;   // short options: both languages on one line
          items.push(...text(oneLine ? both : o.text, X + 20, 10.5, { mark: `${LETTERS[k]}.`, markX: X, markColor: GREY }));
          if (!oneLine && te && te !== o.text) items.push(...text(te, X + 20, 10.5));
        });
        const languages = [inLanguage(q, 'en') && 'English', inLanguage(q, 'te') && 'Telugu'].filter(Boolean).join(' + ');
        const quizzes = (Object.keys(POOLS) as (keyof typeof POOLS)[]).filter((p) => q.quizPools?.includes(p)).map((p) => POOLS[p]);
        items.push(gap(2), ...text([TYPES[q.type], `Level: ${levelName[q.difficulty]}`, languages, q.premium && 'Premium', ...quizzes].filter(Boolean).join('  ·  '), X, 8.5, { color: GREY }), gap(13));
        block(items);
      }
    }
  }

  // ---- answer key
  section = 'Answer key'; newPage();
  block([...text('Answer key', M, 17, { face: 'bold', color: PURPLE }), rule(PURPLE, 1), gap(12)]);
  let last = '';
  for (const { q, n: num } of numbered) {
    const c = cats.find((x) => x.id === q.categoryId)!.name;
    const items: Item[] = c !== last ? [...(last ? [gap(8)] : []), ...text(c, M, 11.5, { face: 'bold', color: PURPLE }), gap(3)] : [];
    last = c;
    const te = hasTelugu(q) && !isTeluguScript(q.text) ? localize(q, 'te') : null;
    const answers = q.correct.map((id) => { const k = q.options.findIndex((o) => o.id === id); return `${LETTERS[k] ?? '?'}. ${q.options[k]?.text ?? ''}${te && te.options[k]?.text !== q.options[k]?.text ? ` / ${te.options[k]?.text}` : ''}`; });
    items.push(...text(answers.join('   ') || 'No answer set', X, 10, { face: 'bold', mark: `${num}.`, markX: M }));
    if (q.explanation.trim()) items.push(...text(q.explanation, X, 9.5, { color: GREY }));
    if (te?.explanation && te.explanation !== q.explanation) items.push(...text(te.explanation, X, 9.5, { color: GREY }));
    items.push(gap(6));
    block(items);
  }

  // ---- header and footer on every page
  const fit = (s: string, size: number, w: number) => type.wrap(s, size, w)[0];
  running.forEach(({ page: p, section: s }, i) => {
    if (i) {
      type.draw(p, fit('Medha Mitra', 8.5, 100), M, H - 36, 8.5, PURPLE, 'bold');
      const l = fit(s, 8.5, CW - 110); type.draw(p, l, W - M - l.width, H - 36, 8.5, GREY);
      p.drawLine({ start: { x: M, y: H - 44 }, end: { x: W - M, y: H - 44 }, thickness: 0.6, color: rgb(...LINE) });
    }
    p.drawLine({ start: { x: M, y: 42 }, end: { x: W - M, y: 42 }, thickness: 0.6, color: rgb(...LINE) });
    type.draw(p, fit(title, 8.5, CW - 100), M, 28, 8.5, GREY);
    const num = fit(`Page ${i + 1} of ${running.length}`, 8.5, 100); type.draw(p, num, W - M - num.width, 28, 8.5, GREY);
  });
  type.finish();
  return doc.save();
}
