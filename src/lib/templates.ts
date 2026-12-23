/**
 * Upload templates: every question type, in every format Upload papers reads
 * (Excel, CSV, JSON, Word, PDF, plain text), plus the answer sheet.
 * The libraries (JSZip, pdf-lib) are passed in, so the same code runs in the browser and in a script.
 */
import type { QuestionType } from '@/types';
import { TYPE_CODES } from './question-types';

/** English only, English + Telugu in one file, or Telugu only. */
export type TemplateLang = 'en' | 'bi' | 'te';
export const TEMPLATE_LANGS: { id: TemplateLang; label: string }[] = [
  { id: 'en', label: 'English only' }, { id: 'bi', label: 'English + Telugu' }, { id: 'te', label: 'Telugu only' },
];

export type TemplateFormat = 'xlsx' | 'csv' | 'json' | 'docx' | 'pdf' | 'txt';
export type TemplateKind = QuestionType | 'all';
export const TEMPLATE_FORMATS: { id: TemplateFormat; label: string }[] = [
  { id: 'xlsx', label: 'Excel (.xlsx)' }, { id: 'csv', label: 'CSV (.csv)' }, { id: 'json', label: 'JSON (.json)' },
  { id: 'docx', label: 'Word (.docx)' }, { id: 'pdf', label: 'PDF (.pdf)' }, { id: 'txt', label: 'Text (.txt)' },
];
export const TYPE_TITLES: Record<QuestionType, string> = {
  single: 'Single answer', multiple: 'Multiple correct', truefalse: 'True or false', image: 'Image-based',
  passage: 'Passage-based', assertion: 'Assertion and reason', match: 'Match the following',
};

interface Sample {
  question: string; options?: string[]; answer: string; explanation?: string;
  passage?: string; assertion?: string; reason?: string; list1?: string[]; list2?: string[]; image?: string;
  te?: { question: string; options?: string[]; passage?: string; assertion?: string; reason?: string; explanation?: string; list1?: string[]; list2?: string[] };
}

const GODAVARI = 'The Godavari is the second longest river in India. It rises at Trimbakeshwar in Maharashtra and flows east across the Deccan Plateau into the Bay of Bengal.';
const GODAVARI_TE = 'గోదావరి భారతదేశంలో రెండవ పొడవైన నది. ఇది మహారాష్ట్రలోని త్రయంబకేశ్వర్ వద్ద పుట్టి దక్కన్ పీఠభూమి మీదుగా తూర్పుగా ప్రవహించి బంగాళాఖాతంలో కలుస్తుంది.';
const AR_Q = 'Read the Assertion (A) and the Reason (R), and choose the correct answer.';
const AR_Q_TE = 'నిశ్చితం (A) మరియు కారణం (R) చదివి సరైన సమాధానం ఎంచుకోండి.';

