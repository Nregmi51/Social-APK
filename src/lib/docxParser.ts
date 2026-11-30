import JSZip from 'jszip';
import type {
  ContentBlock,
  LessonModule,
  MarksCategory,
  QAItem,
  TextRun,
  UnitDocument,
} from '../types/study';

interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: 'root', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  const tagRegex = /<(\/?)([\w:-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(xml)) !== null) {
    if (match[5] !== undefined) {
      const parent = stack[stack.length - 1];
      if (parent) {
        parent.text += decodeXmlEntities(match[5]);
      }
      continue;
    }

    const isClosing = match[1] === '/';
    const name = match[2];
    const attrStr = match[3] || '';
    const isSelfClosing = match[4] === '/';

    if (name.startsWith('?') || name.startsWith('!')) {
      continue;
    }

    if (isClosing) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].name === name) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const attrs: Record<string, string> = {};
    const attrRegex = /([\w:-]+)="([^"]*)"/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
      attrs[attrMatch[1]] = decodeXmlEntities(attrMatch[2]);
    }

    const node: XmlNode = { name, attrs, children: [], text: '' };
    stack[stack.length - 1].children.push(node);
    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function findChild(node: XmlNode, name: string): XmlNode | undefined {
  return node.children.find((c) => c.name === name);
}

function findAll(node: XmlNode, name: string): XmlNode[] {
  const res: XmlNode[] = [];
  for (const c of node.children) {
    if (c.name === name) res.push(c);
    res.push(...findAll(c, name));
  }
  return res;
}

function extractRunsFromParagraph(pNode: XmlNode): { text: string; runs: TextRun[] } {
  const runs: TextRun[] = [];
  for (const child of pNode.children) {
    if (child.name === 'w:r') {
      const rPr = findChild(child, 'w:rPr');
      const bold = rPr ? Boolean(findChild(rPr, 'w:b')) : false;
      const italic = rPr ? Boolean(findChild(rPr, 'w:i')) : false;
      let runText = '';
      for (const rc of child.children) {
        if (rc.name === 'w:t') runText += rc.text;
        else if (rc.name === 'w:tab') runText += ' ';
        else if (rc.name === 'w:br') runText += '\n';
      }
      if (runText) {
        const last = runs[runs.length - 1];
        if (last && Boolean(last.bold) === bold && Boolean(last.italic) === italic) {
          last.text += runText;
        } else {
          runs.push({ text: runText, bold, italic });
        }
      }
    } else if (child.name === 'w:hyperlink') {
      const linkRuns = extractRunsFromParagraph(child);
      runs.push(...linkRuns.runs);
    }
  }
  const text = runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
  return { text, runs };
}

export function devanagariToArabic(input: string): string {
  const map: Record<string, string> = {
    '०': '0',
    '१': '1',
    '२': '2',
    '३': '3',
    '४': '4',
    '५': '5',
    '६': '6',
    '७': '7',
    '८': '8',
    '९': '9',
  };
  return input.replace(/[०-९]/g, (ch) => map[ch] ?? ch);
}

const KNOWN_UNIT_TITLES: Record<number, { en: string; ne: string }> = {
  1: { en: 'Concept of Social Studies & Life Skill Education', ne: 'सामाजिक अध्ययन तथा जीवनोपयोगी शिक्षाको अवधारणा' },
  2: { en: 'Digital Skills & General Research Skills', ne: 'जीवनोपयोगी सिपका रूपमा डिजिटल सिपहरू तथा सामान्य अनुसन्धान सिपहरू' },
  3: { en: 'Life Skills: Creativity, Critical Thinking & Self-Awareness', ne: 'जीवनोपयोगी सिप : सिर्जनशीलता, समालोचनात्मक चिन्तन र आत्मबोध' },
  4: { en: 'Social Diversity, Inclusion & Harmony', ne: 'समाज, सामाजिक विविधता र सद्भाव' },
  5: { en: 'Geography and Social Life', ne: 'भूगोल र सामाजिक जीवन' },
  6: { en: 'History of Nepal', ne: 'नेपालको इतिहास' },
  7: { en: 'Social Identity and Diversity', ne: 'सामाजिक पहिचान र विविधता' },
  8: { en: 'Constitution, Rights & Civic Awareness', ne: 'संविधान, नागरिक सचेतना र शासन प्रणाली' },
  9: { en: 'Urbanization and Migration', ne: 'सहरीकरण र बसाइँसराइ' },
  10: { en: 'Economy and Development', ne: 'अर्थतन्त्र र विकास' },
  11: { en: 'Education and Social Development', ne: 'शिक्षा र सामाजिक विकास' },
};

