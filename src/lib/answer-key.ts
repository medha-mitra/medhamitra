/**
 * Answer lists printed away from the questions: at the bottom of the paper, of each page, or of each section:
 *   "Answer key" / "ANSWERS (Test 1)" / "Correct answers:" / no heading at all, then
 *   "1-B, 2-C" · "1. B" · "(1) (B)" · "Q1: B" · "1. B) Godavari" · "1. Godavari" · "1. Ans: B" · "1-2" (option number)
 *   · tables (number and letter in separate cells, or a row of numbers above a row of letters)
 *   · letters alone, when there is exactly one for each question.
 * An answer that could mean two things is left out, so the admin is asked instead of a wrong one being saved.
 */
export interface KeyBlock { /** Body line the list came before. */ at: number; lines: string[] }
interface KeyQuestion { number: number; options: string[]; answer: string; explanation: string; te?: { options: string[] } }
interface Entry { number: number; value: string; explanation: string }

const SEP = '[-–—.:)=]';
const HEADING = /^(?:the\s+)?(?:(?:final|official|correct|model)\s+)?(?:answers?\s*keys?|answers|answers?\s*(?:sheet|list|table)|key\s*answers|key|solutions|solution\s*key|సమాధానాలు|జవాబులు|సమాధాన\s*కీ|సమాధానాల\s*పట్టిక|కీ)(?:\s*(?:with|and|&)\s*(?:detailed\s+)?(?:explanations?|solutions?))?(?:\s*\([^)]*\)|\s*[-–—:]?\s*(?:for|of|to|set|test|paper|section|part)\b[^:]{0,50})?\s*(?:[:\-–—]+\s*(.*))?$/i;
const LETTER = '\\(?(?:[A-FT]|true|false)\\)?(?![A-Za-z])';
const PAIR_START = new RegExp(`^(?:Q\\.?\\s*)?\\(?\\d{1,3}\\)?\\s*${SEP}*\\s*(?:${LETTER}|\\(?[1-6]\\)?(?!\\d))`, 'i');
const LABEL = /\b(?:q(?:uestion)?s?\.?\s*(?:nos?\.?|numbers?)|s\.?\s*no\.?|sl\.?\s*no\.?|questions?|answers?|ans\.?|key|options?|correct)(?![a-z])\s*:?|ప్రశ్న|సమాధానం|జవాబు/gi;
const NUMBERED = /^(?:Q(?:uestion)?\.?\s*)?\d{1,3}\s*[.)]/i;
const OPTION = /(?:^|\s)\(?[A-Fa-f][).:]\s+/g;

