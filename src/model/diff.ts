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

// Words that stand in almost any line: sharing one of these says little about two lines being the same one.
const SMALL = new Set(
  'the a an i he she it we you they me him her us them my your his its our to is are was be of and or in on at for so no not do don t s re ll yang di ke dari dan atau aku saya gue gw kamu lu lo dia ia kita kami mereka ini itu ya ga gak nggak tidak bukan ada juga aja saja sih kok dong deh kan si'.split(' '),
);
const weight = (w: string) => (SMALL.has(w) ? 0.25 : 1);
const tokens = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** How much two texts say the same (0–1): shared words, small ones counting less; "wait" and "waiting" count nearly as one. */
export function likeness(a: string, b: string): number {
  return alike(tokens(a), tokens(b));
}
function alike(x: string[], y: string[]): number {
  const total = [...x, ...y].reduce((n, w) => n + weight(w), 0);
  if (!x.length || !y.length) return 0;
  const left = new Map<string, number>();
  for (const w of x) left.set(w, (left.get(w) ?? 0) + 1);
  let hit = 0;
  const rest: string[] = [];
  for (const w of y) {
    const n = left.get(w) ?? 0;
    if (n) {
      hit += 2 * weight(w);
      left.set(w, n - 1);
    } else rest.push(w);
  }
  const over = [...left].flatMap(([w, n]) => Array<string>(n).fill(w)).filter((w) => w.length >= 4);
  for (const w of rest) {
    const k = w.length < 4 ? -1 : over.findIndex((v) => v.startsWith(w) || w.startsWith(v));
    if (k >= 0) hit += 0.8 * (weight(w) + weight(over.splice(k, 1)[0]));
  }
  return hit / total;
}

/** A paragraph ready to be compared: who speaks is part of it, so that one character's "Ya." never becomes another's. */
interface Line {
  type: Paragraph['type'];
  text: string;
  words: string[];
  speaker: string;
}
function linesOf(ps: Paragraph[]): Line[] {
  let speaker = '';
  return ps.map((p) => {
    const text = paragraphText(p).replace(/\s+/g, ' ').trim();
    if (p.type === 'character') speaker = text.replace(/\(.*?\)/g, '').trim().toUpperCase();
    else if (p.type !== 'dialogue' && p.type !== 'parenthetical' && p.type !== 'lyrics') speaker = '';
    return { type: p.type, text, words: tokens(text), speaker };
  });
}

/** Is `b` the line `a`, rewritten? 0 = no; higher = surer. */
function rewritten(a: Line, b: Line, alone: boolean): number {
  if (a.type !== b.type) return a.text && a.text === b.text ? 1 : 0; // only the element changed
  const same = a.speaker === b.speaker;
  const like = alike(a.words, b.words);
  const long = Math.max(a.words.length, b.words.length);
  // A long line cannot have come from two words, whatever they share.
  if (long > 4 && Math.min(a.words.length, b.words.length) / long < 0.25) return 0;
  if (long <= 4) {
    // So little to go by: the surroundings decide. The only line of that character here, in the same speech, was rewritten;
    // without that it has to be nearly the same words.
    if (alone && same && a.speaker) return Math.max(like, 0.4);
    return like >= 0.6 ? like * (same ? 1 : 0.7) : 0;
  }
  return like >= 0.4 ? like * (same ? 1 : 0.9) : 0;
}

/** Which removed lines stand again, changed, among the added ones: the best fit as a whole, in order. */
function pairUp(dels: number[], adds: number[], a: Line[], b: Line[]): [number, number][] {
  if (!dels.length || !adds.length) return [];
  const n = dels.length;
  const m = adds.length;
  const count = (list: number[], of: Line[]) => {
    const c = new Map<string, number>();
    for (const i of list) c.set(`${of[i].type}\u0001${of[i].speaker}`, (c.get(`${of[i].type}\u0001${of[i].speaker}`) ?? 0) + 1);
    return (i: number) => c.get(`${of[i].type}\u0001${of[i].speaker}`) === 1;
  };
  const lone = [count(dels, a), count(adds, b)];
  const score = (i: number, j: number) => rewritten(a[dels[i]], b[adds[j]], lone[0](dels[i]) && lone[1](adds[j]));
  const out: [number, number][] = [];
  if (n * m > 40_000) {
    // A stretch this size was written anew: look only near the same height in it.
    for (let i = 0, from = 0; i < n; i++) {
      const mid = Math.round((i * m) / n);
      let best = -1;
      let top = 0;
      for (let j = Math.max(from, mid - 20); j < Math.min(m, mid + 20); j++) {
        const s = score(i, j);
        if (s > top) [top, best] = [s, j];
      }
      if (best >= 0) {
        out.push([i, best]);
        from = best + 1;
      }
    }
    return out;
  }
  const s = new Float32Array(n * m);
  const t = new Float32Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) {
      const x = (s[i * m + j] = score(i, j));
      t[i * (m + 1) + j] = Math.max(x ? x + t[(i + 1) * (m + 1) + j + 1] : 0, t[(i + 1) * (m + 1) + j], t[i * (m + 1) + j + 1]);
    }
  for (let i = 0, j = 0; i < n && j < m; ) {
    const here = t[i * (m + 1) + j];
    const x = s[i * m + j];
    if (x && Math.abs(here - (x + t[(i + 1) * (m + 1) + j + 1])) < 1e-4) out.push([i++, j++]);
    else if (Math.abs(here - t[(i + 1) * (m + 1) + j]) < 1e-4) i++;
    else j++;
  }
  return out;
}

const keyOf = (p: Paragraph) => `${p.type}\u0001${paragraphText(p).replace(/\s+/g, ' ').trim()}`;

export function diffScripts(old: Paragraph[], now: Paragraph[]): Change[] {
  const a = old.map(keyOf);
  const b = now.map(keyOf);
  const was = linesOf(old);
  const is = linesOf(now);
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
    const gones = dels.filter((d) => !movable(old[d], a[d]));
    const news = adds.filter((x) => !movable(now[x], b[x]));
    const beside = new Map(pairUp(gones, news, was, is).map(([d, x]) => [gones[d], news[x]]));
    let from = 0;
    for (const d of dels) {
      const to = beside.get(d);
      if (to === undefined) {
        out.push({ k: 'del', a: d, ...(movable(old[d], a[d]) ? { moved: true } : {}) });
        continue;
      }
      for (; adds[from] !== to; from++) out.push({ k: 'add', b: adds[from], ...(movable(now[adds[from]], b[adds[from]]) ? { moved: true } : {}) });
      out.push({ k: 'mod', a: d, b: to, words: diffWords(paragraphText(old[d]), paragraphText(now[to])) });
      from++;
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
