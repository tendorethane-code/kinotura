// Word (.docx), in and out. Out: one named style per element, so Word, Google Docs and Kinotura itself know what each
// line is. In: those names when they are there, otherwise the indents and the look of the line (src/convert/lines.ts).

import { zipSync, strToU8 } from 'fflate';
import { type ElementSpec } from '../model/elements';
import type { Run, TitleLine } from '../model/types';
import { blocksOf, type Block, type DocOptions } from './blocks';
import type { Script } from '../model/types';
import { elementOfStyle, type Raw } from './lines';
import { attr, kid, kids, nameOf, parseXml, type El } from './xml';
import { readZip, utf8, ConvertError } from './zip';

// ---------- in ----------

interface Look {
  name?: string;
  left?: number;
  first?: number;
  align?: 'center' | 'right';
  before?: number;
  caps?: boolean;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  newPage?: boolean;
}

const twips = (v: string | undefined) => (v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v) / 1440);
const on = (el: El | undefined): boolean | undefined => (el ? !['0', 'false', 'off', 'none'].includes(attr(el, 'val') ?? '1') : undefined);

function paraLook(pPr: El | undefined, base: Look): Look {
  const ind = kid(pPr, 'ind');
  const sp = kid(pPr, 'spacing');
  const jc = attr(kid(pPr, 'jc'), 'val');
  const out = { ...base };
  const left = twips(attr(ind, 'left') ?? attr(ind, 'start'));
  if (left !== undefined) out.left = left;
  const first = twips(attr(ind, 'firstLine')) ?? (attr(ind, 'hanging') ? -twips(attr(ind, 'hanging'))! : undefined);
  if (first !== undefined) out.first = first;
  if (jc) out.align = jc === 'center' ? 'center' : jc === 'right' || jc === 'end' ? 'right' : undefined;
  const before = attr(sp, 'before');
  if (before !== undefined) out.before = Number(before) || 0;
  out.newPage = on(kid(pPr, 'pageBreakBefore')) ?? out.newPage;
  return out;
}
function runLook(rPr: El | undefined, base: Look): Look {
  return {
    ...base,
    caps: on(kid(rPr, 'caps')) ?? base.caps,
    bold: on(kid(rPr, 'b')) ?? base.bold,
    italic: on(kid(rPr, 'i')) ?? base.italic,
    underline: on(kid(rPr, 'u')) ?? base.underline,
  };
}

