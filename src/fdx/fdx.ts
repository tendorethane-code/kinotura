import { DOMParser, XMLSerializer, type Document, type Element, type Node } from '@xmldom/xmldom';
import { bandOf, hasBand, type BandKind, type BandTexts } from '../model/bands';
import { BASE, elementFromFdx, profileOf, specsFor, type ElementSpec } from '../model/elements';
import { REVISION_SETS } from '../model/revisions';
import { titleLinesFromFields } from '../model/titlepage';
import { newId, type Comment, type DualWrapper, type ElementType, type Paragraph, type PrintSettings, type Run, type SceneCard, type Script, type TitleLine } from '../model/types';

// FDX is Final Draft's XML format. There is no public official schema: this reader handles the
// structure seen in real files (FinalDraft > Content > Paragraph[Type] > Text) and keeps whatever
// it does not understand, so opening and saving a file in Kinotura does not drop Final Draft data.

export class FdxError extends Error {}

/** Version attribute of new files. UNVERIFIED which value current Final Draft writes. */
const DEFAULT_SHELL = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="4">
  <Content></Content>
</FinalDraft>`;

const BIU = new Set(['bold', 'italic', 'underline', 'strikeout', 'strikethrough']);
const ELEMENT_NODE = 1;

function parseXml(xml: string): Document {
  const parser = new DOMParser({
    onError: (level, msg) => {
      if (level === 'error' || level === 'fatalError') throw new FdxError(`XML rusak: ${msg}`);
    },
  });
  try {
    return parser.parseFromString(xml, 'text/xml');
  } catch (e) {
    if (e instanceof FdxError) throw e;
    throw new FdxError(`XML rusak: ${(e as Error).message}`);
  }
}

function childElements(el: Element | Document): Element[] {
  const out: Element[] = [];
  for (let n: Node | null = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === ELEMENT_NODE) out.push(n as Element);
  }
  return out;
}

function findContent(doc: Document): Element {
  const root = doc.documentElement;
  if (!root || root.nodeName !== 'FinalDraft') throw new FdxError('Ini bukan file Final Draft (.fdx).');
  let content = childElements(root).find((c) => c.nodeName === 'Content');
  if (!content) {
    content = doc.createElement('Content');
    root.appendChild(content);
  }
  return content;
}

function parseRun(text: Element): Run {
  const run: Run = { text: text.textContent ?? '' };
  const extra: Record<string, string> = {};
  for (let i = 0; i < text.attributes.length; i++) {
    const a = text.attributes.item(i)!;
    if (a.name !== 'Style') {
      extra[a.name] = a.value;
      continue;
    }
    const rest: string[] = [];
    for (const token of a.value.split('+').map((t) => t.trim()).filter(Boolean)) {
      const k = token.toLowerCase();
      if (k === 'bold') run.bold = true;
      else if (k === 'italic') run.italic = true;
      else if (k === 'underline') run.underline = true;
      // Final Draft's strike-out: "Strikeout" per one FDX tool, "Strikethrough" per another (UNVERIFIED
      // which Final Draft writes). Both are read; the spelling read is written back.
      else if (k === 'strikeout' || k === 'strikethrough') {
        run.strike = true;
        if (token !== 'Strikeout') run.strikeToken = token;
      } else rest.push(token);
    }
    if (rest.length) extra.Style = rest.join('+');
  }
  if (Object.keys(extra).length) run.extra = extra;
  return run;
}

/** #RRRRGGGGBBBB (Final Draft, 16 bits per channel) or #RRGGBB → #rrggbb. */
function colorFromFdx(v: string | null): string | undefined {
  const m = /^#([0-9a-f]{12}|[0-9a-f]{6})$/i.exec(v ?? '');
  if (!m) return undefined;
  const h = m[1].toLowerCase();
  return h.length === 6 ? `#${h}` : `#${h.slice(0, 2)}${h.slice(4, 6)}${h.slice(8, 10)}`;
}
const colorToFdx = (c: string) => `#${[1, 3, 5].map((i) => c.slice(i, i + 2).toUpperCase().repeat(2)).join('')}`;

/**
 * <SceneProperties Title Color><Summary><Paragraph><Text>… → scene card. Title is in files Final Draft
 * wrote (VERIFIED); Summary and Color follow other FDX tools (UNVERIFIED against Final Draft).
 */
