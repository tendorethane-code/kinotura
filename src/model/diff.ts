// What changed between two versions of a script: whole paragraphs first, then the words inside a changed one.
// Paragraphs are matched by what they say, not by id, so a version from another app or an older file compares too.

import { paragraphText, type Paragraph } from './types';

export interface WordPart {
  k: 'same' | 'del' | 'add';
  text: string;
}
export interface Change {
  k: 'same' | 'mod' | 'del' | 'add';
  /** Paragraph index in the old and in the new version. */
  a?: number;
  b?: number;
  /** Words, for 'mod'. */
  words?: WordPart[];
  /** del/add: the same paragraph stands elsewhere in the other version. */
  moved?: boolean;
}

/** Longest increasing subsequence of `v`, as indexes. */
function lis(v: number[]): number[] {
  const tails: number[] = [];
  const prev: number[] = [];
  v.forEach((x, i) => {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (v[tails[mid]] < x) lo = mid + 1;
      else hi = mid;
    }
    prev[i] = lo ? tails[lo - 1] : -1;
    tails[lo] = i;
  });
  const out: number[] = [];
  for (let i = tails.length ? tails[tails.length - 1] : -1; i >= 0; i = prev[i]) out.push(i);
  return out.reverse();
}

/** Matching pairs [i, j] of two lists, in order. Lines that occur once on both sides anchor the rest (patience diff). */
export function matchLists(a: string[], b: string[]): [number, number][] {
  const out: [number, number][] = [];
  const run = (a0: number, a1: number, b0: number, b1: number) => {
    while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) out.push([a0++, b0++]);
    const tail: [number, number][] = [];
    while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) tail.push([--a1, --b1]);
    if (a0 < a1 && b0 < b1) {
      const seen = new Map<string, [number, number, number]>(); // count in a, count in b, index in b
      for (let i = a0; i < a1; i++) {
        const e = seen.get(a[i]) ?? [0, 0, -1];
        e[0]++;
        seen.set(a[i], e);
      }
      for (let j = b0; j < b1; j++) {
        const e = seen.get(b[j]);
        if (e) {
          e[1]++;
          e[2] = j;
        }
      }
      const pairs: [number, number][] = [];
      for (let i = a0; i < a1; i++) {
        const e = seen.get(a[i])!;
        if (e[0] === 1 && e[1] === 1) pairs.push([i, e[2]]);
      }
      const keep = lis(pairs.map((p) => p[1])).map((k) => pairs[k]);
      if (keep.length) {
        let i0 = a0;
        let j0 = b0;
        for (const [i, j] of keep) {
          run(i0, i, j0, j);
          out.push([i, j]);
          i0 = i + 1;
          j0 = j + 1;
        }
        run(i0, a1, j0, b1);
      } else if ((a1 - a0) * (b1 - b0) <= 250_000) {
        // No anchor: plain longest common subsequence, for stretches small enough.
        const n = a1 - a0;
        const m = b1 - b0;
        const t = new Uint16Array((n + 1) * (m + 1));
        for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i * (m + 1) + j] = a[a0 + i] === b[b0 + j] ? t[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(t[(i + 1) * (m + 1) + j], t[i * (m + 1) + j + 1]);
        for (let i = 0, j = 0; i < n && j < m; ) {
          if (a[a0 + i] === b[b0 + j]) out.push([a0 + i++, b0 + j++]);
          else if (t[(i + 1) * (m + 1) + j] >= t[i * (m + 1) + j + 1]) i++;
          else j++;
        }
      }
    }
    out.push(...tail.reverse());
  };
  run(0, a.length, 0, b.length);
  return out;
}