export function readDocx(bytes: Uint8Array): { lines: Raw[]; title: TitleLine[] } {
  const files = readZip(bytes, (n) => n === 'word/document.xml' || n === 'word/styles.xml');
  const main = files.get('word/document.xml');
  if (!main) throw new ConvertError('File ini bukan dokumen Word.');
  const styles = new Map<string, El>();
  let normal: Look = {};
  const sx = files.get('word/styles.xml');
  let defaultId = '';
  if (sx) {
    const root = parseXml(utf8(sx)).documentElement!;
    const d = kid(root, 'docDefaults');
    normal = runLook(kid(kid(d, 'rPrDefault'), 'rPr'), paraLook(kid(kid(d, 'pPrDefault'), 'pPr'), {}));
    for (const s of kids(root, 'style')) {
      if (attr(s, 'type') !== 'paragraph') continue;
      styles.set(attr(s, 'styleId') ?? '', s);
      if (attr(s, 'default') === '1') defaultId = attr(s, 'styleId') ?? '';
    }
  }
  const looks = new Map<string, Look>();
  const lookOf = (id: string, depth = 0): Look => {
    const had = looks.get(id);
    if (had) return had;
    const s = styles.get(id);
    if (!s || depth > 12) return normal;
    const parent = attr(kid(s, 'basedOn'), 'val');
    const look = { ...runLook(kid(s, 'rPr'), paraLook(kid(s, 'pPr'), parent ? lookOf(parent, depth + 1) : normal)), name: attr(kid(s, 'name'), 'val') ?? id };
    looks.set(id, look);
    return look;
  };

  const lines: Raw[] = [];
  const title: TitleLine[] = [];
  let page = 1;
  let breakNext = false;
  const readPara = (p: El, col?: 1 | 2) => {
    const pPr = kid(p, 'pPr');
    const id = attr(kid(pPr, 'pStyle'), 'val') ?? defaultId;
    const style = lookOf(id);
    const look = paraLook(pPr, style);
    const type = elementOfStyle(style.name);
    const runs: Run[] = [];
    let newPage = !!look.newPage || breakNext;
    breakNext = false;
    const walk = (el: El) => {
      for (const c of kids(el)) {
        const n = nameOf(c);
        // Text that was deleted with track changes is not in the document; what was inserted is.
        if (n === 'del' || n === 'moveFrom' || n === 'pPr') continue;
        if (n !== 'r') {
          if (['ins', 'moveTo', 'hyperlink', 'smartTag', 'sdt', 'sdtContent', 'fldSimple'].includes(n)) walk(c);
          continue;
        }
        const mine = runLook(kid(c, 'rPr'), { ...look, ...(type ? { bold: false, italic: false, underline: false } : {}) });
        let text = '';
        for (const t of kids(c)) {
          const k = nameOf(t);
          if (k === 't') text += t.textContent ?? '';
          else if (k === 'tab') text += '\t';
          else if (k === 'noBreakHyphen') text += '-';
          else if (k === 'lastRenderedPageBreak') page++;
          else if (k === 'br' || k === 'cr') {
            if (attr(t, 'type') === 'page') {
              page++;
              if (text.trim() || runs.some((r) => r.text.trim())) breakNext = true;
              else newPage = true;
            } else if (attr(t, 'type') !== 'column') text += '\n';
          }
        }
        if (!text) continue;
        const run: Run = { text: mine.caps && !type ? text.toUpperCase() : text };
        if (mine.bold) run.bold = true;
        if (mine.italic) run.italic = true;
        if (mine.underline) run.underline = true;
        if (on(kid(kid(c, 'rPr'), 'strike'))) run.strike = true;
        runs.push(run);
      }
    };
    walk(p);
    const text = runs.map((r) => r.text).join('');
    if (style.name === 'Title Page') {
      const all = (k: 'bold' | 'italic' | 'underline') => runs.length > 0 && runs.every((r) => r[k]);
      title.push({ text, align: look.align ?? 'left', ...(all('bold') ? { bold: true } : {}), ...(all('italic') ? { italic: true } : {}), ...(all('underline') ? { underline: true } : {}) });
      return;
    }
    // Writers without templates indent with tabs or spaces: half an inch a tab, a tenth a space.
    const lead = /^[\t ]*/.exec(text)![0];
    const pushed = [...lead].reduce((n, c) => n + (c === '\t' ? 0.5 : 0.1), 0);
    lines.push({ runs: runs.map((r) => ({ ...r, text: r.text.replace(/\t/g, ' ') })), x: 1.5 + (look.left ?? 0) + (look.first ?? 0) + pushed, gap: (look.before ?? 0) >= 100, align: look.align, type, newPage, page, ...(col ? { col } : {}) });
  };
  const walkBody = (el: El, col?: 1 | 2) => {
    for (const c of kids(el)) {
      const n = nameOf(c);
      if (n === 'p') readPara(c, col);
      else if (n === 'tbl') {
        for (const row of kids(c, 'tr')) {
          const cells = kids(row, 'tc');
          const first = (x: El) => elementOfStyle(lookOf(attr(kid(kid(kid(x, 'p'), 'pPr'), 'pStyle'), 'val') ?? defaultId).name);
          const dual = cells.length === 2 && cells.every((x) => first(x) === 'character');
          cells.forEach((x, i) => walkBody(x, dual ? ((i + 1) as 1 | 2) : undefined));
        }
      } else if (n === 'sdt' || n === 'sdtContent' || n === 'ins') walkBody(c, col);
    }
  };
  const body = kid(parseXml(utf8(main)).documentElement!, 'body');
  if (!body) throw new ConvertError('File ini bukan dokumen Word.');
  walkBody(body);
  return { lines, title };
}

// ---------- out ----------

// eslint-disable-next-line no-control-regex
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tw = (inch: number) => Math.round(inch * 1440);
const MARGIN = 1;

const STYLES: [string, string][] = [
  ['scene', 'Scene Heading'], ['action', 'Action'], ['character', 'Character'], ['parenthetical', 'Parenthetical'], ['dialogue', 'Dialogue'], ['transition', 'Transition'], ['shot', 'Shot'], ['general', 'General'], ['act', 'New Act'], ['endact', 'End of Act'], ['lyrics', 'Lyrics'], ['cast', 'Cast List'], ['sfx', 'SFX'], ['music', 'Music'], ['video', 'Video'], ['audio', 'Audio'],
];
const styleId = (type: string) => STYLES.find(([t]) => t === type)![1].replace(/ /g, '');