function readSceneCard(sp: Element): SceneCard | undefined {
  const card: SceneCard = {};
  const title = sp.getAttribute('Title');
  if (title) card.title = title;
  const color = colorFromFdx(sp.getAttribute('Color'));
  if (color && color !== '#ffffff' && color !== '#000000') card.color = color;
  const sum = childElements(sp).find((c) => c.nodeName === 'Summary');
  if (sum) {
    const text = childElements(sum)
      .filter((c) => c.nodeName === 'Paragraph')
      .map((par) => childElements(par).filter((t) => t.nodeName === 'Text').map((t) => t.textContent ?? '').join(''))
      .join('\n')
      .trim();
    if (text) card.summary = text;
  }
  return Object.keys(card).length ? card : undefined;
}

/** The scene heading's SceneProperties with the card written in (other attributes and children kept). */
function writeSceneCard(doc: Document, p: Paragraph): string[] {
  const extra = [...(p.extraXml ?? [])];
  const at = extra.findIndex((x) => /^<SceneProperties[\s/>]/.test(x));
  const sp = at >= 0 ? parseXml(extra[at]).documentElement! : doc.createElement('SceneProperties');
  const card = p.card ?? {};
  // Only what the card changed is rewritten: an unchanged Summary keeps its own attributes,
  // formatting and unknown children; an unchanged Color keeps its original spelling.
  const was = at >= 0 ? readSceneCard(sp) ?? {} : {};
  if ((card.title ?? '') !== (was.title ?? '')) {
    if (card.title) sp.setAttribute('Title', card.title);
    else if (sp.hasAttribute('Title')) sp.setAttribute('Title', '');
  }
  if ((card.color ?? '') !== (was.color ?? '')) {
    if (card.color) sp.setAttribute('Color', colorToFdx(card.color));
    else sp.removeAttribute('Color');
  }
  const summaryChanged = (card.summary?.trim() ?? '') !== (was.summary ?? '');
  if (summaryChanged) for (const old of childElements(sp).filter((c) => c.nodeName === 'Summary')) sp.removeChild(old);
  if (summaryChanged && card.summary?.trim()) {
    const sum = sp.ownerDocument!.createElement('Summary');
    for (const line of card.summary.trim().split('\n')) {
      const par = sp.ownerDocument!.createElement('Paragraph');
      par.setAttribute('Type', 'Action');
      const t = sp.ownerDocument!.createElement('Text');
      t.appendChild(sp.ownerDocument!.createTextNode(line));
      par.appendChild(t);
      sum.appendChild(par);
    }
    sp.appendChild(sum);
  }
  const xml = new XMLSerializer().serializeToString(sp);
  if (at >= 0) extra[at] = xml;
  else extra.unshift(xml);
  return extra;
}

function parseParagraph(el: Element, serializer: XMLSerializer, dualGroup?: number): Paragraph {
  const fdxType = el.getAttribute('Type');
  const known = elementFromFdx(fdxType);
  const p: Paragraph = { id: newId(), type: known ?? 'general', runs: [] };
  if (!known && fdxType) p.rawType = fdxType;
  if (dualGroup !== undefined) p.dualGroup = dualGroup;

  const attrs: Record<string, string> = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes.item(i)!;
    if (a.name !== 'Type') attrs[a.name] = a.value;
  }
  if (Object.keys(attrs).length) p.extraAttrs = attrs;

  const extraXml: string[] = [];
  let order = '';
  for (const child of childElements(el)) {
    if (child.nodeName === 'Text') {
      const run = parseRun(child);
      if (run.text.length > 0 || run.extra) {
        p.runs.push(run);
        order += 'T';
      }
    } else {
      extraXml.push(serializer.serializeToString(child));
      order += 'X';
    }
  }
  if (extraXml.length) p.extraXml = extraXml;
  if (known === 'scene') {
    const sp = childElements(el).find((c) => c.nodeName === 'SceneProperties');
    const card = sp && readSceneCard(sp);
    if (card) p.card = card;
  }
  // Final Draft marks revised text with RevisionID on its runs. When every run has the same one it
  // becomes the paragraph's revision; when they differ, each run keeps its own (written back as is)
  // and the paragraph shows the latest.
  const ids = p.runs.map((r) => r.extra?.RevisionID);
  const uniform = ids.length > 0 && ids.every((v) => v !== undefined && v === ids[0]);
  const rev = Math.max(0, ...ids.map((v) => Number(v ?? 0) || 0));
  if (uniform || !ids.some((v) => v !== undefined)) {
    for (const run of p.runs) {
      if (run.extra && 'RevisionID' in run.extra) {
        delete run.extra.RevisionID;
        if (!Object.keys(run.extra).length) delete run.extra;
      }
    }
  }
  if (rev > 0) p.revision = rev;
  // Keep the order only when an unknown element came after a text run.
  if (/T.*X/.test(order)) p.childOrder = order;
  return p;
}

