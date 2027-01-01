// Lacak perubahan: the script as it was when tracking began, against the script as it is now. Nothing in the text itself
// is marked, so writing stays as fast and .fdx as clean as ever. Paragraphs are compared by id.

import { diffWords, type WordPart } from './diff';
import { paragraphText, type Paragraph, type Tracking } from './types';

export interface TrackedChange {
  /** Paragraph.id. */
  id: string;
  k: 'mod' | 'add' | 'del';
  /** Index in the script now; for a removed paragraph the one it stood in front of (or the end). */
  para: number;
  /** mod: word by word; add and del: all of it. */
  words: WordPart[];
  /** Also another element now. */
  type?: [Paragraph['type'], Paragraph['type']];
  by?: string;
  at?: number;
}

const same = (a: Paragraph, b: Paragraph) => a.type === b.type && paragraphText(a) === paragraphText(b);

export function trackedChanges(t: Tracking, ps: Paragraph[]): TrackedChange[] {
  const was = new Map(t.base.map((p) => [p.id, p]));
  const now = new Map(ps.map((p, i) => [p.id, i]));
  const who = (id: string) => ({ ...(t.log?.[id]?.by ? { by: t.log[id].by } : {}), ...(t.log?.[id]?.at ? { at: t.log[id].at } : {}) });
  const out: TrackedChange[] = [];
  ps.forEach((p, i) => {
    const old = was.get(p.id);
    const text = paragraphText(p);
    if (!old) {
      if (text.trim()) out.push({ id: p.id, k: 'add', para: i, words: [{ k: 'add', text }], ...who(p.id) });
    } else if (!same(old, p)) out.push({ id: p.id, k: 'mod', para: i, words: diffWords(paragraphText(old), text), ...(old.type !== p.type ? { type: [old.type, p.type] as TrackedChange['type'] } : {}), ...who(p.id) });
  });
  // A removed paragraph is shown where it stood: in front of the next one that is still there.
  let next = ps.length;
  for (let i = t.base.length - 1; i >= 0; i--) {
    const p = t.base[i];
    const k = now.get(p.id);
    if (k !== undefined) next = k;
    else if (paragraphText(p).trim()) out.push({ id: p.id, k: 'del', para: next, words: [{ k: 'del', text: paragraphText(p) }], ...who(p.id) });
  }
  const at = new Map(t.base.map((p, i) => [p.id, i]));
  return out.sort((a, b) => a.para - b.para || (a.k === 'del' ? 0 : 1) - (b.k === 'del' ? 0 : 1) || (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
}

const bare = (p: Paragraph): Paragraph => ({ id: p.id, type: p.type, runs: p.runs, ...(p.rawType ? { rawType: p.rawType } : {}), ...(p.extraAttrs ? { extraAttrs: p.extraAttrs } : {}) });

export const startTracking = (ps: Paragraph[], by: string, at: number): Tracking => ({ at, ...(by ? { by } : {}), base: ps.map(bare) });

/** Accept one change: from now on it is how the script was. */
export function acceptChange(t: Tracking, ps: Paragraph[], id: string): Tracking {
  const k = ps.findIndex((p) => p.id === id);
  const log = Object.fromEntries(Object.entries(t.log ?? {}).filter(([x]) => x !== id));
  if (k < 0) return { ...t, log, base: t.base.filter((p) => p.id !== id) };
  const p = bare(ps[k]);
  if (t.base.some((x) => x.id === id)) return { ...t, log, base: t.base.map((x) => (x.id === id ? p : x)) };
  // Behind the nearest paragraph above it that the old version has too.
  const known = new Map(t.base.map((x, i) => [x.id, i]));
  let at = -1;
  for (let i = k - 1; i >= 0 && at < 0; i--) at = known.get(ps[i].id) ?? -1;
  return { ...t, log, base: [...t.base.slice(0, at + 1), p, ...t.base.slice(at + 1)] };
}

/** Note who made each change, and when. Changes that someone else made and nobody touched since keep their name. */
export function signChanges(t: Tracking, ps: Paragraph[], by: string, at: number): Tracking {
  const text = new Map(ps.map((p) => [p.id, paragraphText(p)]));
  const log: NonNullable<Tracking['log']> = {};
  let changed = false;
  for (const c of trackedChanges({ ...t, log: undefined }, ps)) {
    const now = `${c.k}${text.get(c.id) ?? ''}`;
    const was = t.log?.[c.id];
    if (was && was.of === hash(now)) log[c.id] = was;
    else {
      log[c.id] = { at, of: hash(now), ...(by ? { by } : {}) };
      changed = true;
    }
  }
  return changed || Object.keys(log).length !== Object.keys(t.log ?? {}).length ? { ...t, log } : t;
}

/** Short and only for telling "the same as last time"; not for anything that must be safe. */
function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
