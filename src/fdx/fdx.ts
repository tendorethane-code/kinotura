import { DOMParser, XMLSerializer, type Document, type Element, type Node } from '@xmldom/xmldom';
import { ELEMENTS, elementFromFdx } from '../model/elements';
import { newId, type Paragraph, type Run, type Script } from '../model/types';

// FDX is Final Draft's XML format. There is no public official schema: this reader handles the
// structure seen in real files (FinalDraft > Content > Paragraph[Type] > Text) and keeps whatever
// it does not understand, so opening and saving a file in Kinotura does not drop Final Draft data.

export class FdxError extends Error {}

/** Version attribute of new files. UNVERIFIED which value current Final Draft writes. */
const DEFAULT_SHELL = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="4">
  <Content></Content>
</FinalDraft>`;

const BIU = new Set(['bold', 'italic', 'underline']);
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
      else rest.push(token);
    }
    if (rest.length) extra.Style = rest.join('+');
  }
  if (Object.keys(extra).length) run.extra = extra;
  return run;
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
  for (const child of childElements(el)) {
    if (child.nodeName === 'Text') p.runs.push(parseRun(child));
    else extraXml.push(serializer.serializeToString(child));
  }
  if (extraXml.length) p.extraXml = extraXml;
  p.runs = p.runs.filter((r) => r.text.length > 0 || r.extra);
  return p;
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
  let group = 0;

  for (const child of childElements(content)) {
    if (child.nodeName !== 'Paragraph') {
      warnings.push(`Elemen <${child.nodeName}> di dalam Content dilewati.`);
      continue;
    }
    const dual = childElements(child).find((c) => c.nodeName === 'DualDialogue');
    if (dual) {
      group += 1;
      for (const inner of childElements(dual)) {
        if (inner.nodeName === 'Paragraph') paragraphs.push(parseParagraph(inner, serializer, group));
      }
      continue;
    }
    paragraphs.push(parseParagraph(child, serializer));
  }

  while (content.firstChild) content.removeChild(content.firstChild);
  const fdxShell = serializer.serializeToString(doc);
  return { script: { title, paragraphs, fdxShell }, warnings };
}

function styleOf(run: Run): string | undefined {
  const tokens: string[] = [];
  if (run.bold) tokens.push('Bold');
  if (run.italic) tokens.push('Italic');
  if (run.underline) tokens.push('Underline');
  if (run.extra?.Style) tokens.push(...run.extra.Style.split('+').filter((t) => !BIU.has(t.toLowerCase())));
  return tokens.length ? tokens.join('+') : undefined;
}

function buildParagraph(doc: Document, p: Paragraph): Element {
  const el = doc.createElement('Paragraph');
  el.setAttribute('Type', p.rawType ?? ELEMENTS[p.type].fdxType);
  for (const [k, v] of Object.entries(p.extraAttrs ?? {})) el.setAttribute(k, v);

  for (const raw of p.extraXml ?? []) {
    const frag = parseXml(raw).documentElement;
    if (frag) el.appendChild(doc.importNode(frag, true));
  }

  const upper = ELEMENTS[p.type].uppercase && !p.rawType;
  const runs = p.runs.length ? p.runs : [{ text: '' }];
  for (const run of runs) {
    const t = doc.createElement('Text');
    for (const [k, v] of Object.entries(run.extra ?? {})) if (k !== 'Style') t.setAttribute(k, v);
    const style = styleOf(run);
    if (style) t.setAttribute('Style', style);
    const text = upper ? run.text.toUpperCase() : run.text;
    if (text) t.appendChild(doc.createTextNode(text));
    el.appendChild(t);
  }
  return el;
}

export function serializeFdx(script: Script): string {
  const doc = parseXml(script.fdxShell ?? DEFAULT_SHELL);
  const content = findContent(doc);
  while (content.firstChild) content.removeChild(content.firstChild);

  const ps = script.paragraphs;
  for (let i = 0; i < ps.length; ) {
    content.appendChild(doc.createTextNode('\n    '));
    const g = ps[i].dualGroup;
    if (g === undefined) {
      content.appendChild(buildParagraph(doc, ps[i]));
      i += 1;
      continue;
    }
    const outer = doc.createElement('Paragraph');
    const dual = doc.createElement('DualDialogue');
    outer.appendChild(dual);
    while (i < ps.length && ps[i].dualGroup === g) {
      dual.appendChild(buildParagraph(doc, ps[i]));
      i += 1;
    }
    content.appendChild(outer);
  }
  content.appendChild(doc.createTextNode('\n  '));

  let out = new XMLSerializer().serializeToString(doc);
  if (!out.startsWith('<?xml')) out = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n${out}`;
  return out;
}
