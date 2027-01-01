// Small helpers over xmldom, for the formats that are XML inside.

import { DOMParser, type Document, type Element, type Node } from '@xmldom/xmldom';
import { ConvertError } from './zip';

export type El = Element;

export function parseXml(text: string): Document {
  try {
    const doc = new DOMParser({ onError: (level, msg) => { if (level === 'fatalError') throw new Error(msg); } }).parseFromString(text, 'text/xml');
    if (doc?.documentElement) return doc;
  } catch {
    // below
  }
  throw new ConvertError('Isi file ini tidak bisa dibaca.');
}

/** Name without its namespace prefix. */
export const nameOf = (n: Node): string => n.nodeName.replace(/^.*:/, '');

export function kids(el: Node | null | undefined, name?: string): El[] {
  const out: El[] = [];
  for (let c = el?.firstChild ?? null; c; c = c.nextSibling) if (c.nodeType === 1 && (!name || nameOf(c) === name)) out.push(c as El);
  return out;
}
export const kid = (el: Node | null | undefined, name: string): El | undefined => kids(el, name)[0];

/** An attribute by its name without prefix. */
export function attr(el: El | undefined, name: string): string | undefined {
  if (!el) return undefined;
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes.item(i)!;
    if (a.nodeName.replace(/^.*:/, '') === name) return a.nodeValue ?? '';
  }
  return undefined;
}