interface RawElement {
  kind: 'p' | 'tbl';
  style: string;
  isList: boolean;
  shdFill?: string;
  hasBorder?: boolean;
  text: string;
  runs: TextRun[];
  rows?: { text: string; paragraphs: { text: string; runs: TextRun[]; isList: boolean }[] }[][];
}

function parseTable(tblNode: XmlNode) {
  const trs = tblNode.children.filter((c) => c.name === 'w:tr');
  const rows: { text: string; paragraphs: { text: string; runs: TextRun[]; isList: boolean }[] }[][] = [];
  for (const tr of trs) {
    const tcs = tr.children.filter((c) => c.name === 'w:tc');
    const rowCells: { text: string; paragraphs: { text: string; runs: TextRun[]; isList: boolean }[] }[] = [];
    for (const tc of tcs) {
      const paragraphs: { text: string; runs: TextRun[]; isList: boolean }[] = [];
      for (const child of tc.children) {
        if (child.name === 'w:p') {
          const pPr = findChild(child, 'w:pPr');
          const isList = pPr ? Boolean(findChild(pPr, 'w:numPr')) : false;
          const { text, runs } = extractRunsFromParagraph(child);
          if (text) {
            paragraphs.push({ text, runs, isList });
          }
        }
      }
      const cellText = paragraphs.map((p) => p.text).join('\n').trim();
      rowCells.push({ text: cellText, paragraphs });
    }
    if (rowCells.some((c) => c.text.length > 0)) {
      rows.push(rowCells);
    }
  }
  return rows;
}