export function diffWords(a: string, b: string): WordPart[] {
  const cut = (t: string) => t.match(/\s+|[\p{L}\p{N}'’-]+|[^\s\p{L}\p{N}]/gu) ?? [];
  const x = cut(a);
  const y = cut(b);
  const out: WordPart[] = [];
  const put = (k: WordPart['k'], text: string) => {
    const last = out[out.length - 1];
    if (last?.k === k) last.text += text;
    else if (text) out.push({ k, text });
  };
  let i = 0;
  let j = 0;
  for (const [p, q] of [...matchLists(x, y), [x.length, y.length]]) {
    put('del', x.slice(i, p).join(''));
    put('add', y.slice(j, q).join(''));
    if (p < x.length) put('same', x[p]);
    i = p + 1;
    j = q + 1;
  }
  return out;
}

/** Share of the words two texts have in common (0–1). */
export function likeness(a: string, b: string): number {
  const w = (t: string) => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const x = w(a);
  const y = w(b);
  if (!x.length || !y.length) return 0;
  const n = new Map<string, number>();
  for (const t of x) n.set(t, (n.get(t) ?? 0) + 1);
  let hit = 0;
  for (const t of y) {
    const left = n.get(t) ?? 0;
    if (left) {
      hit++;
      n.set(t, left - 1);
    }
  }
  return (2 * hit) / (x.length + y.length);
}

const keyOf = (p: Paragraph) => `${p.type}\u0001${paragraphText(p).replace(/\s+/g, ' ').trim()}`;

export function diffScripts(old: Paragraph[], now: Paragraph[]): Change[] {
  const a = old.map(keyOf);
  const b = now.map(keyOf);
  const pairs = matchLists(a, b);
  const gone = new Map<string, number>();
  const fresh = new Map<string, number>();
  const count = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  {
    const ina = new Set(pairs.map((p) => p[0]));
    const inb = new Set(pairs.map((p) => p[1]));
    a.forEach((k, i) => !ina.has(i) && count(gone, k));
    b.forEach((k, j) => !inb.has(j) && count(fresh, k));
  }
  // A cue or an empty line stands in many places: only a paragraph with words of its own counts as moved.
  const movable = (p: Paragraph, k: string) => p.type !== 'character' && p.type !== 'transition' && paragraphText(p).trim().length >= 12 && !!gone.get(k) && !!fresh.get(k);
  const out: Change[] = [];
  let i = 0;
  let j = 0;
  for (const [p, q] of [...pairs, [a.length, b.length]]) {
    const dels: number[] = [];
    const adds: number[] = [];
    for (; i < p; i++) dels.push(i);
    for (; j < q; j++) adds.push(j);
    // Inside a changed stretch, put a rewritten paragraph beside its old self.
    let from = 0;
    for (const d of dels) {
      const k = movable(old[d], a[d]) ? -1 : adds.findIndex((x, n) => n >= from && (now[x].type === old[d].type ? !movable(now[x], b[x]) && likeness(paragraphText(old[d]), paragraphText(now[x])) >= 0.4 : paragraphText(old[d]).trim() !== '' && paragraphText(old[d]).trim() === paragraphText(now[x]).trim()));
      if (k < 0) {
        out.push({ k: 'del', a: d, ...(movable(old[d], a[d]) ? { moved: true } : {}) });
        continue;
      }
      for (const x of adds.slice(from, k)) out.push({ k: 'add', b: x, ...(movable(now[x], b[x]) ? { moved: true } : {}) });
      out.push({ k: 'mod', a: d, b: adds[k], words: diffWords(paragraphText(old[d]), paragraphText(now[adds[k]])) });
      from = k + 1;
    }
    for (const x of adds.slice(from)) out.push({ k: 'add', b: x, ...(movable(now[x], b[x]) ? { moved: true } : {}) });
    if (p < a.length) out.push({ k: 'same', a: p, b: q });
    i = p + 1;
    j = q + 1;
  }
  return out;
}

export interface DiffSummary {
  added: number;
  removed: number;
  changed: number;
  moved: number;
  /** Words now minus words then. */
  words: number;
}

export function summarize(c: Change[], old: Paragraph[], now: Paragraph[]): DiffSummary {
  const words = (ps: Paragraph[]) => ps.reduce((n, p) => n + (paragraphText(p).match(/\S+/g)?.length ?? 0), 0);
  return {
    added: c.filter((x) => x.k === 'add' && !x.moved).length,
    removed: c.filter((x) => x.k === 'del' && !x.moved).length,
    changed: c.filter((x) => x.k === 'mod').length,
    moved: c.filter((x) => x.k === 'add' && x.moved).length,
    words: words(now) - words(old),
  };
}