/** Two worked examples per type (the "all types" template uses the first of each). */
export const SAMPLES: Record<QuestionType, Sample[]> = {
  single: [
    { question: 'Which river is known as the "Sorrow of Bihar"?', options: ['Ganga', 'Kosi', 'Gandak', 'Son'], answer: 'B', explanation: 'The Kosi often changes course and floods north Bihar.',
      te: { question: 'బీహార్ దుఃఖదాయినిగా పిలువబడే నది ఏది?', options: ['గంగా', 'కోసి', 'గండక్', 'సోన్'], explanation: 'కోసి నది తరచూ దిశ మార్చుకుని ఉత్తర బీహార్‌ను ముంచెత్తుతుంది.' } },
    { question: 'Which vitamin is made in the skin in sunlight?', options: ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin K'], answer: 'C',
      te: { question: 'సూర్యరశ్మికి చర్మంలో తయారయ్యే విటమిన్ ఏది?', options: ['విటమిన్ A', 'విటమిన్ C', 'విటమిన్ D', 'విటమిన్ K'] } },
  ],
  multiple: [
    { question: 'Which of these are Union Territories of India?', options: ['Ladakh', 'Goa', 'Puducherry', 'Sikkim'], answer: 'A,C', explanation: 'Goa and Sikkim are states.',
      te: { question: 'కింది వాటిలో కేంద్రపాలిత ప్రాంతాలు ఏవి?', options: ['లడఖ్', 'గోవా', 'పుదుచ్చేరి', 'సిక్కిం'], explanation: 'గోవా, సిక్కిం రాష్ట్రాలు.' } },
    { question: 'Which of these are Fundamental Rights today?', options: ['Right to Equality', 'Right to Property', 'Right to Freedom of Religion', 'Right to Information'], answer: 'A,C',
      te: { question: 'కింది వాటిలో ప్రస్తుత ప్రాథమిక హక్కులు ఏవి?', options: ['సమానత్వ హక్కు', 'ఆస్తి హక్కు', 'మత స్వేచ్ఛ హక్కు', 'సమాచార హక్కు'] } },
  ],
  truefalse: [
    { question: 'The Kosi river is known as the "Sorrow of Bihar".', answer: 'True', te: { question: 'కోసి నదిని బీహార్ దుఃఖదాయిని అంటారు.' } },
    { question: 'Mount Everest is in India.', answer: 'False', explanation: 'Mount Everest is on the Nepal-China border.', te: { question: 'ఎవరెస్ట్ శిఖరం భారతదేశంలో ఉంది.', explanation: 'ఎవరెస్ట్ నేపాల్-చైనా సరిహద్దులో ఉంది.' } },
  ],
  image: [
    { question: 'Identify the monument shown in the picture.', image: 'charminar.jpg', options: ['Qutub Minar', 'Charminar', 'Gol Gumbaz', 'Golconda Fort'], answer: 'B',
      te: { question: 'చిత్రంలో చూపిన కట్టడాన్ని గుర్తించండి.', options: ['కుతుబ్ మినార్', 'చార్మినార్', 'గోల్ గుంబజ్', 'గోల్కొండ కోట'] } },
    { question: 'Which state is shown on the map?', image: 'state-map.png', options: ['Telangana', 'Karnataka', 'Odisha', 'Kerala'], answer: 'A',
      te: { question: 'పటంలో చూపిన రాష్ట్రం ఏది?', options: ['తెలంగాణ', 'కర్ణాటక', 'ఒడిశా', 'కేరళ'] } },
  ],
  passage: [
    { passage: GODAVARI, question: 'According to the passage, where does the Godavari rise?', options: ['Mahabaleshwar', 'Trimbakeshwar', 'Amarkantak', 'Nashik'], answer: 'B',
      te: { passage: GODAVARI_TE, question: 'పాఠ్యాంశం ప్రకారం గోదావరి ఎక్కడ పుడుతుంది?', options: ['మహాబలేశ్వర్', 'త్రయంబకేశ్వర్', 'అమర్‌కంటక్', 'నాసిక్'] } },
    { passage: GODAVARI, question: 'Into which sea does the Godavari flow?', options: ['Arabian Sea', 'Bay of Bengal', 'Indian Ocean', 'Gulf of Mannar'], answer: 'B',
      te: { passage: GODAVARI_TE, question: 'గోదావరి ఏ సముద్రంలో కలుస్తుంది?', options: ['అరేబియా సముద్రం', 'బంగాళాఖాతం', 'హిందూ మహాసముద్రం', 'మన్నార్ సింధుశాఖ'] } },
  ],
  assertion: [
    { question: AR_Q, assertion: 'The Himalayas are young fold mountains.', reason: 'They were formed by the collision of the Indian and Eurasian plates.', answer: 'A',
      te: { question: AR_Q_TE, assertion: 'హిమాలయాలు నవీన ముడుత పర్వతాలు.', reason: 'భారత, యూరేషియా ఫలకాలు ఢీకొనడం వల్ల ఇవి ఏర్పడ్డాయి.' } },
    { question: AR_Q, assertion: 'The Sun rises in the east.', reason: 'The Earth rotates from east to west.', answer: 'C', explanation: 'The Earth rotates from west to east.',
      te: { question: AR_Q_TE, assertion: 'సూర్యుడు తూర్పున ఉదయిస్తాడు.', reason: 'భూమి తూర్పు నుండి పడమరకు తిరుగుతుంది.', explanation: 'భూమి పడమర నుండి తూర్పుకు తిరుగుతుంది.' } },
  ],
  match: [
    { question: 'Match List I (battles) with List II (years).', list1: ['A. Panipat (First)', 'B. Plassey', 'C. Buxar', 'D. Talikota'], list2: ['1. 1526', '2. 1757', '3. 1764', '4. 1565'],
      options: ['A-1, B-2, C-3, D-4', 'A-2, B-1, C-4, D-3', 'A-1, B-3, C-2, D-4', 'A-4, B-2, C-3, D-1'], answer: 'A',
      te: { question: 'జాబితా I (యుద్ధాలు) ను జాబితా II (సంవత్సరాలు) తో జతపరచండి.', options: ['A-1, B-2, C-3, D-4', 'A-2, B-1, C-4, D-3', 'A-1, B-3, C-2, D-4', 'A-4, B-2, C-3, D-1'],
        list1: ['A. పానిపట్ (మొదటి)', 'B. ప్లాసీ', 'C. బక్సార్', 'D. తళ్లికోట'], list2: ['1. 1526', '2. 1757', '3. 1764', '4. 1565'] } },
    { question: 'Match List I (dams) with List II (rivers).', list1: ['A. Nagarjuna Sagar', 'B. Bhakra Nangal', 'C. Hirakud', 'D. Tehri'], list2: ['1. Sutlej', '2. Krishna', '3. Bhagirathi', '4. Mahanadi'],
      options: ['A-2, B-1, C-4, D-3', 'A-1, B-2, C-3, D-4', 'A-2, B-4, C-1, D-3', 'A-3, B-1, C-4, D-2'], answer: 'A',
      te: { question: 'జాబితా I (ఆనకట్టలు) ను జాబితా II (నదులు) తో జతపరచండి.', options: ['A-2, B-1, C-4, D-3', 'A-1, B-2, C-3, D-4', 'A-2, B-4, C-1, D-3', 'A-3, B-1, C-4, D-2'],
        list1: ['A. నాగార్జున సాగర్', 'B. భాక్రా నంగల్', 'C. హిరాకుడ్', 'D. తెహ్రీ'], list2: ['1. సట్లెజ్', '2. కృష్ణా', '3. భాగీరథి', '4. మహానది'] } },
  ],
};