function detectMarks(text: string): { marks: MarksCategory; marksLabel: string } {
  const norm = devanagariToArabic(text);
  if (/8\s*(अङ्क|mark|marks)/i.test(norm) || /समूह\s*['"‘]?(ग|g)['"’]?/i.test(norm) || /लामो/i.test(norm)) {
    return { marks: '8', marksLabel: '८ अङ्क (Long)' };
  }
  if (/5\s*(अङ्क|mark|marks)/i.test(norm) || /समूह\s*['"‘]?(ख|b)['"’]?/i.test(norm) || /छोटो प्रश्न/i.test(norm)) {
    return { marks: '5', marksLabel: '५ अङ्क (Short)' };
  }
  if (/1[\-–]?\s*2?\s*(अङ्क|mark|marks)/i.test(norm) || /अति\s*(छोटो|सङ्क्षिप्त)/i.test(norm) || /समूह\s*['"‘]?(क|a)['"’]?/i.test(norm)) {
    return { marks: '1', marksLabel: '१ अङ्क (Very Short)' };
  }
  if (/पाठ्यपुस्तक|अभ्यास|exercise/i.test(norm)) {
    return { marks: 'exercise', marksLabel: 'पाठ्यपुस्तक अभ्यास' };
  }
  return { marks: 'general', marksLabel: 'परीक्षा प्रश्न' };
}

function detectSourceTag(text: string): string {
  if (/पाठ्यपुस्तक|अभ्यास|textbook/i.test(text)) return 'Textbook Exercise';
  if (/NEB|बोर्ड|विगत|२०[७८][०-९]|model/i.test(text)) return 'NEB Past / Model';
  return 'Exam Note';
}

function isLessonStart(text: string, style: string): { lessonNumber: number; title: string; pages?: string } | null {
  const clean = text.replace(/^[📖📌📑📘🔹🔸•\-\s]+/, '').trim();
  // Match "पाठ १ : ...", "पाठ १ · ...", "२. पाठ १ : ...", "Lesson 1: ..."
  // Reject checklist lines or cross-references like "☐ पाठ १:", "पाठ ६ को ...", "पाठ १ देखि"
  if (/^[☐☑✓✔]/.test(clean)) return null;
  if (/पाठ\s+[०-९0-9]+\s+(को|का|की|देखि|मा|र|अन्तर्गत|सँग)/.test(clean)) return null;
  if (/(अभ्यास|प्रश्नहरू|प्रश्नोत्तर|मोडल)\s*[\(\[—\-:]/.test(clean) && !/^पाठ\s+[०-९0-9]+/.test(clean)) return null;

  const npMatch = clean.match(/^(?:[०-९0-9]+\.\s*)?पाठ\s*([०-९0-9]+)\s*[:–—·\-]\s*(.+)$/);
  if (npMatch) {
    const num = parseInt(devanagariToArabic(npMatch[1]), 10);
    if (!Number.isNaN(num) && num >= 1 && num <= 25) {
      let rawTitle = npMatch[2].trim();
      let pages: string | undefined;
      const pageMatch = rawTitle.match(/\(([^)]*पृष्ठ[^)]*)\)\s*$/);
      if (pageMatch) {
        pages = pageMatch[1].trim();
        rawTitle = rawTitle.replace(/\(([^)]*पृष्ठ[^)]*)\)\s*$/, '').trim();
      }
      if (rawTitle.length > 2 && !/का प्रश्न/.test(rawTitle)) {
        return { lessonNumber: num, title: rawTitle, pages };
      }
    }
  }

  // Fallback for "पाठ १ – शीर्षक" with just space/dash or Heading1
  const npDash = clean.match(/^पाठ\s*([०-९0-9]+)\s+(.+)$/);
  if (npDash && (style === 'Heading1' || clean.includes('–') || clean.includes('—') || clean.includes('·'))) {
    const num = parseInt(devanagariToArabic(npDash[1]), 10);
    const rawTitle = npDash[2].replace(/^[–—·\-:]\s*/, '').trim();
    if (!Number.isNaN(num) && rawTitle.length > 2 && !/^(का|को|की|देखि|र)\s/.test(rawTitle)) {
      return { lessonNumber: num, title: rawTitle };
    }
  }

  const enMatch = clean.match(/^Lesson\s*(\d+)\s*[:–—·\-]\s*(.+)$/i);
  if (enMatch && (style === 'Heading1' || style === 'Heading2' || clean.length < 110)) {
    const num = parseInt(enMatch[1], 10);
    const rawTitle = enMatch[2].trim();
    if (!Number.isNaN(num) && rawTitle.length > 2 && !/questions/i.test(rawTitle)) {
      return { lessonNumber: num, title: rawTitle };
    }
  }

  return null;
}

function isQASectionHeading(text: string): boolean {
  const t = text.trim();
  if (t.length > 140) return false;
  return (
    /Questions on Lesson/i.test(t) ||
    /अभ्यास\s*\(पाठ/.test(t) ||
    /अभ्यास प्रश्नोत्तर/.test(t) ||
    /पाठ्यपुस्तकको अभ्यास/.test(t) ||
    /पाठ्यपुस्तकका अभ्यास/.test(t) ||
    /मोडल प्रश्नोत्तर/.test(t) ||
    /सम्भावित प्रश्न/.test(t) ||
    /प्रश्न बैंक/.test(t) ||
    /प्रश्न संग्रह/.test(t) ||
    /प्रश्न सङ्ग्रह/.test(t) ||
    /समूह\s*['"‘]?[कखग]['"’]?\s*[—\-–]/.test(t) ||
    /Master list by marks/i.test(t)
  );
}

function isQuestionLine(text: string, runs: TextRun[]): boolean {
  const t = text.trim();
  if (t.length < 6 || t.length > 260) return false;
  if (/^(?:[कखगघङचछजझञ]|[०-९0-9]+|[a-zA-Z])\s*[\)\.]\s+/.test(t) && (t.includes('?') || t.includes('होस्') || t.includes('गर्नुहोस्') || t.includes('लेख्नुहोस्') || t.includes('बताउनुहोस्') || t.includes('दिनुहोस्') || t.includes('देखाउनुहोस्'))) {
    return true;
  }
  if (/^(?:\([कखगघङ]\)|प्रश्न\s*[०-९0-9]*\s*[:\.—\-]|Q\.?\s*\d*[:\.\)])/i.test(t)) {
    return true;
  }
  const allBold = runs.length > 0 && runs.every((r) => r.bold || !r.text.trim());
  if (allBold && (t.endsWith('?') || t.endsWith('? '))) {
    return true;
  }
  return false;
}

function cleanQuestionText(raw: string): string {
  return raw
    .replace(/★[^★]*★/g, '')
    .replace(/^\s*📌\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeSlugId(prefix: string, idx: number, text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return `${prefix}-${idx}-${Math.abs(hash).toString(36)}`;
}

function tableToBlocks(rows: NonNullable<RawElement['rows']>): ContentBlock[] {
  if (rows.length === 0) return [];
  if (rows.length === 1 && rows[0].length === 1) {
    const cell = rows[0][0];
    const text = cell.text;
    const isWarn = text.includes('⚠') || /Honest note/i.test(text);
    const isHighlight = text.includes('★') || text.includes('📌');
    return [
      {
        type: 'paragraph',
        text,
        isCallout: true,
        calloutTone: isWarn ? 'warning' : isHighlight ? 'highlight' : 'info',
      },
    ];
  }
  const headers = rows[0].map((c) => c.text);
  const bodyRows = rows.slice(1).map((r) => r.map((c) => c.text));
  return [{ type: 'table', headers, rows: bodyRows }];
}

function flushListBuffer(
  listBuf: { text: string; runs: TextRun[]; level: number }[],
  target: ContentBlock[]
) {
  if (listBuf.length > 0) {
    target.push({ type: 'list', items: [...listBuf] });
    listBuf.length = 0;
  }
}

function parseLessonBannerTable(
  rows: NonNullable<RawElement['rows']>
): { lessonNumber: number; title: string; subtitle?: string; pages?: string } | null {
  if (rows.length !== 1) return null;
  const allParagraphs = rows[0].flatMap((cell) => cell.paragraphs.map((p) => p.text.trim())).filter(Boolean);
  const joined = allParagraphs.join(' ').trim();
  if (!joined || joined.length > 260) return null;
  if (/^(💡|⚠|📌|Unit\s+\d+|एकाइ\s+[०-९0-9]+)/i.test(joined)) return null;

  // Match "पाठ ५" or "Lesson 5"
  const norm = devanagariToArabic(joined);
  const npMatch = norm.match(/पाठ\s*(\d+)/);
  const enMatch = norm.match(/Lesson\s*(\d+)/i);
  const lessonNumber = npMatch ? parseInt(npMatch[1], 10) : enMatch ? parseInt(enMatch[1], 10) : NaN;
  if (Number.isNaN(lessonNumber) || lessonNumber < 1 || lessonNumber > 25) return null;

  // Ensure it's actually a lesson header, not a cross-reference sentence
  const looksLikeHeader =
    allParagraphs.some((p) => /^(पाठ\s*[०-९0-9]+|Lesson\s*\d+)/i.test(p.trim())) ||
    (npMatch !== null && enMatch !== null);
  if (!looksLikeHeader) return null;

  let subtitle: string | undefined;
  let title = '';
  let pages: string | undefined;

  for (const p of allParagraphs) {
    const cleanP = p.trim();
    const pageMatch = cleanP.match(/(?:\(?\s*(?:पाठ्यपुस्तक\s*)?पृष्ठ\s*[^)]+\)?)/);
    if (pageMatch && cleanP.length < 45) {
      pages = pageMatch[0].replace(/[()]/g, '').trim();
      continue;
    }
    if (/^(पाठ\s*[०-९0-9]*|[०-९0-9]+)\s*$/.test(cleanP)) {
      continue;
    }
    const enLine = cleanP.match(/^Lesson\s*\d+\s*[:·–—\-]\s*(.+)$/i);
    if (enLine) {
      subtitle = enLine[1].trim();
      continue;
    }
    const npLine = cleanP.match(/^पाठ\s*[०-९0-9]+\s*[:·–—\-]\s*(.+)$/);
    if (npLine) {
      let t = npLine[1].trim();
      const inlinePages = t.match(/\(([^)]*पृष्ठ[^)]*)\)\s*$/);
      if (inlinePages) {
        pages = inlinePages[1].trim();
        t = t.replace(/\(([^)]*पृष्ठ[^)]*)\)\s*$/, '').trim();
      }
      title = t;
      continue;
    }
    if (!title && cleanP.length > 2) {
      title = cleanP;
    }
  }

  if (!title && subtitle) title = subtitle;
  if (!title) return null;
  return { lessonNumber, title, subtitle, pages };
}