const trimMarks = (l: string) => l.replace(/^[\s*#=_~•\-–—[\]]+/, '').replace(/[\s*#=_~•\-–—[\]]+$/, '');
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** A line holding only question numbers and answer letters → its tokens; anything else → null. */
function tokens(line: string): string[] | null {
  const s = line.replace(LABEL, ' ').replace(/\b([A-F])\s*(?:,|&|\band\b|\/)\s*(?=[A-F]\b)/gi, '$1+')
    // "1D 2B": the letter stuck to its number.
    .replace(/\b(\d{1,3})(?=[A-F]\b)/gi, '$1 ');
  const t = s.replace(/\bQ\.?\s*(?=\d)/gi, ' ').replace(/[()[\].,:;|=\-–—]/g, ' ').trim().split(/\s+/).filter(Boolean);
  return t.every((x) => /^(?:\d{1,3}|[A-FT](?:\+[A-F])*|true|false)$/i.test(x)) ? t : null;
}
const isNo = (t: string) => /^\d+$/.test(t);

/** "1.D  2.B  13,B" with something unreadable among them: still a line of answers, when three or more pairs fill most of it. */
const PAIRS = new RegExp(`(?:^|[\\s,;|])(?:Q\\.?\\s*)?\\(?\\d{1,3}\\)?\\s*(?:${SEP}|,)*\\s*\\(?[A-F]\\)?(?![A-Za-z])`, 'gi');
const mostlyPairs = (l: string) => (l.match(PAIRS) ?? []).length >= 3 && l.replace(PAIRS, '').replace(/[^\p{L}\p{N}]/gu, '').length <= l.replace(/[^\p{L}\p{N}]/gu, '').length * 0.3;
/** One line of an answer list that has no heading. Never an option line ("A. 1  B. 2"). */
const NAMED_ANSWER = new RegExp(`^(?:Q\\.?\\s*)?\\(?\\d{1,3}\\)?\\s*${SEP}+\\s*\\(?[A-F]\\s*[).:\\-–—]`, 'i');
const answerLine = (l: string) => !/^\(?[A-F][).:]\s*\S/i.test(l) && (!!tokens(l) || mostlyPairs(l) || NAMED_ANSWER.test(l));
const LONE_LABEL = /^\W*(?:ans(?:wer)?s?|key)\W*$/i;

/**
 * An answer list without a heading, starting at line i → the line after it (0 = there is none).
 * It has to answer most of the questions since the last list; the one that ends the paper may leave some out.
 */
function bareList(lines: string[], i: number, asked: Set<number>): number {
  if (!asked.size || !/^\W*(?:(?:ans(?:wer)?s?|key)\W*)?(?:Q\.?\s*(?:no\.?)?\s*)?\d/i.test(lines[i]) || !answerLine(lines[i]) || isQuestion(lines, i)) return 0;
  let end = i;
  while (end < lines.length && answerLine(lines[end]) && !isQuestion(lines, end)) end++;
  const found = entries(lines.slice(i, end)).filter((e) => !isNo(e.value));
  const hits = new Set(found.filter((e) => asked.has(e.number)).map((e) => e.number)).size;
  const last = end === lines.length && hits >= found.length * 0.6;
  return hits >= Math.min(2, asked.size) && (last || hits >= asked.size * 0.6) ? end : 0;
}

/** True when the numbered line is a real question: options, or a [type] tag, follow before the next number. */
function isQuestion(lines: string[], i: number): boolean {
  if (!NUMBERED.test(lines[i])) return false;
  if (/^\S+\s*\[[^\]]{2,40}\]/.test(lines[i])) return true;
  let options = (lines[i].replace(NUMBERED, '').match(OPTION) ?? []).length > 1 ? 2 : 0;
  // "a.Godavari b.Krishna c.Kaveri": without spaces it takes three in a row, so initials (B.R.) don't count.
  let tight = '';
  for (let j = i; j < lines.length && options < 2 && (j === i || !NUMBERED.test(lines[j])); j++) {
    const l = j === i ? lines[j].replace(NUMBERED, '') : lines[j];
    if (j > i) options += (l.match(OPTION) ?? []).length;
    tight += [...l.matchAll(/(?:^|\s)\(?([A-Fa-f])[).:]\s*(?=\S)/g)].map((m) => m[1].toLowerCase()).join('');
  }
  return options >= 2 || /a.*b.*[cd]/.test(tight);
}

/** Takes the answer lists out of a paper's lines. */
export function splitAnswerKeys(lines: string[]): { body: string[]; blocks: KeyBlock[] } {
  const body: string[] = [];
  const blocks: KeyBlock[] = [];
  /** Question numbers since the last list, and in the whole paper so far. */
  let asked = new Set<number>();
  const all = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    const m = trimMarks(lines[i]).match(HEADING);
    const inline = m?.[1]?.trim() ?? '';
    // Instructions at the top ("Answers: write clearly") are not an answer list.
    if (!m || (inline && !PAIR_START.test(inline)) || !lines.slice(0, i).some((l) => NUMBERED.test(l))) {
      const end = bareList(lines, i, asked) || bareList(lines, i, all);
      if (end) {
        if (LONE_LABEL.test(body[body.length - 1] ?? '')) body.pop();
        blocks.push({ at: body.length, lines: lines.slice(i, end) });
        asked = new Set(); i = end - 1;
        continue;
      }
      const no = lines[i].match(/^(?:Q(?:uestion)?\.?\s*)?(\d{1,3})\s*[.)]/i);
      if (no) { asked.add(Number(no[1])); all.add(Number(no[1])); }
      body.push(lines[i]); continue;
    }
    const found = inline ? [inline] : [];
    while (i + 1 < lines.length && !isQuestion(lines, i + 1)) found.push(lines[++i]);
    blocks.push({ at: body.length, lines: found });
    asked = new Set();
  }
  return { body, blocks };
}

