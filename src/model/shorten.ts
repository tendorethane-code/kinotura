// Pendekkan naskah: paragraphs whose last line holds only a word or two. Rewriting a little there wins a whole line.

import type { Layout } from '../layout/paginate';
import type { Paragraph } from './types';

export interface Hanging {
  para: number;
  /** What stands alone on the last line. */
  words: string;
  lines: number;
}

/** Longest last line that counts as hanging. */
export const HANGING = 12;

export function hangingLines(ps: Paragraph[], l: Layout, most = HANGING): Hanging[] {
  const of = new Map<number, string[]>();
  for (const page of l.pages) for (const x of page.lines) if (x && !x.synthetic) of.set(x.para, [...(of.get(x.para) ?? []), x.text]);
  const out: Hanging[] = [];
  for (const [para, lines] of of) {
    const type = ps[para]?.type;
    if (type !== 'action' && type !== 'dialogue' && type !== 'general' && type !== 'parenthetical') continue;
    const words = lines[lines.length - 1].trim();
    if (lines.length > 1 && words && words.length <= most) out.push({ para, words, lines: lines.length });
  }
  // Shortest first: the easiest to win.
  return out.sort((a, b) => a.words.length - b.words.length || a.para - b.para);
}

/** Lines on the last page: so many lines less and the script is a page shorter. */
export function linesOnLastPage(l: Layout): number {
  const last = l.pages[l.pages.length - 1]?.lines ?? [];
  let n = last.length;
  while (n && !last[n - 1]) n--;
  return n;
}
