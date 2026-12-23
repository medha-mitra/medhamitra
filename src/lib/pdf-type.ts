/**
 * Text for PDF downloads. The fonts built into PDF readers have no Telugu, so this sets text in Noto Sans and
 * Noto Sans Telugu: fontkit joins Telugu letters properly (vowel signs, conjuncts), each glyph is placed where
 * the font says, and only the glyphs used are embedded, with their characters, so text can be searched.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export const vendor = (file: string): Promise<any> => import(/* @vite-ignore */ new URL(`/vendor/${file}`, window.location.href).href);

export type Face = 'regular' | 'bold';
export type Rgb = readonly [number, number, number];
type Glyph = { hex: string; dx: number; dy: number; adv: number; plain: boolean };
type Run = { font: FontFile; glyphs: Glyph[]; width: number };
type Word = { runs: Run[]; width: number; actual: string };

/** Written the way a paper would, for characters the fonts don't have. */
const SWAPS: Record<string, string> = { '→': '->', '←': '<-', '⇒': '=>', '✓': '(yes)', '✔': '(yes)', '✗': '(no)', '₂': '2', '\u200b': '', '\ufeff': '', '\ufe0f': '' };
const TELUGU = /[\u0C00-\u0C7F\u200C\u200D\u0964\u0965]/;

class FontFile {
  readonly subset: any;
  private used = new Map<number, { id: number; width: number; text: number[] }>();
  private seq = 0;
  constructor(readonly kit: any, readonly name: string, readonly ref: any) { this.subset = kit.createSubset(); }
  has = (cp: number) => this.kit.hasGlyphForCodePoint(cp);
  shape(text: string): Run {
    const r = this.kit.layout(text);
    const em = this.kit.unitsPerEm;
    let width = 0;
    const glyphs = r.glyphs.map((g: any, i: number): Glyph => {
      const p = r.positions[i];
      let u = this.used.get(g.id);
      if (!u) { u = { id: this.subset.includeGlyph(g.id), width: g.advanceWidth / em, text: g.codePoints ?? [] }; this.used.set(g.id, u); }
      width += p.xAdvance / em;
      return { hex: u.id.toString(16).padStart(4, '0'), dx: p.xOffset / em, dy: p.yOffset / em, adv: p.xAdvance / em, plain: !p.xOffset && !p.yOffset && Math.abs(p.xAdvance - g.advanceWidth) < 1 };
    });
    return { font: this, glyphs, width };
  }
  embed(lib: any, doc: any) {
    const { PDFName, PDFString } = lib;
    const c = doc.context; const k = this.kit; const s = 1000 / k.unitsPerEm;
    const list = [...this.used.values()].sort((a, b) => a.id - b.id);
    const base = `MMAAA${String.fromCharCode(65 + (this.seq++ % 26))}+${this.name}`;
    const file = c.register(c.flateStream(this.subset.encode()));
    const desc = c.register(c.obj({ Type: 'FontDescriptor', FontName: base, Flags: 4, FontBBox: [k.bbox.minX * s, k.bbox.minY * s, k.bbox.maxX * s, k.bbox.maxY * s], ItalicAngle: 0, Ascent: k.ascent * s, Descent: k.descent * s, CapHeight: (k.capHeight || k.ascent) * s, StemV: 80, FontFile2: file }));
    const w: any[] = []; for (const u of list) w.push(u.id, [Math.round(u.width * 1000)]);
    const cid = c.register(c.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: base, CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 }, FontDescriptor: desc, W: w, DW: 0, CIDToGIDMap: PDFName.of('Identity') }));
    const h = (n: number) => n.toString(16).padStart(4, '0');
    const utf16 = (cps: number[]) => [...cps.map((x) => String.fromCodePoint(x)).join('')].flatMap((ch) => Array.from({ length: ch.length }, (_, i) => h(ch.charCodeAt(i)))).join('');
    const map = list.filter((u) => u.text.length).map((u) => `<${h(u.id)}> <${utf16(u.text)}>`);
    let cmap = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000><ffff>\nendcodespacerange\n';
    for (let i = 0; i < map.length; i += 100) { const part = map.slice(i, i + 100); cmap += `${part.length} beginbfchar\n${part.join('\n')}\nendbfchar\n`; }
    cmap += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
    c.assign(this.ref, c.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: base, Encoding: 'Identity-H', DescendantFonts: [cid], ToUnicode: c.register(c.flateStream(cmap)) }));
  }
}

export interface Line { words: Word[]; width: number }

export class Typesetter {
  private words = new Map<string, Word>();
  private pages = new Map<any, string[]>();
  private constructor(private lib: any, readonly doc: any, private fonts: Record<Face, { latin: FontFile; telugu: FontFile }>, private names: Map<FontFile, string>) {}