/** Reads "number → answer" pairs from a list. */
function entries(lines: string[]): Entry[] {
  const out: Entry[] = [];
  let pure: string[] = [];
  const flush = () => {
    // Numbers then the same count of answers: "1 B", or a row of numbers above a row of letters.
    for (let i = 0; i < pure.length;) {
      let n = i; while (n < pure.length && isNo(pure[n])) n++;
      let a = n; while (a < pure.length && !isNo(pure[a])) a++;
      if (n - i === a - n) for (let k = i; k < n; k++) out.push({ number: Number(pure[k]), value: pure[k + n - i].replace(/\+/g, ', '), explanation: '' });
      i = Math.max(a, i + 1);
    }
    pure = [];
  };
  // "1-2, 2-3": the answers are option numbers.
  const digitPair = new RegExp(`(?:Q\\.?\\s*)?\\(?(\\d{1,3})\\)?\\s*${SEP}+\\s*\\(?([1-6])\\)?(?!\\d)`, 'gi');
  let open: Entry | null = null;
  for (const line of lines) {
    if (/^page\s*\d/i.test(line)) continue;
    const t = tokens(line);
    // "4. 12": a number as the answer (quizzes, or the option's own text).
    const num = line.match(new RegExp(`^(?:Q\\.?\\s*)?\\(?(\\d{1,3})\\)?\\s*${SEP}+\\s*(\\d{1,4})$`, 'i'));
    if (num) { flush(); open = null; out.push({ number: Number(num[1]), value: num[2], explanation: '' }); continue; }
    if (t) {
      open = null;
      if (t.length > 1 && t.every(isNo) && !line.replace(digitPair, '').replace(/[\s,;|.]/g, '')) {
        flush();
        for (const m of line.matchAll(digitPair)) out.push({ number: Number(m[1]), value: m[2], explanation: '' });
      } else pure.push(...t);
      continue;
    }
    flush();
    const exp = line.match(/^(?:explanation|exp|solution|sol|reason|వివరణ)\s*[:.\-–—]\s*(.*)$/i);
    const last = out[out.length - 1];
    if (exp && last) { last.explanation = exp[1]; open = last; continue; }
    const first = line.match(new RegExp(`^(?:Q(?:uestion)?\\.?\\s*(?:no\\.?\\s*)?)?\\(?(\\d{1,3})(?:\\)?\\s*${SEP}+|\\))\\s*(?=\\S)`, 'i'))
      ?? line.match(new RegExp(`^(?:Q\\.?\\s*)?(\\d{1,3})\\s+(?=${LETTER})`, 'i'));
    if (!first) { if (open) open.explanation += ` ${line}`; continue; }
    // Several on one line: "1. B Beta 2. C Gamma". Not "Article 21-A" inside an explanation.
    const starts = [{ number: Number(first[1]), from: first[0].length, at: 0 }];
    // In a plain row of answers, an unreadable one ("2.X") is kept apart too, so it doesn't spoil the one before it.
    for (const m of line.matchAll(new RegExp(`(?<=[\\s,;|])(?:Q\\.?\\s*)?\\(?(\\d{1,3})\\)?\\s*${SEP}+\\s*(?=${mostlyPairs(line) ? '\\S' : LETTER})`, 'gi'))) {
      const before = line.slice(starts[starts.length - 1].from, m.index).trim();
      if (m.index <= starts[0].from || before.split(/\s+/).length > 6 || /\b(?:articles?|sections?|acts?|class|clause|schedule|list|part|no\.?)$/i.test(before)) continue;
      starts.push({ number: Number(m[1]), from: m.index + m[0].length, at: m.index });
    }
    starts.forEach((s, k) => {
      const value = line.slice(s.from, starts[k + 1]?.at).replace(/[\s,;|]+$/, '').replace(/^(?:(?:correct\s+)?(?:ans(?:wer)?|option)\.?\s*(?:is\s+)?[:\-–—]?\s*)+/i, '').trim();
      if (value) out.push({ number: s.number, value, explanation: '' });
    });
    // A sentence after the answer may carry on over the next lines.
    open = (out[out.length - 1]?.value.split(/\s+/).length ?? 0) > 3 ? out[out.length - 1] : null;
  }
  flush();
  return out;
}