function isUnitWideQASection(text: string): boolean {
  const t = text.trim();
  return (
    /सम्भावित प्रश्न.*\(एकाइ/.test(t) ||
    /^[०-९0-9]+\.\s*सम्भावित प्रश्न/.test(t) ||
    /Master list by marks/i.test(t) ||
    /Online past\/model questions/i.test(t) ||
    /समूह\s*['"‘]?[कखग]['"’]?\s*[—\-–]/.test(t) ||
    /SECTION\s*2/i.test(t)
  );
}

export async function parseDocxUnit(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string,
  sha: string,
  sizeBytes: number
): Promise<UnitDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error(`Invalid DOCX archive: missing word/document.xml in ${fileName}`);
  }
  const xmlText = await docXmlFile.async('string');
  const root = parseXml(xmlText);
  const docNode = findChild(root, 'w:document') || root;
  const bodyNode = findChild(docNode, 'w:body') || docNode;

  const unitMatch = devanagariToArabic(fileName).match(/(\d+)/);
  const unitNumber = unitMatch ? parseInt(unitMatch[1], 10) : 99;
  const unitId = `unit-${unitNumber}`;

  const rawElements: RawElement[] = [];

  for (const child of bodyNode.children) {
    if (child.name === 'w:p') {
      const pPr = findChild(child, 'w:pPr');
      const pStyle = pPr ? findChild(pPr, 'w:pStyle')?.attrs['w:val'] || '' : '';
      const isList = pPr ? Boolean(findChild(pPr, 'w:numPr')) : false;
      const shdFill = pPr ? findChild(pPr, 'w:shd')?.attrs['w:fill'] : undefined;
      const hasBorder = pPr ? Boolean(findChild(pPr, 'w:pBdr')) : false;
      const { text, runs } = extractRunsFromParagraph(child);
      if (text) {
        rawElements.push({
          kind: 'p',
          style: pStyle,
          isList,
          shdFill,
          hasBorder,
          text,
          runs,
        });
      }
    } else if (child.name === 'w:tbl') {
      const rows = parseTable(child);
      if (rows.length > 0) {
        rawElements.push({
          kind: 'tbl',
          style: '',
          isList: false,
          text: '',
          runs: [],
          rows,
        });
      }
    }
  }

  // Extract Unit Title
  const known = KNOWN_UNIT_TITLES[unitNumber];
  let titleEn = known?.en || fileName.replace(/\.(docx|md)$/i, '').replace(/[-_]/g, ' ');
  let titleNe = known?.ne || `एकाइ ${unitNumber}`;

  for (const el of rawElements.slice(0, 12)) {
    const txt = el.kind === 'p' ? el.text : el.rows?.[0]?.[0]?.text || '';
    if (!txt) continue;
    const neUnitLine = txt.match(/एकाइ\s*[०-९0-9]+\s*[:·–—\-]\s*([^\n]+)/);
    if (neUnitLine && !known) {
      titleNe = neUnitLine[1].trim();
    }
    const enUnitLine = txt.match(/Unit\s*\d+\s*[:·–—\-]\s*([^\n]+)/i);
    if (enUnitLine && !known) {
      titleEn = enUnitLine[1].trim();
    }
  }

  const overviewBlocks: ContentBlock[] = [];
  const lessons: LessonModule[] = [];
  const qas: QAItem[] = [];
  const revisionChecklist: string[] = [];

  let currentLesson: LessonModule | null = null;
  let inQASection = false;
  let qaIsUnitWide = false;
  let currentMarksContext: { marks: MarksCategory; marksLabel: string } = {
    marks: 'general',
    marksLabel: 'परीक्षा प्रश्न',
  };
  let activeQA: QAItem | null = null;
  let listBuffer: { text: string; runs: TextRun[]; level: number }[] = [];

  const getActiveBlockTarget = (): ContentBlock[] => {
    if (activeQA) return activeQA.answerBlocks;
    if (currentLesson && !qaIsUnitWide) return currentLesson.blocks;
    return overviewBlocks;
  };

  const closeActiveQA = () => {
    if (activeQA) {
      flushListBuffer(listBuffer, activeQA.answerBlocks);
      if (activeQA.question.length > 3 && activeQA.answerBlocks.length > 0) {
        qas.push(activeQA);
        if (!qaIsUnitWide && currentLesson && activeQA.lessonNumber === currentLesson.lessonNumber) {
          currentLesson.qaIds.push(qaQAId(activeQA));
        }
      }
      activeQA = null;
    }
  };

  function qaQAId(q: QAItem) {
    return q.id;
  }

  for (let i = 0; i < rawElements.length; i++) {
    const el = rawElements[i];

    if (el.kind === 'p') {
      const { text, runs, style, isList, shdFill } = el;

      // Capture checklist items
      if (/^[☐☑]\s*/.test(text)) {
        const cleanChk = text.replace(/^[☐☑]\s*/, '').trim();
        if (cleanChk) revisionChecklist.push(cleanChk);
      }

      // Check Lesson Boundary
      const lessonHit = isLessonStart(text, style);
      if (lessonHit) {
        closeActiveQA();
        flushListBuffer(listBuffer, getActiveBlockTarget());
        inQASection = false;
        qaIsUnitWide = false;

        const existing = lessons.find((l) => l.lessonNumber === lessonHit.lessonNumber);
        if (existing) {
          if (/^[A-Za-z0-9\s·\-:]+$/.test(lessonHit.title)) {
            existing.subtitle = lessonHit.title;
          }
          currentLesson = existing;
        } else {
          currentLesson = {
            id: `${unitId}-lesson-${lessonHit.lessonNumber}`,
            unitId,
            lessonNumber: lessonHit.lessonNumber,
            title: lessonHit.title,
            pages: lessonHit.pages,
            blocks: [],
            qaIds: [],
            estimatedMinutes: 6,
          };
          lessons.push(currentLesson);
        }
        continue;
      }

      // Attach English subtitle immediately following a Nepali Lesson header
      if (
        currentLesson &&
        currentLesson.blocks.length === 0 &&
        !currentLesson.subtitle &&
        /^Lesson\s*\d+/i.test(text)
      ) {
        currentLesson.subtitle = text.replace(/^Lesson\s*\d+\s*[:·–—\-]\s*/i, '').trim();
        continue;
      }

      // Check if entering a Q&A section
      if (isQASectionHeading(text)) {
        closeActiveQA();
        flushListBuffer(listBuffer, getActiveBlockTarget());
        inQASection = true;
        qaIsUnitWide = isUnitWideQASection(text);
        currentMarksContext = detectMarks(text);

        const lessonRef = devanagariToArabic(text).match(/(?:Lesson|पाठ)\s*(\d+)/i);
        if (lessonRef) {
          qaIsUnitWide = false;
          const refNum = parseInt(lessonRef[1], 10);
          const matchedLesson = lessons.find((l) => l.lessonNumber === refNum);
          if (matchedLesson) {
            currentLesson = matchedLesson;
          }
        }
        continue;
      }

      // Detect marks sub-headings inside Q&A section
      if (
        inQASection &&
        (/अङ्कका.*प्रश्न/.test(text) || /समूह\s*['"‘]?[कखग]['"’]?/.test(text) || /पाठ्यपुस्तकका अभ्यास/.test(text))
      ) {
        closeActiveQA();
        flushListBuffer(listBuffer, getActiveBlockTarget());
        currentMarksContext = detectMarks(text);
        if (/समूह\s*['"‘]?[कखग]['"’]?/.test(text)) {
          qaIsUnitWide = true;
        }
        continue;
      }

      // Paragraph-based Question inside Q&A section
      if (inQASection && isQuestionLine(text, runs)) {
        closeActiveQA();
        flushListBuffer(listBuffer, getActiveBlockTarget());
        const qMarks = detectMarks(text);
        const marksInfo = qMarks.marks !== 'general' ? qMarks : currentMarksContext;
        activeQA = {
          id: makeSlugId(`${unitId}-qa`, qas.length + 1, text),
          unitId,
          lessonNumber: !qaIsUnitWide && currentLesson ? currentLesson.lessonNumber : null,
          lessonTitle: !qaIsUnitWide ? currentLesson?.title : undefined,
          marks: marksInfo.marks,
          marksLabel: marksInfo.marksLabel,
          sourceTag: detectSourceTag(text),
          question: cleanQuestionText(text),
          answerBlocks: [],
          isImportant: text.includes('★'),
        };
        continue;
      }

      if (inQASection && style === 'Heading1' && !isQASectionHeading(text)) {
        closeActiveQA();
        inQASection = false;
        qaIsUnitWide = false;
      }

      const target = getActiveBlockTarget();

      if (isList || /^[•▸▹▪]\s+/.test(text)) {
        listBuffer.push({
          text: text.replace(/^[•▸▹▪]\s+/, '').trim(),
          runs,
          level: 0,
        });
        continue;
      }

      flushListBuffer(listBuffer, target);

      const isHeading =
        style === 'Heading1' ||
        style === 'Heading2' ||
        style === 'Heading3' ||
        (/^[A-Z]\.\s+/.test(text) && text.length < 95) ||
        (/^[१-९०-९]+\.\s+/.test(text) && text.length < 95 && !activeQA);

      if (isHeading) {
        const level = style === 'Heading1' ? 1 : style === 'Heading3' ? 3 : 2;
        target.push({
          type: 'heading',
          level,
          text,
          isImportant: text.includes('★'),
        });
      } else {
        const isCallout = Boolean(shdFill && shdFill !== 'auto' && shdFill !== 'FFFFFF') || text.startsWith('⚠') || text.startsWith('📌');
        target.push({
          type: 'paragraph',
          text,
          runs,
          isImportant: text.includes('★'),
          isCallout,
          calloutTone: text.includes('⚠') ? 'warning' : text.includes('★') || text.includes('📌') ? 'highlight' : 'info',
        });
      }
    } else if (el.kind === 'tbl' && el.rows) {
      const rows = el.rows;
      flushListBuffer(listBuffer, getActiveBlockTarget());

      // Pattern 0: 1-row Lesson Header Banner Table (used in Units 3, 4, 6, 8, 11)
      const bannerLesson = parseLessonBannerTable(rows);
      if (bannerLesson) {
        closeActiveQA();
        inQASection = false;
        qaIsUnitWide = false;
        const existing = lessons.find((l) => l.lessonNumber === bannerLesson.lessonNumber);
        if (existing) {
          currentLesson = existing;
        } else {
          currentLesson = {
            id: `${unitId}-lesson-${bannerLesson.lessonNumber}`,
            unitId,
            lessonNumber: bannerLesson.lessonNumber,
            title: bannerLesson.title,
            subtitle: bannerLesson.subtitle,
            pages: bannerLesson.pages,
            blocks: [],
            qaIds: [],
            estimatedMinutes: 6,
          };
          lessons.push(currentLesson);
        }
        continue;
      }

      // Pattern 1: 2-row Q&A card table (Row 0 = Question, Row 1 = Answer)
      const isTwoRowQA =
        rows.length === 2 &&
        rows[0].length === 1 &&
        rows[1].length === 1 &&
        (rows[0][0].text.includes('?') ||
          rows[0][0].text.includes('★') ||
          /प्रश्न|होस्|लेख्नुहोस्|बताउनुहोस्|दिनुहोस्/.test(rows[0][0].text)) &&
        rows[0][0].text.length < 320;

      if (isTwoRowQA) {
        closeActiveQA();
        const qRaw = rows[0][0].text;
        const marksInfo = detectMarks(qRaw);
        const finalMarks = marksInfo.marks !== 'general' ? marksInfo : currentMarksContext;

        const ansBlocks: ContentBlock[] = [];
        const ansListBuf: { text: string; runs: TextRun[]; level: number }[] = [];
        for (const p of rows[1][0].paragraphs) {
          if (p.isList || /^[•▸▹▪]\s+/.test(p.text)) {
            ansListBuf.push({ text: p.text.replace(/^[•▸▹▪]\s+/, '').trim(), runs: p.runs, level: 0 });
          } else {
            flushListBuffer(ansListBuf, ansBlocks);
            ansBlocks.push({ type: 'paragraph', text: p.text, runs: p.runs });
          }
        }
        flushListBuffer(ansListBuf, ansBlocks);

        const qa: QAItem = {
          id: makeSlugId(`${unitId}-qa`, qas.length + 1, qRaw),
          unitId,
          lessonNumber: !qaIsUnitWide && currentLesson ? currentLesson.lessonNumber : null,
          lessonTitle: !qaIsUnitWide ? currentLesson?.title : undefined,
          marks: finalMarks.marks,
          marksLabel: finalMarks.marksLabel,
          sourceTag: detectSourceTag(qRaw),
          question: cleanQuestionText(qRaw),
          answerBlocks: ansBlocks,
          isImportant: qRaw.includes('★'),
        };
        qas.push(qa);
        if (!qaIsUnitWide && currentLesson) {
          currentLesson.qaIds.push(qa.id);
        }
        continue;
      }

      // Pattern 2: Multi-row Q&A table (e.g. header contains प्रश्न and उत्तर)
      const headerRow = rows[0].map((c) => c.text);
      const qColIdx = headerRow.findIndex((h) => /प्रश्न|question/i.test(h));
      const aColIdx = headerRow.findIndex((h) => /उत्तर|answer|मुख्य बुँदा/i.test(h));

      if (qColIdx !== -1 && aColIdx !== -1 && qColIdx !== aColIdx && rows.length >= 2) {
        closeActiveQA();
        for (let r = 1; r < rows.length; r++) {
          const row = rows[r];
          const qText = row[qColIdx]?.text?.trim();
          const aCell = row[aColIdx];
          if (!qText || !aCell?.text?.trim()) continue;
          const marksInfo = detectMarks(qText + ' ' + headerRow.join(' '));
          const finalMarks = marksInfo.marks !== 'general' ? marksInfo : currentMarksContext;
          const qa: QAItem = {
            id: makeSlugId(`${unitId}-qa`, qas.length + 1, qText),
            unitId,
            lessonNumber: !qaIsUnitWide && currentLesson ? currentLesson.lessonNumber : null,
            lessonTitle: !qaIsUnitWide ? currentLesson?.title : undefined,
            marks: finalMarks.marks,
            marksLabel: finalMarks.marksLabel,
            sourceTag: detectSourceTag(qText + ' ' + headerRow.join(' ')),
            question: cleanQuestionText(qText),
            answerBlocks: aCell.paragraphs.map((p) => ({
              type: 'paragraph',
              text: p.text,
              runs: p.runs,
            })),
            isImportant: qText.includes('★'),
          };
          qas.push(qa);
          if (!qaIsUnitWide && currentLesson) {
            currentLesson.qaIds.push(qa.id);
          }
        }
        continue;
      }

      // Pattern 3: Regular data/comparison/study tracker table
      const target = getActiveBlockTarget();
      const blocks = tableToBlocks(rows);
      target.push(...blocks);
    }
  }

  closeActiveQA();
  flushListBuffer(listBuffer, getActiveBlockTarget());

  if (lessons.length === 0 && overviewBlocks.length > 0) {
    lessons.push({
      id: `${unitId}-lesson-1`,
      unitId,
      lessonNumber: 1,
      title: titleNe,
      subtitle: titleEn,
      blocks: overviewBlocks.splice(0, overviewBlocks.length),
      qaIds: qas.map((q) => q.id),
      estimatedMinutes: 12,
    });
    for (const q of qas) {
      if (q.lessonNumber === null) q.lessonNumber = 1;
    }
  }

  // Estimate reading time per lesson
  for (const lesson of lessons) {
    const wordCount = lesson.blocks.reduce((acc, b) => {
      if (b.type === 'paragraph' || b.type === 'heading') return acc + b.text.split(/\s+/).length;
      if (b.type === 'list') return acc + b.items.reduce((s, it) => s + it.text.split(/\s+/).length, 0);
      if (b.type === 'table') return acc + b.rows.length * 8;
      return acc;
    }, 0);
    lesson.estimatedMinutes = Math.max(2, Math.min(25, Math.ceil(wordCount / 140)));
  }

  const summary =
    lessons.length > 0
      ? `${lessons.length} Lesson${lessons.length > 1 ? 's' : ''} · ${qas.length} Exam Q&As`
      : `${qas.length} Exam Q&As`;

  return {
    id: unitId,
    unitNumber,
    fileName,
    sha,
    sizeBytes,
    syncedAt: new Date().toISOString(),
    titleEn,
    titleNe,
    summary,
    overviewBlocks,
    lessons,
    qas,
    revisionChecklist,
  };
}

export function parseMarkdownUnit(
  markdown: string,
  fileName: string,
  sha: string,
  sizeBytes: number
): UnitDocument {
  const unitMatch = devanagariToArabic(fileName).match(/(\d+)/);
  const unitNumber = unitMatch ? parseInt(unitMatch[1], 10) : 99;
  const unitId = `unit-${unitNumber}`;
  const lines = markdown.split(/\r?\n/);

  const blocks: ContentBlock[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('# ')) {
      blocks.push({ type: 'heading', level: 1, text: line.slice(2).trim() });
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'heading', level: 2, text: line.slice(3).trim() });
    } else if (line.startsWith('### ')) {
      blocks.push({ type: 'heading', level: 3, text: line.slice(4).trim() });
    } else if (/^[-*]\s+/.test(line)) {
      const prev = blocks[blocks.length - 1];
      const itemText = line.replace(/^[-*]\s+/, '').trim();
      if (prev && prev.type === 'list') {
        prev.items.push({ text: itemText, level: 0 });
      } else {
        blocks.push({ type: 'list', items: [{ text: itemText, level: 0 }] });
      }
    } else {
      blocks.push({ type: 'paragraph', text: line });
    }
  }

  const title = fileName.replace(/\.(md|txt)$/i, '').replace(/[-_]/g, ' ');
  return {
    id: unitId,
    unitNumber,
    fileName,
    sha,
    sizeBytes,
    syncedAt: new Date().toISOString(),
    titleEn: title,
    titleNe: title,
    summary: '1 Study Module',
    overviewBlocks: [],
    lessons: [
      {
        id: `${unitId}-lesson-1`,
        unitId,
        lessonNumber: 1,
        title,
        blocks,
        qaIds: [],
        estimatedMinutes: Math.max(2, Math.ceil(lines.length / 25)),
      },
    ],
    qas: [],
    revisionChecklist: [],
  };
}