/** The types offered for a paper (Admin > Upload papers > Question type in this paper). */
const ORDER: QuestionType[] = ['single', 'multiple', 'truefalse', 'image', 'match'];

/** The example questions in a template, with their type. */
export function templateRows(kind: TemplateKind): { type: QuestionType; s: Sample }[] {
  return kind === 'all' ? ORDER.map((t) => ({ type: t, s: SAMPLES[t][0] })) : SAMPLES[kind].map((s) => ({ type: kind, s }));
}

const optionsOf = (type: QuestionType, s: Sample) => (type === 'truefalse' ? ['True', 'False'] : type === 'assertion' ? [] : s.options ?? []);

/**
 * The same example for a Telugu-only paper: only the question and its options are in Telugu.
 * Everything else (column names, type, answer, explanation, keywords) stays the standard English template.
 */
function inTelugu(s: Sample): Sample {
  const te = s.te!;
  return {
    question: te.question, options: te.options ?? s.options, passage: te.passage ?? s.passage, assertion: te.assertion, reason: te.reason,
    list1: te.list1 ?? s.list1, list2: te.list2 ?? s.list2, image: s.image, explanation: s.explanation, answer: s.answer,
  };
}
const rowsFor = (kind: TemplateKind, lang: TemplateLang) => templateRows(kind).map(({ type, s }) => ({ type, s: lang === 'te' ? inTelugu(s) : s }));
const optionsFor = (type: QuestionType, s: Sample, lang: TemplateLang) => (lang === 'te' && type === 'truefalse' ? ['నిజం', 'తప్పు'] : optionsOf(type, s));

/** Short "how to fill" notes, shown at the top of text templates and on the Excel "How to fill" sheet. */
export function howToFill(kind: TemplateKind, lang: TemplateLang = 'en'): string[] {
  const common = [
    'Medha Mitra question paper template' + (kind === 'all' ? ' (every question type)' : `: ${TYPE_TITLES[kind]}`) + '.',
    'Replace the examples with your questions. Upload the file in Admin > Upload papers.',
    ...(lang === 'bi' ? ['English + Telugu: give each question and its options in English and in Telugu (the (Telugu) columns, or the Telugu line under the English one).'] : []),
    ...(lang === 'te' ? ['Telugu only: write each question and its options in Telugu. Everything else stays as in this template, in English: column names, Type, Answer and Explanation.'] : []),
  ];
  const per: Record<QuestionType, string> = {
    single: 'Single answer: 2 to 6 options, one correct letter (Answer: B).',
    multiple: 'Multiple correct: 2 to 6 options, every correct letter (Answer: A, C).',
    truefalse: 'True or false: no options needed. Answer: True or Answer: False.',
    image: 'Image-based: write the picture file name (Image: charminar.jpg) or a web link. You attach the picture while reviewing.',
    passage: 'Passage-based: give the passage, then the question, options and one correct letter. Repeat the passage for each question on it.',
    assertion: 'Assertion and reason: give the Assertion (A) and Reason (R). The four standard options are added for you. Answer A, B, C or D.',
    match: 'Match the following: List I and List II with items separated by |, then the options (e.g. A-1, B-2, C-3, D-4) and one correct letter.',
  };
  return [...common, ...(kind === 'all' ? ORDER.map((t) => per[t]) : [per[kind]]),
    'Question types (Type column): ' + ORDER.map((t) => TYPE_TITLES[t]).join(', ') + '.',
    'In Word, PDF and text papers, answers can also be listed at the bottom (number and answer, like 1-B, 2-C).'];
}