/** One listed answer → what to store for this question ('' when it is unclear). */
function resolve(q: KeyQuestion, value: string): { answer: string; explanation: string } {
  const none = { answer: '', explanation: '' };
  const options = q.options.map(plain);
  const same = (s: string) => { const p = plain(s); const hit = p ? options.flatMap((o, i) => (o === p || plain(q.te?.options[i] ?? '') === p ? [i] : [])) : []; return hit.length === 1 ? hit[0] : -1; };
  const letter = (i: number) => 'ABCDEF'[i];
  if (!options.length) {
    // Quiz questions have no options: the list gives the answer itself.
    return { answer: value, explanation: '' };
  }
  const byText = same(value);
  if (/^\d$/.test(value)) {
    const k = Number(value) - 1;
    if (byText >= 0 && byText !== k && k < options.length) return none;
    return { answer: letter(byText >= 0 ? byText : k) ?? '', explanation: '' };
  }
  const m = value.match(/^\(?([A-FT](?:\s*(?:,|&|\band\b|\/)\s*[A-F](?![A-Za-z]))*)(?![A-Za-z'’])(\)?\s*[).:\-–—]?)\s*(.*)$/i);
  if (byText >= 0 && !(m && !m[3])) return { answer: letter(byText), explanation: '' };
  if (/^\(?(?:true|false|నిజం|ఒప్పు|తప్పు|సత్యం|అసత్యం)\)?$/i.test(value)) return { answer: value.replace(/[()]/g, ''), explanation: '' };
  if (!m) return none;
  let rest = m[3].trim();
  const own = q.options['ABCDEF'.indexOf(m[1].toUpperCase())]?.trim() ?? '';
  const named = !!own && plain(rest).startsWith(plain(own));
  // "A tiger" is words, not answer A.
  if (rest && !m[2].trim() && !named) return none;
  // The letter and the option written next to it disagree.
  const other = same(rest);
  if (rest && other >= 0 && letter(other) !== m[1].toUpperCase()) return none;
  // Drop the option's own text, but keep a sentence that merely begins with it.
  if (named && rest.toLowerCase().startsWith(own.toLowerCase()) && /^\s*(?:[.:;,\-–—)]|$)/.test(rest.slice(own.length))) rest = rest.slice(own.length).replace(/^[\s.:;,\-–—)]+/, '');
  return { answer: m[1], explanation: rest };
}

/** Groups items into sections: a new one starts when a number comes round again. */
function sections<T extends { number: number }>(items: T[]): T[][] {
  const out: T[][] = [];
  let seen = new Set<number>();
  for (const it of items) {
    if (!out.length || seen.has(it.number)) { out.push([]); seen = new Set(); }
    seen.add(it.number); out[out.length - 1].push(it);
  }
  return out;
}

/** Fills missing answers (and explanations) from the lists. `upTo` = how many questions came before each list. */
export function applyAnswerKeys(questions: KeyQuestion[], blocks: KeyBlock[], upTo: number[]) {
  let from = 0;
  blocks.forEach((b, n) => {
    const mine = questions.slice(from, upTo[n]);
    const near = mine.length ? mine : questions.slice(0, upTo[n]);
    from = upTo[n];
    const found = entries(b.lines);
    const fill = (qs: KeyQuestion[], es: Entry[]) => {
      for (const q of qs) {
        const hits = es.filter((e) => e.number === q.number);
        if (!hits.length || qs.filter((x) => x.number === q.number).length > 1) continue;
        const got = hits.map((e) => ({ ...resolve(q, e.value), more: e.explanation }));
        // Two different answers for one question (sets A and B, say): ask the admin.
        if (new Set(got.map((g) => g.answer.toUpperCase())).size > 1) continue;
        if (!q.answer) q.answer = got[0].answer;
        if (!q.explanation && got[0].answer) q.explanation = [got[0].explanation, got[0].more].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      }
    };
    if (!found.length) {
      const letters = b.lines.map((l) => tokens(l));
      const flat = letters.every(Boolean) ? letters.flatMap((t) => t!) : [];
      if (flat.length === near.length && !flat.some(isNo)) near.forEach((q, i) => { if (!q.answer) q.answer = flat[i].replace(/\+/g, ', '); });
      return;
    }
    const qs = sections(near); const es = sections(found);
    if (qs.length > 1 && qs.length === es.length) qs.forEach((part, i) => fill(part, es[i]));
    else if (qs.length > 1 && es.length > 1) return;
    else fill(near, found);
  });
}