function attrsOf(el: Element, skip: string[] = []): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes.item(i)!;
    if (!skip.includes(a.name)) out[a.name] = a.value;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Notes that Final Draft keeps inside a paragraph, to be read here as comments. Their XML stays where it is. */
function readNotes(el: Element, para: string, out: Comment[]): void {
  for (const n of childElements(el)) {
    if (n.nodeName !== 'ScriptNote') continue;
    const lines = childElements(n).filter((c) => c.nodeName === 'Paragraph').map((c) => childElements(c).filter((t) => t.nodeName === 'Text').map((t) => t.textContent ?? '').join(''));
    const text = lines.join('\n').trim();
    if (!text) continue;
    const author = (n.getAttribute('WriterName') || n.getAttribute('Author') || '').trim();
    const when = Date.parse(n.getAttribute('DateTime') || '');
    out.push({ id: newId(), para, text, role: 'other', at: Number.isNaN(when) ? Date.now() : when, ...(author ? { author } : {}) });
  }
}

export interface ParseResult {
  script: Script;
  warnings: string[];
}

export function parseFdx(xml: string, title = 'Tanpa judul'): ParseResult {
  const doc = parseXml(xml);
  const content = findContent(doc);
  const serializer = new XMLSerializer();
  const paragraphs: Paragraph[] = [];
  const warnings: string[] = [];
  const notes: Comment[] = [];
  let group = 0;
  let pending: string[] = [];
  const add = (p: Paragraph) => {
    if (pending.length) {
      p.extraBefore = pending;
      pending = [];
    }
    paragraphs.push(p);
  };

  for (const child of childElements(content)) {
    if (child.nodeName !== 'Paragraph') {
      // Unknown element directly in <Content>: kept and written back before the next paragraph.
      pending.push(serializer.serializeToString(child));
      continue;
    }
    const dual = childElements(child).find((c) => c.nodeName === 'DualDialogue');
    if (dual) {
      group += 1;
      const wrapper: DualWrapper = {};
      const outerAttrs = attrsOf(child);
      const dualAttrs = attrsOf(dual);
      const outerExtra = childElements(child).filter((c) => c !== dual).map((c) => serializer.serializeToString(c));
      const dualExtra = childElements(dual).filter((c) => c.nodeName !== 'Paragraph').map((c) => serializer.serializeToString(c));
      if (outerAttrs) wrapper.outerAttrs = outerAttrs;
      if (dualAttrs) wrapper.dualAttrs = dualAttrs;
      if (outerExtra.length) wrapper.outerExtra = outerExtra;
      if (dualExtra.length) wrapper.dualExtra = dualExtra;
      const outerOrder = childElements(child).map((c) => (c === dual ? 'D' : 'X')).join('');
      const dualOrder = childElements(dual).map((c) => (c.nodeName === 'Paragraph' ? 'P' : 'X')).join('');
      if (outerExtra.length && outerOrder !== 'D' + 'X'.repeat(outerExtra.length)) wrapper.outerOrder = outerOrder;
      if (dualExtra.length && !/^X*P*$/.test(dualOrder)) wrapper.dualOrder = dualOrder;
      let first = true;
      for (const inner of childElements(dual)) {
        if (inner.nodeName !== 'Paragraph') continue;
        const p = parseParagraph(inner, serializer, group);
        readNotes(inner, p.id, notes);
        if (first && Object.keys(wrapper).length) p.dualWrapper = wrapper;
        first = false;
        add(p);
      }
      continue;
    }
    const p = parseParagraph(child, serializer);
    readNotes(child, p.id, notes);
    add(p);
  }
  if (pending.length) warnings.push(`${pending.length} elemen yang belum dikenal Kinotura disimpan apa adanya.`);

  const root = doc.documentElement!;
  const elementOverrides = readElementSettings(root);
  const print = readPrintSettings(root);
  const titleLines = readTitlePage(root);
  const revisionMode = readRevisionMode(root);

  while (content.firstChild) content.removeChild(content.firstChild);
  const fdxShell = serializer.serializeToString(doc);
  const script: Script = { title, format: paragraphs.some((p) => p.type === 'video' || p.type === 'audio') ? 'av' : 'film', paragraphs, fdxShell };
  if (pending.length) script.contentTail = pending;
  if (Object.keys(elementOverrides).length) script.elementOverrides = elementOverrides;
  if (Object.keys(print).length) script.print = print;
  if (titleLines.some((l) => l.text.trim())) script.titlePage = { lines: titleLines };
  if (revisionMode) script.revisionMode = revisionMode;
  if (notes.length) {
    script.comments = notes;
    warnings.push(`${notes.length} komentar bawaan file ini ada di panel Komentar.`);
  }
  return { script, warnings };
}