/* ---------------- spreadsheet (CSV / Excel) ---------------- */

const BASE_COLS = ['number', 'type', 'question', 'passage', 'assertion', 'reason', 'list_1', 'list_2', 'image', 'option_a', 'option_b', 'option_c', 'option_d', 'answer', 'explanation'];
const TE_COLS = ['question_te', 'passage_te', 'assertion_te', 'reason_te', 'option_a_te', 'option_b_te', 'option_c_te', 'option_d_te'];
const FRIENDLY: Record<string, string> = {
  number: 'Number', type: 'Type', question: 'Question', passage: 'Passage', assertion: 'Assertion', reason: 'Reason', list_1: 'List I', list_2: 'List II',
  image: 'Image', option_a: 'Option A', option_b: 'Option B', option_c: 'Option C', option_d: 'Option D', answer: 'Answer', explanation: 'Explanation',
  question_te: 'Question (Telugu)', passage_te: 'Passage (Telugu)', assertion_te: 'Assertion (Telugu)', reason_te: 'Reason (Telugu)',
  option_a_te: 'Option A (Telugu)', option_b_te: 'Option B (Telugu)', option_c_te: 'Option C (Telugu)', option_d_te: 'Option D (Telugu)',
};

export function sheetRows(kind: TemplateKind, lang: TemplateLang): string[][] {
  const cols = lang === 'bi' ? [...BASE_COLS, ...TE_COLS] : BASE_COLS;
  return [cols, ...rowsFor(kind, lang).map(({ type, s }, i) => {
    const o = optionsFor(type, s, lang);
    const v: Record<string, string> = {
      number: String(i + 1), type: TYPE_TITLES[type], question: s.question, passage: s.passage ?? '', assertion: s.assertion ?? '', reason: s.reason ?? '',
      list_1: (s.list1 ?? []).join(' | '), list_2: (s.list2 ?? []).join(' | '), image: s.image ?? '',
      option_a: o[0] ?? '', option_b: o[1] ?? '', option_c: o[2] ?? '', option_d: o[3] ?? '', answer: s.answer, explanation: s.explanation ?? '',
      question_te: s.te?.question ?? '', passage_te: s.te?.passage ?? '', assertion_te: s.te?.assertion ?? '', reason_te: s.te?.reason ?? '',
      option_a_te: s.te?.options?.[0] ?? '', option_b_te: s.te?.options?.[1] ?? '', option_c_te: s.te?.options?.[2] ?? '', option_d_te: s.te?.options?.[3] ?? '',
    };
    return cols.map((c) => v[c]);
  })];
}

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export const toCsvText = (rows: string[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (i: number) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));

/** A small .xlsx with a bold header row, sized columns and a second "How to fill" sheet. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function buildXlsx(JSZip: any, sheets: { name: string; rows: string[][]; widths?: number[] }[]): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDE9FF"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs></styleSheet>`);
  sheets.forEach((sh, si) => {
    const cols = sh.widths ? `<cols>${sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const body = sh.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => `<c r="${colName(ci)}${ri + 1}" t="inlineStr" s="${ri === 0 && si === 0 ? 1 : 2}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join('')}</row>`).join('');
    zip.file(`xl/worksheets/sheet${si + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${si === 0 ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : ''}${cols}<sheetData>${body}</sheetData></worksheet>`);
  });
  return zip.generateAsync({ type: 'uint8array' });
}

/* ---------------- text (Word / PDF / .txt) ---------------- */

