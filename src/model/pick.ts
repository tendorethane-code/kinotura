// Which part of the script a PDF holds: some pages by their printed numbers, or some scenes (sides).

import { namesIn } from '../editor/rename';
import { pageName, type Layout } from '../layout/paginate';
import { paragraphText, type Paragraph } from './types';

/** "3-5, 8, 10A" → page indexes, or the first piece that is not a page. */
export function pickPages(text: string, layout: Layout): { pages: Set<number> } | { wrong: string } {
  const names = new Map(layout.pages.map((_, i) => [pageName(layout, i).toUpperCase(), i]));
  const pages = new Set<number>();
  const pieces = text.toUpperCase().replace(/\s*[–-]\s*/g, '-').split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  for (const piece of pieces) {
    const whole = names.get(piece);
    if (whole !== undefined) {
      pages.add(whole);
      continue;
    }
    const m = /^([0-9A-Z]+)-([0-9A-Z]+)$/.exec(piece);
    const a = m && names.get(m[1]);
    const b = m && names.get(m[2]);
    if (a === null || b === null || a === undefined || b === undefined || b < a) return { wrong: piece };
    for (let i = a; i <= b; i++) pages.add(i);
  }
  return pages.size ? { pages } : { wrong: text.trim() };
}

/** Paragraphs of these scenes (heading ids), heading to the next heading. */
export function parasOfScenes(ps: Paragraph[], ids: ReadonlySet<string>): Set<number> {
  const out = new Set<number>();
  let on = false;
  ps.forEach((p, i) => {
    if (p.type === 'scene') on = ids.has(p.id);
    if (on) out.add(i);
  });
  return out;
}

/** Scenes a character speaks in or is named in, by heading id. */
export function scenesOf(ps: Paragraph[], name: string): string[] {
  const out = new Set<string>();
  const word = new RegExp(`(^|[^\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu');
  let scene = '';
  for (const p of ps) {
    if (p.type === 'scene') scene = p.id;
    if (!scene || out.has(scene)) continue;
    if (p.type === 'character' ? namesIn(paragraphText(p)).includes(name.toUpperCase()) : p.type === 'action' && word.test(paragraphText(p))) out.add(scene);
  }
  return [...out];
}
