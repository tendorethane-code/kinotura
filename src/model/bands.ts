// Header and footer of the script pages: up to three texts each (left, centre, right), the same in the editor's page
// view and in the PDF. The page number is not one of them: it always stands at the far right of the header.

import type { PrintSettings } from './types';

export type BandKind = 'header' | 'footer';
export interface BandTexts {
  left: string;
  center: string;
  right: string;
}

const KEYS = {
  header: ['headerLeft', 'header', 'headerRight', 'headerFirstPage'],
  footer: ['footerLeft', 'footer', 'footerRight', 'footerFirstPage'],
} as const;

/** The texts as written in the settings, fields not filled in. */
export function bandOf(print: PrintSettings, kind: BandKind): BandTexts {
  const [l, c, r] = KEYS[kind];
  return { left: print[l]?.trim() ?? '', center: print[c]?.trim() ?? '', right: print[r]?.trim() ?? '' };
}

export const hasBand = (print: PrintSettings, kind: BandKind): boolean => Object.values(bandOf(print, kind)).some(Boolean);

/** What is printed on script page `idx` (0-based), or null for nothing. */
export function bandOn(print: PrintSettings, kind: BandKind, idx: number, info: { title?: string; date?: string; page?: string }): BandTexts | null {
  if (idx === 0 && print[KEYS[kind][3]] === false) return null;
  const fill = (t: string) =>
    t
      .replace(/\{TITLE\}/gi, () => info.title ?? '')
      .replace(/\{DATE\}/gi, () => info.date ?? '')
      .replace(/\{PAGE\}/gi, info.page ?? String(idx + 1));
  const b = bandOf(print, kind);
  const out = { left: fill(b.left), center: fill(b.center), right: fill(b.right) };
  return out.left || out.center || out.right ? out : null;
}

/** {DATE} as printed. */
export const bandDate = (now = new Date()): string => now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

/** Did the writer change the header or footer? Then the .fdx gets a new one; otherwise the file keeps its own. */
export function sameBands(a: PrintSettings, b: PrintSettings): boolean {
  return (['header', 'footer'] as const).every((k) => {
    const x = bandOf(a, k);
    const y = bandOf(b, k);
    return x.left === y.left && x.center === y.center && x.right === y.right && (a[KEYS[k][3]] !== false) === (b[KEYS[k][3]] !== false);
  });
}