/** The paper as lines, in the format the Word / PDF / text reader understands. */
export function paperLines(kind: TemplateKind, lang: TemplateLang, withNotes = true): string[] {
  const te = lang === 'te';
  // Standard English keywords in every language: only questions and options are in Telugu.
  const K = { passage: 'Passage', question: 'Question', assertion: 'Assertion (A)', reason: 'Reason (R)', list1: 'List I', list2: 'List II', image: 'Image', answer: 'Answer', explanation: 'Explanation' };
  const out: string[] = withNotes ? [...howToFill(kind, lang), ''] : [];
  templateRows(kind).forEach(({ type, s: original }, i) => {
    const s = te ? inTelugu(original) : original;
    const n = i + 1;
    const opts = optionsOf(type, s);
    const tag = `[${TYPE_TITLES[type]}]`;
    if (type === 'passage') { out.push(`${n}. ${tag}`, `${K.passage}: ${s.passage}`, `${K.question}: ${s.question}`); }
    else if (type === 'assertion') { out.push(`${n}. ${tag} ${s.question}`, `${K.assertion}: ${s.assertion}`, `${K.reason}: ${s.reason}`); }
    else if (type === 'match') { out.push(`${n}. ${tag} ${s.question}`, `${K.list1}: ${(s.list1 ?? []).join(' | ')}`, `${K.list2}: ${(s.list2 ?? []).join(' | ')}`); }
    else { out.push(`${n}. ${tag} ${s.question}`); if (type === 'image') out.push(`${K.image}: ${s.image}`); }
    if (lang === 'bi' && original.te?.question) out.push(`${n}. ${original.te.question}`);
    if (type !== 'truefalse' && type !== 'assertion') {
      opts.forEach((o, k) => out.push(`${'ABCDEF'[k]}) ${o}`));
      if (lang === 'bi' && original.te?.options && type !== 'match') original.te.options.forEach((o, k) => out.push(`${'ABCDEF'[k]}) ${o}`));
    }
    out.push(`${K.answer}: ${s.answer.replace(',', ', ')}`);
    if (s.explanation) out.push(`${K.explanation}: ${s.explanation}`);
    out.push('');
  });
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function buildDocx(JSZip: any, lines: string[]): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  const para = (l: string) => {
    const bold = /^\d+\.\s/.test(l) || /^Answer:/.test(l);
    const font = /[ఀ-౿]/.test(l) ? '<w:rFonts w:ascii="Nirmala UI" w:hAnsi="Nirmala UI" w:cs="Nirmala UI"/>' : '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
    return `<w:p><w:pPr><w:spacing w:after="60"/></w:pPr>${l ? `<w:r><w:rPr>${font}${bold ? '<w:b/>' : ''}<w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${esc(l)}</w:t></w:r>` : ''}</w:p>`;
  };
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${lines.map(para).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: 'uint8array' });
}

/** A text PDF (English only: the built-in PDF fonts have no Telugu letters). Long lines wrap. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function buildPdf(PDFLib: any, lines: string[]): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = 10.5, lead = 15, margin = 50, W = 595.28, H = 841.89, maxW = W - margin * 2;
  let page = doc.addPage([W, H]);
  let y = H - margin;
  const ascii = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '');
  for (const raw of lines) {
    const l = ascii(raw);
    const f = /^\d+\.\s/.test(l) || /^Answer:/.test(l) ? bold : font;
    const words = l.split(' ');
    const wrapped: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (f.widthOfTextAtSize(next, size) > maxW && cur) { wrapped.push(cur); cur = w; } else cur = next;
    }
    wrapped.push(cur);
    for (const w of wrapped) {
      if (y < margin) { page = doc.addPage([W, H]); y = H - margin; }
      if (w) page.drawText(w, { x: margin, y, size, font: f, color: rgb(0.09, 0.09, 0.22) });
      y -= lead;
    }
  }
  return doc.save();
}

/* ---------------- JSON ---------------- */

export function jsonTemplate(kind: TemplateKind, lang: TemplateLang): string {
  const bilingual = lang === 'bi';
  const list = rowsFor(kind, lang).map(({ type, s }, i) => {
    const o: Record<string, unknown> = { number: i + 1, type: TYPE_TITLES[type], question: s.question };
    if (s.passage) o.passage = s.passage;
    if (s.assertion) { o.assertion = s.assertion; o.reason = s.reason; }
    if (s.list1) { o.list_1 = s.list1; o.list_2 = s.list2; }
    if (s.image) o.image = s.image;
    if (type !== 'truefalse' && type !== 'assertion') o.options = s.options;
    o.answer = type === 'multiple' ? s.answer.split(',') : s.answer;
    if (s.explanation) o.explanation = s.explanation;
    if (bilingual && s.te) {
      o.question_te = s.te.question;
      if (s.te.passage) o.passage_te = s.te.passage;
      if (s.te.assertion) { o.assertion_te = s.te.assertion; o.reason_te = s.te.reason; }
      if (s.te.options && type !== 'truefalse' && type !== 'assertion') o.options_te = s.te.options;
    }
    return o;
  });
  return JSON.stringify(list, null, 2) + '\n';
}

/* ---------------- answer sheet ---------------- */