  static async create(lib: any, doc: any): Promise<Typesetter> {
    const kit = await vendor('fontkit.js');
    const load = async (file: string, name: string) => {
      const r = await fetch(new URL(`/vendor/${file}`, window.location.href));
      if (!r.ok) throw new Error('The PDF fonts couldn’t be loaded. Check your connection and try again.');
      return new FontFile(kit.create(new Uint8Array(await r.arrayBuffer())), name, doc.context.nextRef());
    };
    const [lr, lb, tr, tb] = await Promise.all([load('latin-regular.ttf', 'NotoSans-Regular'), load('latin-bold.ttf', 'NotoSans-Bold'), load('telugu-regular.ttf', 'NotoSansTelugu-Regular'), load('telugu-bold.ttf', 'NotoSansTelugu-Bold')]);
    return new Typesetter(lib, doc, { regular: { latin: lr, telugu: tr }, bold: { latin: lb, telugu: tb } }, new Map([lr, lb, tr, tb].map((f, i) => [f, `MM${i}`])));
  }

  private word(text: string, face: Face): Word {
    const key = `${face}|${text}`;
    const hit = this.words.get(key);
    if (hit) return hit;
    const { latin, telugu } = this.fonts[face];
    const parts: { font: FontFile; text: string }[] = [];
    const add = (font: FontFile, ch: string) => { const last = parts[parts.length - 1]; if (last?.font === font) last.text += ch; else parts.push({ font, text: ch }); };
    for (const ch of text) {
      const cp = ch.codePointAt(0)!;
      if (TELUGU.test(ch) && telugu.has(cp)) add(telugu, ch);
      else if (latin.has(cp)) add(latin, ch);
      else if (telugu.has(cp)) add(telugu, ch);
      else for (const c of SWAPS[ch] ?? (ch.normalize('NFKD').replace(/[^\x20-\x7e]/g, ''))) add(latin, c);
    }
    const runs = parts.map((p) => p.font.shape(p.text));
    // Joined Telugu letters are drawn as several shapes; this records the word itself, for search and copy.
    const actual = TELUGU.test(text) ? Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('') : '';
    const w = { runs, actual, width: runs.reduce((n, r) => n + r.width, 0) };
    this.words.set(key, w);
    return w;
  }
  private space = (face: Face) => this.word(' ', face).width;
  width(text: string, size: number, face: Face = 'regular') { return this.wrap(text, size, 1e9, face)[0]?.width ?? 0; }

  /** Break text into lines that fit. Line breaks in the text are kept. */
  wrap(text: string, size: number, width: number, face: Face = 'regular'): Line[] {
    const out: Line[] = []; const sp = this.space(face) * size;
    for (const para of (text ?? '').normalize('NFC').split(/\r?\n/)) {
      let line: Line = { words: [], width: 0 };
      const push = (w: Word) => {
        const ww = w.width * size;
        if (line.words.length && line.width + sp + ww > width) { out.push(line); line = { words: [], width: 0 }; }
        line.width += (line.words.length ? sp : 0) + ww; line.words.push(w);
      };
      for (const t of para.split(/\s+/).filter(Boolean)) {
        const w = this.word(t, face);
        if (w.width * size <= width) { push(w); continue; }
        // One very long word: cut it between whole letters (never inside a Telugu syllable).
        let part = '';
        for (const { segment } of new Intl.Segmenter('te', { granularity: 'grapheme' }).segment(t)) {
          if (part && this.word(part + segment, face).width * size > width) { push(this.word(part, face)); part = ''; }
          part += segment;
        }
        if (part) push(this.word(part, face));
      }
      if (line.words.length) out.push(line);
    }
    return out;
  }

  /** Draw one line with its baseline at y. */
  draw(page: any, line: Line, x: number, y: number, size: number, color: Rgb, face: Face = 'regular') {
    const n = (v: number) => (Math.round(v * 1000) / 1000).toString();
    let out = `BT ${color.map(n).join(' ')} rg\n`; let at = x; const sp = this.space(face) * size;
    line.words.forEach((w, i) => {
      if (i) at += sp;
      if (w.actual) out += `/Span <</ActualText <feff${w.actual}>>> BDC\n`;
      for (const r of w.runs) {
        out += `/${this.names.get(r.font)} ${n(size)} Tf\n`;
        let hex = ''; let start = at;
        const flush = () => { if (hex) out += `1 0 0 1 ${n(start)} ${n(y)} Tm <${hex}> Tj\n`; hex = ''; };
        for (const g of r.glyphs) {
          if (g.plain) { if (!hex) start = at; hex += g.hex; }
          else { flush(); out += `1 0 0 1 ${n(at + g.dx * size)} ${n(y + g.dy * size)} Tm <${g.hex}> Tj\n`; }
          at += g.adv * size;
        }
        flush();
      }
      if (w.actual) out += 'EMC\n';
    });
    this.pages.set(page, [...(this.pages.get(page) ?? []), `${out}ET`]);
  }

  /** Call once, after all text is drawn. */
  finish() {
    const { PDFName } = this.lib; const c = this.doc.context;
    for (const [page, parts] of this.pages) {
      for (const [f, name] of this.names) page.node.setFontDictionary(PDFName.of(name), f.ref);
      page.node.addContentStream(c.register(c.flateStream(`q\n${parts.join('\n')}\nQ`)));
    }
    for (const f of this.names.keys()) f.embed(this.lib, this.doc);
  }
}