const num = (v: string | null) => (v !== null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined);

/** <ElementSettings Type="..."> → layout of each element as this file defines it. */
function readElementSettings(root: Element): Partial<Record<ElementType, Partial<ElementSpec>>> {
  const out: Partial<Record<ElementType, Partial<ElementSpec>>> = {};
  for (const es of childElements(root).filter((e) => e.nodeName === 'ElementSettings')) {
    const type = elementFromFdx(es.getAttribute('Type'));
    if (!type) continue;
    const o: Partial<ElementSpec> = {};
    const ps = childElements(es).find((e) => e.nodeName === 'ParagraphSpec');
    if (ps) {
      const left = num(ps.getAttribute('LeftIndent'));
      const right = num(ps.getAttribute('RightIndent'));
      const first = num(ps.getAttribute('FirstIndent'));
      const sb = num(ps.getAttribute('SpaceBefore'));
      const spacing = num(ps.getAttribute('Spacing'));
      const align = ps.getAttribute('Alignment')?.toLowerCase();
      if (left !== undefined) o.left = left;
      if (right !== undefined && right > 0) o.right = right;
      if (first !== undefined) o.firstIndent = first;
      if (sb !== undefined) o.spaceBefore = Math.round(sb / 12);
      if (spacing !== undefined) o.spacing = spacing;
      if (align === 'left' || align === 'right' || align === 'center') o.align = align;
      const snp = ps.getAttribute('StartsNewPage');
      if (snp) o.startsNewPage = snp.toLowerCase() === 'yes';
    }
    const fs = childElements(es).find((e) => e.nodeName === 'FontSpec');
    if (fs && fs.hasAttribute('Style')) {
      const style = (fs.getAttribute('Style') ?? '').toLowerCase().split('+');
      o.uppercase = style.includes('allcaps');
      o.underline = style.includes('underline');
      o.bold = style.includes('bold');
      o.italic = style.includes('italic');
    }
    out[type] = o;
  }
  return out;
}

/**
 * <HeaderAndFooter> → header and footer texts. The shape (Header/Footer > Paragraph > Text and DynamicLabel, and the
 * Visible/FirstPage attributes) is how two independent FDX tools read it; UNVERIFIED against a file from Final Draft 13.
 * The page number and the revision's name are left out: Kinotura prints those itself. A label it does not know leaves a
 * gap rather than a wrong word. The element stays in the file as it was unless the writer changes the texts.
 */