/** Answers for the "all types" example paper, in the forms each type uses. */
export function answerSheetRows(): string[][] {
  return [['number', 'answer'], ...templateRows('all').map(({ s }, i) => [String(i + 1), s.answer])];
}
export const answerSheetLines = () => ['Medha Mitra answer sheet template. One line per question: number - answer.', 'Use one letter (B), several letters for multiple correct (A, C), or True / False.', '', ...answerSheetRows().slice(1).map(([n, a]) => `${n} - ${a.replace(',', ', ')}`)];

/* ---------------- one call for any template ---------------- */

export interface BuiltFile { filename: string; mime: string; data: Uint8Array | string }

const MIME: Record<TemplateFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv;charset=utf-8', json: 'application/json',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pdf: 'application/pdf', txt: 'text/plain;charset=utf-8',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function buildTemplate(kind: TemplateKind | 'answers', format: TemplateFormat, lang: TemplateLang, libs: { JSZip?: any; PDFLib?: any }): Promise<BuiltFile> {
  if (format === 'pdf' && lang !== 'en' && kind !== 'answers') throw new Error('PDF templates are English only: the built-in PDF fonts have no Telugu letters. Choose Word, Excel, CSV, JSON or text.');
  const base = kind === 'answers' ? 'answer-sheet' : `${kind === 'all' ? 'all-types' : TYPE_CODES[kind]}${lang === 'bi' ? '-english-telugu' : lang === 'te' ? '-telugu-only' : ''}`;
  const filename = `medha-mitra-${base}-template.${format}`;
  const mime = MIME[format];
  if (kind === 'answers') {
    if (format === 'csv') return { filename, mime, data: toCsvText(answerSheetRows()) };
    if (format === 'xlsx') return { filename, mime, data: await buildXlsx(libs.JSZip, [{ name: 'Answers', rows: answerSheetRows(), widths: [10, 16] }]) };
    if (format === 'json') return { filename, mime, data: JSON.stringify(Object.fromEntries(answerSheetRows().slice(1)), null, 2) + '\n' };
    if (format === 'docx') return { filename, mime, data: await buildDocx(libs.JSZip, answerSheetLines()) };
    if (format === 'pdf') return { filename, mime, data: await buildPdf(libs.PDFLib, answerSheetLines()) };
    return { filename, mime, data: answerSheetLines().join('\n') + '\n' };
  }
  if (format === 'csv') return { filename, mime, data: toCsvText(sheetRows(kind, lang)) };
  if (format === 'xlsx') {
    const rows = sheetRows(kind, lang);
    const header = rows[0].map((c) => FRIENDLY[c] ?? c);
    const widths = rows[0].map((c) => (/question|passage|assertion|reason|explanation/.test(c) ? 42 : /list/.test(c) ? 30 : /option/.test(c) ? 22 : c === 'type' ? 12 : 10));
    return { filename, mime, data: await buildXlsx(libs.JSZip, [
      { name: 'Questions', rows: [header, ...rows.slice(1)], widths },
      { name: 'How to fill', rows: howToFill(kind, lang).map((l) => [l]), widths: [120] },
    ]) };
  }
  if (format === 'json') return { filename, mime, data: jsonTemplate(kind, lang) };
  if (format === 'docx') return { filename, mime, data: await buildDocx(libs.JSZip, paperLines(kind, lang)) };
  if (format === 'pdf') return { filename, mime, data: await buildPdf(libs.PDFLib, paperLines(kind, 'en')) };
  return { filename, mime, data: paperLines(kind, lang).join('\n') + '\n' };
}

/** The readme inside the "every template" zip. */
export const TEMPLATES_README = [...howToFill('all'), '', ...howToFill('all', 'te').slice(2, 3), '',
  'Folders: English (every format), English and Telugu, Telugu only (every format except PDF: the built-in PDF fonts have no Telugu letters), and Answer sheet.'].join('\n');

/* ---------------- quizzes: question and answer, or true or false ---------------- */

export type QuizTemplatePool = 'today' | 'quiz' | 'kids';
export type QuizTemplateKind = 'single' | 'truefalse' | 'mixed';
export const QUIZ_POOL_NAMES: Record<QuizTemplatePool, string> = { today: 'Today’s quiz', quiz: 'Quiz', kids: 'Kids quiz' };
export const QUIZ_KIND_NAMES: Record<QuizTemplateKind, string> = { single: 'Question and answer', truefalse: 'True or false', mixed: 'Mixed (question and answer, true or false)' };