function paraProps(s: ElementSpec, paperW: number): string {
  const jc = s.align === 'left' ? '' : `<w:jc w:val="${s.align}"/>`;
  return `<w:spacing w:before="${s.spaceBefore * 240}" w:after="0" w:line="${s.spacing * 240}" w:lineRule="exact"/><w:ind w:left="${tw(s.left - MARGIN)}" w:right="${tw(Math.max(0, paperW - MARGIN - s.right))}"${s.firstIndent ? (s.firstIndent < 0 ? ` w:hanging="${tw(-s.firstIndent)}"` : ` w:firstLine="${tw(s.firstIndent)}"`) : ''}/>${jc}`;
}
function runXml(r: Run): string {
  const pr = `${r.bold ? '<w:b/>' : ''}${r.italic ? '<w:i/>' : ''}${r.strike ? '<w:strike/>' : ''}${r.underline ? '<w:u w:val="single"/>' : ''}`;
  return r.text
    .split('\n')
    .map((t, i) => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`)
    .join('');
}

export function writeDocx(script: Script, o: DocOptions): Uint8Array {
  const { blocks, specs, title, paper } = blocksOf(script, o);
  const para = (b: Block, extra = ''): string => {
    const own = b.spec !== specs[b.p.type] ? paraProps(b.spec, paper.widthIn) : '';
    const brk = b.spec.startsNewPage && !specs[b.p.type].startsNewPage ? '<w:pageBreakBefore/>' : '';
    const runs: Run[] = b.p.runs.length ? b.p.runs : [{ text: '' }];
    return `<w:p><w:pPr><w:pStyle w:val="${styleId(b.p.type)}"/>${brk}${extra || own}</w:pPr>${b.number ? runXml({ text: `${b.number}. ` }) : ''}${runs.map(runXml).join('')}</w:p>`;
  };
  const table = (left: Block[], right: Block[], lw: number, rw: number, inset: number): string => {
    const cell = (bs: Block[], w: number) =>
      `<w:tc><w:tcPr><w:tcW w:w="${tw(w)}" w:type="dxa"/></w:tcPr>${bs.map((b, i) => para(b, `<w:spacing w:before="${i && b.spec.spaceBefore ? 240 : 0}" w:after="0" w:line="240" w:lineRule="exact"/><w:ind w:left="${tw(b.p.type === 'character' ? 0.8 : b.p.type === 'parenthetical' ? 0.4 : 0)}" w:right="0"/>`)).join('') || '<w:p/>'}</w:tc>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${tw(lw + rw)}" w:type="dxa"/><w:tblInd w:w="${tw(inset)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="240" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:right w:w="200" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${tw(lw)}"/><w:gridCol w:w="${tw(rw)}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(left, lw)}${cell(right, rw)}</w:tr></w:tbl>`;
  };
  let body = '';
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b.pair) {
      body += para(b);
      continue;
    }
    const pair = blocks.filter((x) => x.pair === b.pair);
    const col = (c: 1 | 2) => pair.filter((x) => x.col === c);
    body += b.p.type === 'video' || b.p.type === 'audio' ? table(col(1), col(2), 3.4, 3.1, 0) : table(col(1), col(2), 3.1, 2.9, 0.5);
    i += pair.length - 1;
    // Word joins two tables that touch.
    if (blocks[i + 1]?.pair || i + 1 === blocks.length) body += '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
  }
  const size = `<w:pgSz w:w="${tw(paper.widthIn)}" w:h="${tw(paper.heightIn)}"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>`;
  const cover = title.length
    ? `${title.map((l) => `<w:p><w:pPr><w:pStyle w:val="TitlePage"/><w:jc w:val="${l.align}"/></w:pPr>${l.text ? runXml(l) : ''}</w:p>`).join('')}<w:p><w:pPr><w:pStyle w:val="TitlePage"/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:sectPr>${size}</w:sectPr></w:pPr></w:p>`
    : '';
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const sect = `<w:sectPr>${o.pageNumbers ? '<w:headerReference w:type="default" r:id="rId2"/>' : ''}${size}<w:pgNumType w:start="1"/>${o.pageNumbers ? '<w:titlePg/>' : ''}</w:sectPr>`;
  const styles = STYLES.map(([type, name]) => {
    const s = specs[type as keyof typeof specs];
    const next = styleId(s.next);
    return `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${styleId(type)}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="${next}"/><w:qFormat/><w:pPr>${['scene', 'character', 'parenthetical'].includes(type) ? '<w:keepNext/>' : ''}${s.startsNewPage ? '<w:pageBreakBefore/>' : ''}${paraProps(s, paper.widthIn)}</w:pPr><w:rPr>${s.bold ? '<w:b/>' : ''}${s.italic ? '<w:i/>' : ''}${s.uppercase ? '<w:caps/>' : ''}${s.underline ? '<w:u w:val="single"/>' : ''}</w:rPr></w:style>`;
  }).join('');
  const files: Record<string, string> = {
    '[Content_Types].xml': `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    '_rels/.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    'docProps/core.xml': `${head}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(script.title)}</dc:title></cp:coreProperties>`,
    'word/_rels/document.xml.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/header" Target="header1.xml"/></Relationships>`,
    'word/header1.xml': `${head}<w:hdr ${W}><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r><w:r><w:t>.</w:t></w:r></w:p></w:hdr>`,
    'word/styles.xml': `${head}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New" w:eastAsia="Courier New"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="exact"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:customStyle="1" w:styleId="TitlePage"><w:name w:val="Title Page"/><w:basedOn w:val="Normal"/></w:style>${styles}</w:styles>`,
    'word/document.xml': `${head}<w:document ${W} xmlns:r="${R}"><w:body>${cover}${body}${sect}</w:body></w:document>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), { level: 6 });
}

