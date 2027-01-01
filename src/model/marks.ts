// Comments, bookmarks and the colours of characters: notes about the script that are never part of its text. They hang
// on Paragraph.id, so they follow a paragraph wherever it is moved.

import { namesIn } from '../editor/rename';
import { paragraphText, type Bookmark, type Comment, type Paragraph, type Person } from './types';

/** Who a comment is from. Every role has its own colour, so a page full of comments can be read at a glance. */
export const ROLES = [
  { id: 'writer', label: 'Penulis', color: '#d98f1f' },
  { id: 'director', label: 'Sutradara', color: '#3f6fd8' },
  { id: 'producer', label: 'Produser', color: '#3a9d5d' },
  { id: 'editor', label: 'Script editor', color: '#8a5fd0' },
  { id: 'cast', label: 'Pemain', color: '#c9508f' },
  { id: 'other', label: 'Lainnya', color: '#2f8fb5' },
] as const;
export const roleOf = (id: string | undefined): (typeof ROLES)[number] => ROLES.find((r) => r.id === id) ?? ROLES[0];

export interface Placed<T> {
  item: T;
  /** Index of its paragraph; -1 when that paragraph is gone. */
  para: number;
}

/** In script order; those whose paragraph was deleted come last (they are kept: Undo can bring the paragraph back). */
export function inOrder<T extends { para: string; at?: number }>(items: T[], ps: Paragraph[]): Placed<T>[] {
  const at = new Map(ps.map((p, i) => [p.id, i]));
  return items
    .map((item) => ({ item, para: at.get(item.para) ?? -1 }))
    .sort((a, b) => (a.para < 0 ? 1e9 : a.para) - (b.para < 0 ? 1e9 : b.para) || (a.item.at ?? 0) - (b.item.at ?? 0));
}

/** Where the words a comment is about stand in the paragraph now; null = changed since, or about the whole paragraph. */
export function quoteRange(text: string, quote: string | undefined): [number, number] | null {
  if (!quote) return null;
  const i = text.indexOf(quote);
  return i < 0 ? null : [i, i + quote.length];
}

/** The colour of each speech (cue, parenthetical, dialogue), by paragraph index. Two speakers: the first with a colour. */
export function speechColors(ps: { type: string; text: string }[], people: Record<string, Person> | undefined): Map<number, string> {
  const out = new Map<number, string>();
  const colors = new Map(Object.entries(people ?? {}).filter(([, p]) => p.color && /^#[0-9a-f]{6}$/i.test(p.color)).map(([n, p]) => [n, p.color!]));
  if (!colors.size) return out;
  let now: string | undefined;
  ps.forEach((p, i) => {
    if (p.type === 'character') now = namesIn(p.text).map((n) => colors.get(n)).find(Boolean);
    else if (p.type !== 'dialogue' && p.type !== 'parenthetical' && p.type !== 'lyrics') now = undefined;
    if (now) out.set(i, now);
  });
  return out;
}
export const plain = (ps: Paragraph[]): { type: string; text: string }[] => ps.map((p) => ({ type: p.type, text: p.type === 'character' ? paragraphText(p) : '' }));

export function toggleBookmark(list: Bookmark[], para: string, id: string): { list: Bookmark[]; added: boolean } {
  const has = list.some((b) => b.para === para);
  return { list: has ? list.filter((b) => b.para !== para) : [...list, { id, para }], added: !has };
}

/** Undefined instead of an empty list, so an untouched script stays as it was. */
export const orNone = <T>(list: T[]): T[] | undefined => (list.length ? list : undefined);

export const openComments = (c: Comment[] | undefined): number => (c ?? []).filter((x) => !x.done).length;