interface QuizSample { kind: 'single' | 'truefalse'; question: string; answer: string; explanation: string; te: { question: string; answer: string } }
/** Samples per quiz: simple ones for kids, general knowledge for the others. */
const QUIZ_SAMPLES: Record<QuizTemplatePool, QuizSample[]> = {
  kids: [
    { kind: 'single', question: 'What colour is the sky on a clear day?', answer: 'Blue', explanation: '', te: { question: 'నిర్మలమైన రోజున ఆకాశం ఏ రంగులో ఉంటుంది?', answer: 'నీలం' } },
    { kind: 'single', question: 'How many legs does a cat have?', answer: 'Four', explanation: '', te: { question: 'పిల్లికి ఎన్ని కాళ్ళు ఉంటాయి?', answer: 'నాలుగు' } },
    { kind: 'truefalse', question: 'A fish can fly.', answer: 'False', explanation: 'Fish swim in water.', te: { question: 'చేప ఎగరగలదు.', answer: 'తప్పు' } },
    { kind: 'truefalse', question: 'The Sun rises in the east.', answer: 'True', explanation: '', te: { question: 'సూర్యుడు తూర్పున ఉదయిస్తాడు.', answer: 'నిజం' } },
  ],
  today: [
    { kind: 'single', question: 'What is the capital of India?', answer: 'New Delhi', explanation: '', te: { question: 'భారతదేశ రాజధాని ఏది?', answer: 'న్యూఢిల్లీ' } },
    { kind: 'single', question: 'Which planet is known as the Red Planet?', answer: 'Mars', explanation: 'Iron oxide on its surface makes it look red.', te: { question: 'అరుణ గ్రహం అని ఏ గ్రహాన్ని పిలుస్తారు?', answer: 'అంగారకుడు' } },
    { kind: 'truefalse', question: 'The Sun is a star.', answer: 'True', explanation: '', te: { question: 'సూర్యుడు ఒక నక్షత్రం.', answer: 'నిజం' } },
    { kind: 'truefalse', question: 'The Ganga flows into the Arabian Sea.', answer: 'False', explanation: 'It flows into the Bay of Bengal.', te: { question: 'గంగా నది అరేబియా సముద్రంలో కలుస్తుంది.', answer: 'తప్పు' } },
  ],
  quiz: [
    { kind: 'single', question: 'Who wrote the national anthem of India?', answer: 'Rabindranath Tagore', explanation: '', te: { question: 'భారత జాతీయ గీతాన్ని ఎవరు రచించారు?', answer: 'రవీంద్రనాథ్ ఠాగూర్' } },
    { kind: 'single', question: 'Which is the largest ocean?', answer: 'Pacific Ocean', explanation: '', te: { question: 'అతిపెద్ద మహాసముద్రం ఏది?', answer: 'పసిఫిక్ మహాసముద్రం' } },
    { kind: 'truefalse', question: 'Water boils at 100 °C at sea level.', answer: 'True', explanation: '', te: { question: 'సముద్ర మట్టం వద్ద నీరు 100 °C వద్ద మరుగుతుంది.', answer: 'నిజం' } },
    { kind: 'truefalse', question: 'The Moon has its own light.', answer: 'False', explanation: 'It reflects sunlight.', te: { question: 'చంద్రునికి సొంత కాంతి ఉంది.', answer: 'తప్పు' } },
  ],
};
const quizSamples = (pool: QuizTemplatePool, kind: QuizTemplateKind) => QUIZ_SAMPLES[pool].filter((x) => kind === 'mixed' || x.kind === kind);

export function quizHowToFill(lang: TemplateLang = 'en', pool: QuizTemplatePool = 'quiz', kind: QuizTemplateKind = 'single'): string[] {
  return [
    `Medha Mitra ${QUIZ_POOL_NAMES[pool]} template: ${QUIZ_KIND_NAMES[kind]}${lang === 'bi' ? ', English + Telugu' : lang === 'te' ? ', Telugu only' : ', English only'}.`,
    ...(kind !== 'truefalse' ? ['Question and answer: write each question and its answer. No options: the quiz shows the question, then the answer.'] : []),
    ...(kind !== 'single' ? ['True or false: write a statement; the answer is True or False.'] : []),
    ...(kind === 'mixed' ? ['Type column: Question and answer, or True or false.'] : []),
    ...(lang === 'bi' ? ['English + Telugu: add the question and its answer in Telugu too (Question (Telugu), Answer (Telugu)). True or false answers stay True / False.'] : []),
    ...(lang === 'te' ? ['Telugu only: write each question and its answer in Telugu. Everything else stays as in this template, in English: column names, Type, True / False answers and Explanation.'] : []),
    `Upload the file in Admin > Upload papers, after choosing ${QUIZ_POOL_NAMES[pool]}.`,
  ];
}