function readBands(root: Element): PrintSettings {
  const hf = childElements(root).find((e) => e.nodeName === 'HeaderAndFooter');
  const out: PrintSettings = {};
  if (!hf) return out;
  const is = (k: string, v: string) => (hf.getAttribute(k) ?? '').toLowerCase() === v;
  for (const [kind, name] of [['header', 'Header'], ['footer', 'Footer']] as const) {
    const box = childElements(hf).find((e) => e.nodeName === name);
    if (!box || is(`${name}Visible`, 'no')) continue;
    const at: BandTexts = { left: '', center: '', right: '' };
    const add = (side: keyof BandTexts, t: string) => {
      const clean = t
        .replace(/\{PAGE\}/g, kind === 'header' && side === 'right' ? '\u0000' : '{PAGE}')
        .replace(/\u0000\.?/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (clean) at[side] = [at[side], clean].filter(Boolean).join(' ');
    };
    for (const p of childElements(box).filter((e) => e.nodeName === 'Paragraph')) {
      const words = childElements(p)
        .map((c) => (c.nodeName === 'Text' ? (c.textContent ?? '') : c.nodeName === 'DynamicLabel' ? (LABELS[(c.getAttribute('Type') ?? '').toLowerCase()] ?? '') : ''))
        .join('');
      const align = (p.getAttribute('Alignment') ?? 'left').toLowerCase();
      // Tabs put the pieces at the tab stops: the last one ends at the right margin, one between them is the middle.
      const bits = words.split('\t');
      if (align === 'center' || align === 'right') add(align, words.replace(/\t/g, ' '));
      else if (bits.length === 1) add('left', words);
      else {
        add('left', bits[0]);
        add('right', bits[bits.length - 1]);
        add('center', bits.slice(1, -1).join(' '));
      }
    }
    if (at.left) out[`${kind}Left`] = at.left;
    if (at.center) out[kind] = at.center;
    if (at.right) out[`${kind}Right`] = at.right;
    if ((at.left || at.center || at.right) && !is(`${name}FirstPage`, 'yes')) out[`${kind}FirstPage`] = false;
  }
  return out;
}
const LABELS: Record<string, string> = { 'page #': '{PAGE}', date: '{DATE}', 'file name': '{TITLE}' };

/** The header and footer written in Kinotura, one paragraph per side, with Final Draft's own fields for date, title and page. */
function writeBands(doc: Document, script: Script): void {
  const print = script.print ?? {};
  const root = doc.documentElement!;
  let hf = childElements(root).find((e) => e.nodeName === 'HeaderAndFooter');
  if (hf ? !print.bandsEdited : !hasBand(print, 'header') && !hasBand(print, 'footer')) return;
  if (!hf) {
    hf = doc.createElement('HeaderAndFooter');
    hf.setAttribute('StartingPage', '1');
    root.appendChild(doc.createTextNode('\n  '));
    root.appendChild(hf);
  }
  for (const [kind, name] of [['header', 'Header'], ['footer', 'Footer']] as [BandKind, string][]) {
    childElements(hf).filter((e) => e.nodeName === name).forEach((e) => hf!.removeChild(e));
    const b = bandOf(print, kind);
    const box = doc.createElement(name);
    const number = kind === 'header' ? '{PAGE}.' : '';
    const sides = [['Left', b.left], ['Center', b.center], ['Right', [b.right, number].filter(Boolean).join('  ')]] as const;
    for (const [side, text] of sides) {
      if (!text && !(side === 'Right' && sides.every(([, t]) => !t))) continue;
      const p = doc.createElement('Paragraph');
      p.setAttribute('Alignment', side);
      for (const bit of text.split(/(\{(?:TITLE|DATE|PAGE)\})/i)) {
        const label = { '{TITLE}': 'File Name', '{DATE}': 'Date', '{PAGE}': 'Page #' }[bit.toUpperCase()];
        if (!bit && text) continue;
        const el = doc.createElement(label ? 'DynamicLabel' : 'Text');
        if (label) el.setAttribute('Type', label);
        else el.appendChild(doc.createTextNode(bit));
        p.appendChild(el);
      }
      box.appendChild(p);
    }
    hf.appendChild(box);
    hf.setAttribute(`${name}Visible`, kind === 'header' || hasBand(print, kind) ? 'Yes' : 'No');
    hf.setAttribute(`${name}FirstPage`, hasBand(print, kind) && print[`${kind}FirstPage`] !== false ? 'Yes' : 'No');
  }
}

/** <MoresAndContinueds> → (MORE)/(CONT'D) behaviour; <PageLayout><PageSize> → paper. */
function readPrintSettings(root: Element): PrintSettings {
  const out: PrintSettings = readBands(root);
  const pl = childElements(root).find((e) => e.nodeName === 'PageLayout');
  const size = pl && childElements(pl).find((e) => e.nodeName === 'PageSize');
  if (size && Math.abs((num(size.getAttribute('Width')) ?? 8.5) - 8.27) < 0.05) out.pageSize = 'a4';
  if (pl?.getAttribute('BreakDialogueAndActionAtSentences')?.toLowerCase() === 'no') out.breakAtSentences = false;
  const mc = childElements(root).find((e) => e.nodeName === 'MoresAndContinueds');
  const db = mc && childElements(mc).find((e) => e.nodeName === 'DialogueBreaks');
  if (!db) return out;
  const yes = (k: string) => (db.getAttribute(k) ?? '').toLowerCase() !== 'no';
  return {
    ...out,
    more: yes('BottomOfPage') ? db.getAttribute('DialogueBottom') || '(MORE)' : '',
    contd: yes('TopOfNext') ? ` ${db.getAttribute('DialogueTop') || "(CONT'D)"}` : '',
    // WriterDuet writes TopOfNext="No" when "add character on next page" is off, and then prints
    // no cue at all (owner's PDF). How Final Draft reads it: UNVERIFIED.
    repeatCue: yes('TopOfNext'),
    autoContd: yes('AutomaticCharacterContinueds'),
  };
}

/** <TitlePage><Content><Paragraph>... → one line per paragraph. */
function readTitlePage(root: Element): TitleLine[] {
  const tp = childElements(root).find((e) => e.nodeName === 'TitlePage');
  const content = tp && childElements(tp).find((e) => e.nodeName === 'Content');
  if (!content) return [];
  return childElements(content)
    .filter((e) => e.nodeName === 'Paragraph')
    .map((p) => {
      const texts = childElements(p).filter((e) => e.nodeName === 'Text');
      const style = texts.map((t) => (t.getAttribute('Style') ?? '').toLowerCase()).join('+');
      const align = (p.getAttribute('Alignment') ?? 'left').toLowerCase();
      const line: TitleLine = {
        text: texts.map((t) => t.textContent ?? '').join(''),
        align: align === 'center' || align === 'right' ? align : 'left',
      };
      if (style.includes('allcaps')) line.text = line.text.toUpperCase();
      if (style.includes('bold')) line.bold = true;
      if (style.includes('italic')) line.italic = true;
      if (style.includes('underline')) line.underline = true;
      if ((p.getAttribute('StartsNewPage') ?? '').toLowerCase() === 'yes') line.newPage = true;
      return line;
    });
}

function styleOf(run: Run): string | undefined {
  const tokens: string[] = [];
  if (run.bold) tokens.push('Bold');
  if (run.italic) tokens.push('Italic');
  if (run.underline) tokens.push('Underline');
  if (run.strike) tokens.push(run.strikeToken ?? 'Strikeout');
  if (run.extra?.Style) tokens.push(...run.extra.Style.split('+').filter((t) => !BIU.has(t.toLowerCase())));
  return tokens.length ? tokens.join('+') : undefined;
}

function buildParagraph(doc: Document, p: Paragraph): Element {
  const el = doc.createElement('Paragraph');
  el.setAttribute('Type', p.rawType ?? BASE[p.type].fdxType);
  for (const [k, v] of Object.entries(p.extraAttrs ?? {})) el.setAttribute(k, v);

  const upper = BASE[p.type].uppercase && !p.rawType;
  const runs = p.runs.length ? p.runs : [{ text: '' }];
  const runLevel = runs.some((r) => r.extra && 'RevisionID' in r.extra);
  const textEl = (run: Run) => {
    const t = doc.createElement('Text');
    for (const [k, v] of Object.entries(run.extra ?? {})) if (k !== 'Style') t.setAttribute(k, v);
    const style = styleOf(run);
    if (style) t.setAttribute('Style', style);
    if (p.revision && !runLevel) t.setAttribute('RevisionID', String(p.revision));
    const text = upper ? run.text.toUpperCase() : run.text;
    if (text) t.appendChild(doc.createTextNode(text));
    return t;
  };
  const newProps = !!p.card?.edited && !(p.extraXml ?? []).some((x) => /^<SceneProperties[\s/>]/.test(x));
  const extras = p.card?.edited ? writeSceneCard(doc, p) : p.extraXml ?? [];
  const childOrder = newProps && p.childOrder ? `X${p.childOrder}` : p.childOrder;
  // Default order: unknown elements first, then the text. With a recorded order the elements go
  // back between the runs where they were; runs added or merged by editing fill in at the end.
  const order = childOrder ?? 'X'.repeat(extras.length) + 'T'.repeat(runs.length);
  let r = 0;
  let x = 0;
  for (const token of order) {
    if (token === 'X' && x < extras.length) appendXml(doc, el, extras[x++]);
    else if (token === 'T' && r < runs.length) el.appendChild(textEl(runs[r++]));
  }
  while (x < extras.length) appendXml(doc, el, extras[x++]);
  while (r < runs.length) el.appendChild(textEl(runs[r++]));
  return el;
}

function appendXml(doc: Document, parent: Element, raw: string): void {
  const frag = parseXml(raw).documentElement;
  if (frag) parent.appendChild(doc.importNode(frag, true));
}

const STYLE = (s: ElementSpec) =>
  [s.uppercase && 'AllCaps', s.bold && 'Bold', s.italic && 'Italic', s.underline && 'Underline'].filter(Boolean).join('+');

/** ElementSettings for a script made in Kinotura, so Final Draft shows its format the same way. */
function writeElementSettings(doc: Document, script: Script): void {
  const root = doc.documentElement!;
  const specs = specsFor(script);
  const types = new Set<ElementType>([...profileOf(script).toolbar, 'general', ...script.paragraphs.map((p) => p.type)]);
  for (const type of types) {
    const s = specs[type];
    const es = doc.createElement('ElementSettings');
    es.setAttribute('Type', s.fdxType);
    const fs = doc.createElement('FontSpec');
    for (const [k, v] of Object.entries({ AdornmentStyle: '0', Background: '#FFFFFFFFFFFF', Color: '#000000000000', Font: 'Courier Final Draft', RevisionID: '0', Size: '12', Style: STYLE(s) })) fs.setAttribute(k, v);
    const ps = doc.createElement('ParagraphSpec');
    const attrs = {
      Alignment: s.align[0].toUpperCase() + s.align.slice(1),
      FirstIndent: s.firstIndent.toFixed(2),
      Leading: 'Regular',
      LeftIndent: s.left.toFixed(2),
      RightIndent: s.right.toFixed(2),
      SpaceBefore: String(s.spaceBefore * 12),
      Spacing: String(s.spacing),
      StartsNewPage: s.startsNewPage ? 'Yes' : 'No',
    };
    for (const [k, v] of Object.entries(attrs)) ps.setAttribute(k, v);
    const bh = doc.createElement('Behavior');
    bh.setAttribute('PaginateAs', s.fdxType);
    bh.setAttribute('ReturnKey', specs[s.next].fdxType);
    es.appendChild(fs);
    es.appendChild(ps);
    es.appendChild(bh);
    root.appendChild(doc.createTextNode('\n  '));
    root.appendChild(es);
  }
  const p = script.print ?? {};
  const mc = doc.createElement('MoresAndContinueds');
  const db = doc.createElement('DialogueBreaks');
  const more = p.more ?? '(MORE)';
  const contd = (p.contd ?? " (CONT'D)").trim();
  db.setAttribute('AutomaticCharacterContinueds', p.autoContd === false ? 'No' : 'Yes');
  db.setAttribute('BottomOfPage', more ? 'Yes' : 'No');
  db.setAttribute('DialogueBottom', more);
  db.setAttribute('TopOfNext', contd && p.repeatCue !== false ? 'Yes' : 'No');
  db.setAttribute('DialogueTop', contd);
  mc.appendChild(db);
  root.appendChild(doc.createTextNode('\n  '));
  root.appendChild(mc);
  const pl = doc.createElement('PageLayout');
  pl.setAttribute('TopMargin', '72');
  pl.setAttribute('BottomMargin', '72');
  pl.setAttribute('BreakDialogueAndActionAtSentences', p.breakAtSentences === false ? 'No' : 'Yes');
  const size = doc.createElement('PageSize');
  const a4 = p.pageSize === 'a4';
  size.setAttribute('Height', a4 ? '11.69' : '11.00');
  size.setAttribute('Width', a4 ? '8.27' : '8.50');
  pl.appendChild(size);
  root.appendChild(doc.createTextNode('\n  '));
  root.appendChild(pl);
}

/** Replace (or add) the <TitlePage> with one built from the title fields. */
function writeTitlePage(doc: Document, script: Script): void {
  const root = doc.documentElement!;
  for (const old of childElements(root).filter((e) => e.nodeName === 'TitlePage')) root.removeChild(old);
  const tp = doc.createElement('TitlePage');
  const content = doc.createElement('Content');
  for (const line of titleLinesFromFields(script.titlePage?.fields ?? {})) {
    const p = doc.createElement('Paragraph');
    p.setAttribute('Alignment', line.align[0].toUpperCase() + line.align.slice(1));
    p.setAttribute('LeftIndent', '1.00');
    p.setAttribute('RightIndent', '7.50');
    p.setAttribute('Type', 'General');
    const t = doc.createElement('Text');
    const style = [line.bold && 'Bold', line.italic && 'Italic', line.underline && 'Underline'].filter(Boolean).join('+');
    if (style) t.setAttribute('Style', style);
    if (line.text) t.appendChild(doc.createTextNode(line.text));
    p.appendChild(t);
    content.appendChild(p);
  }
  tp.appendChild(content);
  root.appendChild(doc.createTextNode('\n  '));
  root.appendChild(tp);
}

/** <Revisions ActiveSet RevisionMode> → Kinotura's revision mode. */
function readRevisionMode(root: Element): Script['revisionMode'] {
  const revs = childElements(root).find((c) => c.nodeName === 'Revisions');
  if (!revs) return undefined;
  const set = Number(revs.getAttribute('ActiveSet'));
  return { active: (revs.getAttribute('RevisionMode') ?? '').toLowerCase() === 'yes', set: Number.isInteger(set) && set > 0 ? set : 1 };
}

/**
 * Keeps <Revisions> in step with the script: the active set and mode are updated in place (other
 * attributes and children kept), a <Revision> entry is added for every set the script uses, and the
 * element is created when a script has revisions but the file had none.
 */
function writeRevisions(doc: Document, script: Script): void {
  const root = doc.documentElement!;
  const used = new Set<number>();
  for (const p of script.paragraphs) {
    if (p.revision) used.add(p.revision);
    for (const r of p.runs) if (Number(r.extra?.RevisionID) > 0) used.add(Number(r.extra!.RevisionID));
  }
  const rm = script.revisionMode;
  if (rm?.active) used.add(rm.set);
  let revs = childElements(root).find((c) => c.nodeName === 'Revisions');
  if (!revs) {
    if (!used.size) return;
    revs = doc.createElement('Revisions');
    revs.setAttribute('ActiveSet', String(rm?.set ?? 1));
    revs.setAttribute('Location', '7.75');
    revs.setAttribute('RevisionMode', rm?.active ? 'Yes' : 'No');
    const layout = childElements(root).find((c) => c.nodeName === 'PageLayout');
    if (layout) {
      root.insertBefore(revs, layout);
      root.insertBefore(doc.createTextNode('\n  '), layout);
    } else {
      root.appendChild(doc.createTextNode('\n  '));
      root.appendChild(revs);
    }
  } else if (rm) {
    const was = readRevisionMode(root)!;
    if (was.set !== rm.set) revs.setAttribute('ActiveSet', String(rm.set));
    if (was.active !== rm.active) revs.setAttribute('RevisionMode', rm.active ? 'Yes' : 'No');
  }
  const have = new Set(childElements(revs).filter((c) => c.nodeName === 'Revision').map((c) => Number(c.getAttribute('ID'))));
  for (const r of REVISION_SETS) {
    if (!used.has(r.id) || have.has(r.id)) continue;
    const el = doc.createElement('Revision');
    el.setAttribute('ID', String(r.id));
    el.setAttribute('Mark', '*');
    el.setAttribute('Name', r.fdxName);
    revs.appendChild(el);
  }
}

export function serializeFdx(script: Script): string {
  const doc = parseXml(script.fdxShell ?? DEFAULT_SHELL);
  const content = findContent(doc);
  while (content.firstChild) content.removeChild(content.firstChild);
  if (!script.fdxShell) writeElementSettings(doc, script);
  if (script.titlePage?.edited) writeTitlePage(doc, script);
  writeRevisions(doc, script);
  writeBands(doc, script);

  const ps = script.paragraphs;
  const before = (p: Paragraph) => (p.extraBefore ?? []).forEach((raw) => {
    content.appendChild(doc.createTextNode('\n    '));
    appendXml(doc, content, raw);
  });
  for (let i = 0; i < ps.length; ) {
    const g = ps[i].dualGroup;
    before(ps[i]);
    content.appendChild(doc.createTextNode('\n    '));
    if (g === undefined) {
      content.appendChild(buildParagraph(doc, ps[i]));
      i += 1;
      continue;
    }
    const w = ps[i].dualWrapper ?? {};
    // A dual dialogue has two speakers: a third cue with the same group starts a new one.
    const group: Paragraph[] = [];
    let cues = 0;
    while (i < ps.length && ps[i].dualGroup === g) {
      if (ps[i].type === 'character' && ++cues > 2) break;
      group.push(ps[i]);
      i += 1;
    }
    const outer = doc.createElement('Paragraph');
    for (const [k, v] of Object.entries(w.outerAttrs ?? {})) outer.setAttribute(k, v);
    const dual = doc.createElement('DualDialogue');
    for (const [k, v] of Object.entries(w.dualAttrs ?? {})) dual.setAttribute(k, v);
    // Children go back in their recorded order; paragraphs added or removed by editing fill in.
    const dx = w.dualExtra ?? [];
    let pi = 0;
    let xi = 0;
    for (const t of w.dualOrder ?? 'X'.repeat(dx.length) + 'P'.repeat(group.length)) {
      if (t === 'P' && pi < group.length) dual.appendChild(buildParagraph(doc, group[pi++]));
      else if (t === 'X' && xi < dx.length) appendXml(doc, dual, dx[xi++]);
    }
    while (xi < dx.length) appendXml(doc, dual, dx[xi++]);
    while (pi < group.length) dual.appendChild(buildParagraph(doc, group[pi++]));
    const ox = w.outerExtra ?? [];
    let oi = 0;
    let placed = false;
    for (const t of w.outerOrder ?? 'D' + 'X'.repeat(ox.length)) {
      if (t === 'D' && !placed) {
        outer.appendChild(dual);
        placed = true;
      } else if (t === 'X' && oi < ox.length) appendXml(doc, outer, ox[oi++]);
    }
    if (!placed) outer.appendChild(dual);
    while (oi < ox.length) appendXml(doc, outer, ox[oi++]);
    content.appendChild(outer);
  }
  (script.contentTail ?? []).forEach((raw) => {
    content.appendChild(doc.createTextNode('\n    '));
    appendXml(doc, content, raw);
  });
  content.appendChild(doc.createTextNode('\n  '));

  let out = new XMLSerializer().serializeToString(doc);
  if (!out.startsWith('<?xml')) out = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n${out}`;
  return out;
}