export function quizSheetRows(lang: TemplateLang, pool: QuizTemplatePool = 'quiz', kind: QuizTemplateKind = 'single'): string[][] {
  const bi = lang === 'bi';
  const cols = [...(kind === 'mixed' ? ['number', 'type'] : ['number']), 'question', 'answer', ...(bi ? ['question_te', 'answer_te'] : []), 'explanation'];
  return [cols, ...quizSamples(pool, kind).map((x, i) => {
    const te = lang === 'te';
    const tf = x.kind === 'truefalse';
    const v: Record<string, string> = { number: String(i + 1), type: tf ? 'True or false' : 'Question and answer', question: te ? x.te.question : x.question, answer: te && !tf ? x.te.answer : x.answer,
      question_te: x.te.question, answer_te: tf ? '' : x.te.answer, explanation: x.explanation };
    return cols.map((c) => v[c]);
  })];
}

export function quizPaperLines(lang: TemplateLang, withNotes = true, pool: QuizTemplatePool = 'quiz', kind: QuizTemplateKind = 'single'): string[] {
  const out: string[] = withNotes ? [...quizHowToFill(lang, pool, kind), ''] : [];
  quizSamples(pool, kind).forEach((x, i) => {
    const tf = x.kind === 'truefalse';
    const tag = kind === 'mixed' ? (tf ? '[True or false] ' : '[Question and answer] ') : '';
    out.push(`${i + 1}. ${tag}${lang === 'te' ? x.te.question : x.question}`);
    if (lang === 'bi') out.push(`${i + 1}. ${x.te.question}`);
    out.push(`Answer: ${lang === 'te' && !tf ? x.te.answer : x.answer}`);
    if (lang === 'bi' && !tf) out.push(`Answer: ${x.te.answer}`);
    if (x.explanation) out.push(`Explanation: ${x.explanation}`);
    out.push('');
  });
  return out;
}

const QUIZ_FILE: Record<QuizTemplatePool, string> = { today: 'todays-quiz', quiz: 'quiz', kids: 'kids-quiz' };
const QUIZ_KIND_FILE: Record<QuizTemplateKind, string> = { single: 'question-and-answer', truefalse: 'true-or-false', mixed: 'mixed' };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function buildQuizTemplate(format: TemplateFormat, lang: TemplateLang, libs: { JSZip?: any; PDFLib?: any }, pool: QuizTemplatePool = 'quiz', kind: QuizTemplateKind = 'single'): Promise<BuiltFile> {
  if (format === 'pdf' && lang !== 'en') throw new Error('PDF templates are English only: the built-in PDF fonts have no Telugu letters. Choose Word, Excel, CSV, JSON or text.');
  const filename = `medha-mitra-${QUIZ_FILE[pool]}-${QUIZ_KIND_FILE[kind]}${lang === 'bi' ? '-english-telugu' : lang === 'te' ? '-telugu-only' : ''}-template.${format}`;
  const mime = MIME[format];
  const rows = quizSheetRows(lang, pool, kind);
  if (format === 'csv') return { filename, mime, data: toCsvText(rows) };
  if (format === 'xlsx') {
    const names: Record<string, string> = { number: 'Number', type: 'Type', question: 'Question', answer: 'Answer', question_te: 'Question (Telugu)', answer_te: 'Answer (Telugu)', explanation: 'Explanation' };
    return { filename, mime, data: await buildXlsx(libs.JSZip, [
      { name: 'Questions', rows: [rows[0].map((c) => names[c] ?? c), ...rows.slice(1)], widths: rows[0].map((c) => (/question|explanation/.test(c) ? 44 : /answer/.test(c) ? 24 : 10)) },
      { name: 'How to fill', rows: quizHowToFill(lang, pool, kind).map((l) => [l]), widths: [120] },
    ]) };
  }
  if (format === 'json') {
    const list = rows.slice(1).map((r) => Object.fromEntries(rows[0].map((c, k) => [c, c === 'number' ? Number(r[k]) : r[k]]).filter(([, v]) => v !== '')));
    return { filename, mime, data: JSON.stringify(list, null, 2) + '\n' };
  }
  if (format === 'docx') return { filename, mime, data: await buildDocx(libs.JSZip, quizPaperLines(lang, true, pool, kind)) };
  if (format === 'pdf') return { filename, mime, data: await buildPdf(libs.PDFLib, quizPaperLines('en', true, pool, kind)) };
  return { filename, mime, data: quizPaperLines(lang, true, pool, kind).join('\n') + '\n' };
}
