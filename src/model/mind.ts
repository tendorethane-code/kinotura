// Mind map: loose ideas on a plane, joined by lines. Everything here is arithmetic on plain data, so the screen, the
// picture and the tests share it. Kinotura-only: part of .kinotura, never of .fdx or the PDF.

import type { StoryMap } from './structure';
import { newId, type Beat, type MindCard, type MindLine, type MindMap, type Person, type StoryStructure } from './types';
import { beatsInOrder } from './beats';
import type { PersonStats } from './people';

export const EMPTY: MindMap = { cards: [], lines: [] };
export const MAX_TEXT = 2000;

/** Centre and size. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Size = (id: string) => { w: number; h: number };
export type Side = 'left' | 'right' | 'up' | 'down';

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** From a file: cards and lines that make sense, nothing else. */
export function readMind(v: unknown): MindMap | undefined {
  if (!rec(v) || !Array.isArray(v.cards)) return undefined;
  const cards = new Map<string, MindCard>();
  for (const c of v.cards) {
    if (!rec(c) || typeof c.id !== 'string' || !c.id || cards.has(c.id)) continue;
    const far = (n: unknown) => (num(n) ? Math.max(-1e5, Math.min(1e5, n)) : 0);
    const look = c.look === 'title' || c.look === 'note' ? c.look : undefined;
    const color = typeof c.color === 'string' && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : undefined;
    const links = { beat: str(c.beat), scene: str(c.scene), person: str(c.person) };
    cards.set(c.id, { id: c.id, text: typeof c.text === 'string' ? c.text.slice(0, MAX_TEXT) : '', x: far(c.x), y: far(c.y), ...(look ? { look } : {}), ...(color ? { color } : {}), ...Object.fromEntries(Object.entries(links).filter(([, x]) => x)) });
  }
  const lines: MindLine[] = [];
  const seen = new Set<string>();
  for (const l of Array.isArray(v.lines) ? v.lines : []) {
    if (!rec(l) || typeof l.id !== 'string' || seen.has(l.id) || typeof l.from !== 'string' || typeof l.to !== 'string') continue;
    if (l.from === l.to || !cards.has(l.from) || !cards.has(l.to) || joined(lines, l.from, l.to)) continue;
    seen.add(l.id);
    lines.push({ id: l.id, from: l.from, to: l.to, ...(str(l.label) ? { label: (l.label as string).slice(0, 80) } : {}) });
  }
  return cards.size ? { cards: [...cards.values()], lines } : undefined;
}

export const joined = (lines: MindLine[], a: string, b: string): MindLine | undefined => lines.find((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));

// ---------- changes (always a new map; the old one is what Undo goes back to) ----------

export const addCards = (m: MindMap, cards: MindCard[], lines: MindLine[] = []): MindMap => ({ cards: [...m.cards, ...cards], lines: [...m.lines, ...lines] });
export function patchCard(m: MindMap, id: string, p: Partial<MindCard>): MindMap {
  return {
    ...m,
    cards: m.cards.map((c) => {
      if (c.id !== id) return c;
      const next = { ...c, ...p };
      for (const k of Object.keys(next) as (keyof MindCard)[]) if (next[k] === undefined) delete next[k];
      return next;
    }),
  };
}
export function removeCards(m: MindMap, ids: ReadonlySet<string>): MindMap {
  return { cards: m.cards.filter((c) => !ids.has(c.id)), lines: m.lines.filter((l) => !ids.has(l.from) && !ids.has(l.to)) };
}
/** Join two cards; the same map when they already are, or when it is one card. */
export function connect(m: MindMap, from: string, to: string): MindMap {
  if (from === to || joined(m.lines, from, to)) return m;
  return { ...m, lines: [...m.lines, { id: newId(), from, to }] };
}
export const moveCards = (m: MindMap, at: ReadonlyMap<string, { x: number; y: number }>): MindMap => ({ ...m, cards: m.cards.map((c) => (at.has(c.id) ? { ...c, x: Math.round(at.get(c.id)!.x), y: Math.round(at.get(c.id)!.y) } : c)) });

/** A card and everything that hangs from it, following the lines outward (circles are walked once). */
export function branch(m: MindMap, id: string): Set<string> {
  const out = new Set([id]);
  const todo = [id];
  for (let at = todo.pop(); at !== undefined; at = todo.pop())
    for (const l of m.lines)
      if (l.from === at && !out.has(l.to)) {
        out.add(l.to);
        todo.push(l.to);
      }
  return out;
}
export const parentOf = (m: MindMap, id: string): string | undefined => m.lines.find((l) => l.to === id)?.from;

// ---------- where things go ----------

export const hits = (a: Box, b: Box, gap = 0): boolean => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

/** A free place for a new card of `size` beside `from`, as near to straight on as possible. */
export function freeSpot(boxes: Box[], from: Box, side: Side, size: { w: number; h: number }, gap = 64): { x: number; y: number } {
  const flat = side === 'left' || side === 'right';
  const sign = side === 'left' || side === 'up' ? -1 : 1;
  const step = flat ? size.h + 18 : size.w + 24;
  for (let far = 0; far < 6; far++)
    for (let k = 0; k < 15; k++) {
      // 0, +1, -1, +2, -2 …
      const off = (k % 2 ? (k + 1) / 2 : -k / 2) * step;
      const out = gap + far * ((flat ? size.w : size.h) + gap);
      const at = flat ? { x: from.x + sign * ((from.w + size.w) / 2 + out), y: from.y + off } : { x: from.x + off, y: from.y + sign * ((from.h + size.h) / 2 + out) };
      if (!boxes.some((b) => hits({ ...at, ...size }, b, 10))) return at;
    }
  return { x: from.x + sign * 400, y: from.y + 400 };
}

/** The side a new branch grows to: away from where the card itself hangs. */
export function growSide(m: MindMap, id: string): Side {
  const me = m.cards.find((c) => c.id === id);
  const up = m.cards.find((c) => c.id === parentOf(m, id));
  if (!me || !up) return 'right';
  const dx = me.x - up.x;
  const dy = me.y - up.y;
  return Math.abs(dx) >= Math.abs(dy) * 0.6 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}

export function bounds(boxes: Box[]): { left: number; top: number; right: number; bottom: number } | null {
  if (!boxes.length) return null;
  return {
    left: Math.min(...boxes.map((b) => b.x - b.w / 2)),
    top: Math.min(...boxes.map((b) => b.y - b.h / 2)),
    right: Math.max(...boxes.map((b) => b.x + b.w / 2)),
    bottom: Math.max(...boxes.map((b) => b.y + b.h / 2)),
  };
}

/**
 * A soft curve from edge to edge, leaving and arriving straight, and its middle (for the label). `direct`: a plain line
 * from centre to centre, for a net of bonds where every curve would cross the others.
 */
export function curve(a: Box, b: Box, direct = false): { d: string; x: number; y: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (direct) {
    const edge = (q: Box) => Math.min(0.5, dx ? q.w / 2 / Math.abs(dx) : 1, dy ? q.h / 2 / Math.abs(dy) : 1);
    const [s, e] = [edge(a), 1 - edge(b)];
    const r = (n: number) => Math.round(n * 10) / 10;
    return { d: `M${r(a.x + dx * s)} ${r(a.y + dy * s)}L${r(a.x + dx * e)} ${r(a.y + dy * e)}`, x: a.x + (dx * (s + e)) / 2, y: a.y + (dy * (s + e)) / 2 };
  }
  // Sideways whenever there is room beside each other: a column of branches must not loop over its own cards.
  const beside = Math.abs(dx) - (a.w + b.w) / 2;
  const flat = beside >= 40 || beside >= Math.abs(dy) - (a.h + b.h) / 2;
  const s = flat ? { x: a.x + (Math.sign(dx) * a.w) / 2, y: a.y } : { x: a.x, y: a.y + (Math.sign(dy) * a.h) / 2 };
  const e = flat ? { x: b.x - (Math.sign(dx) * b.w) / 2, y: b.y } : { x: b.x, y: b.y - (Math.sign(dy) * b.h) / 2 };
  const pull = Math.max(18, Math.abs(flat ? e.x - s.x : e.y - s.y) * 0.5) * (Math.sign(flat ? dx : dy) || 1);
  const c1 = flat ? { x: s.x + pull, y: s.y } : { x: s.x, y: s.y + pull };
  const c2 = flat ? { x: e.x - pull, y: e.y } : { x: e.x, y: e.y - pull };
  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    d: `M${r(s.x)} ${r(s.y)}C${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(e.x)} ${r(e.y)}`,
    x: (s.x + 3 * c1.x + 3 * c2.x + e.x) / 8,
    y: (s.y + 3 * c1.y + 3 * c2.y + e.y) / 8,
  };
}

/** Direction from `b` to `a`, clockwise from straight up. */
const turn = (a: { x: number; y: number }, b: { x: number; y: number }): number => (Math.atan2(a.x - b.x, b.y - a.y) + 2 * Math.PI) % (2 * Math.PI);

/** Cards in rings of 7, 14… around one at 0,0, wide enough that none touch. */
function circle(ids: string[], hub: string, size: Size): Map<string, { x: number; y: number }> {
  for (let wide = 1; ; wide *= 1.15) {
    const out = new Map([[hub, { x: 0, y: 0 }]]);
    let ring = 1;
    for (let i = 0; i < ids.length; ring++) {
      const here = ids.slice(i, i + ring * 7);
      here.forEach((id, k) => {
        const a = (2 * Math.PI * k) / here.length + (ring % 2 ? 0 : Math.PI / here.length);
        out.set(id, { x: Math.sin(a) * 310 * ring * wide, y: -Math.cos(a) * 210 * ring * wide });
      });
      i += here.length;
    }
    const boxes = [...out].map(([id, q]) => ({ ...q, ...size(id) }));
    if (wide > 30 || !boxes.some((b, i) => boxes.some((c, k) => k < i && hits(b, c, 14)))) return out;
  }
}

const GAP_X = 72;
const GAP_Y = 18;
/**
 * Tidy up: every group of joined cards becomes a tree around its first idea, branches on both sides; cards without a
 * line go in rows underneath. Lines that close a circle stay, they just do not decide where a card goes.
 * `narrow`: for a phone, all branches on one side, so the whole fits at a size that can be read.
 */
export function arrange(m: MindMap, size: Size, narrow = false): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  const near = new Map<string, string[]>(m.cards.map((c) => [c.id, []]));
  for (const l of m.lines) {
    near.get(l.from)?.push(l.to);
    near.get(l.to)?.push(l.from);
  }
  const incoming = new Set(m.lines.map((l) => l.to));
  const card = new Map(m.cards.map((c) => [c.id, c]));
  const left = new Set(m.cards.map((c) => c.id));
  const groups: string[][] = [];
  for (const c of m.cards) {
    if (!left.has(c.id)) continue;
    const g = [c.id];
    left.delete(c.id);
    for (let i = 0; i < g.length; i++) for (const n of near.get(g[i])!) if (left.delete(n)) g.push(n);
    groups.push(g);
  }
  const trees = groups.filter((g) => g.length > 1);
  const loose = groups.filter((g) => g.length === 1).map((g) => g[0]);
  const root = (g: string[]) => {
    const score = (id: string) => (card.get(id)!.look === 'title' ? 1000 : 0) + (incoming.has(id) ? 0 : 500) + near.get(id)!.length;
    return g.reduce((a, b) => (score(b) > score(a) ? b : a));
  };
  const start = trees.length ? card.get(root(trees[0]))! : m.cards[0];
  let top: number | null = null;
  let low = start?.y ?? 0;
  for (const g of trees) {
    const r = root(g);
    const mine = m.lines.filter((l) => g.includes(l.from));
    // A net (who knows whom) has no branches to follow: a circle around the busiest one keeps its lines apart.
    const net = g.length > 3 && mine.length >= g.length * 1.15;
    const kids = new Map<string, string[]>();
    const seen = new Set([r]);
    const line = [r];
    for (let i = 0; i < line.length; i++) {
      // In the order they stand now, top to bottom: what the writer arranged by hand stays recognisable.
      const k = near.get(line[i])!.filter((x) => !seen.has(x)).sort((a, b) => card.get(a)!.y - card.get(b)!.y || card.get(a)!.x - card.get(b)!.x);
      k.forEach((x) => seen.add(x));
      kids.set(line[i], k);
      line.push(...k);
    }
    const tall = new Map<string, number>();
    for (const id of [...line].reverse()) {
      const k = kids.get(id)!;
      tall.set(id, Math.max(size(id).h, k.reduce((n, x) => n + tall.get(x)! + GAP_Y, -GAP_Y)));
    }
    const at = new Map<string, { x: number; y: number }>([[r, { x: 0, y: 0 }]]);
    const side = (list: string[], dir: 1 | -1, parent: string) => {
      const p = at.get(parent)!;
      let y = p.y - (list.reduce((n, x) => n + tall.get(x)! + GAP_Y, -GAP_Y)) / 2;
      for (const id of list) {
        const t = tall.get(id)!;
        at.set(id, { x: p.x + dir * (size(parent).w / 2 + GAP_X + size(id).w / 2), y: y + t / 2 });
        y += t + GAP_Y;
        side(kids.get(id)!, dir, id);
      }
    };
    // The first idea has branches on both sides; each goes to the side where it stands now, as far as that balances.
    const first = kids.get(r)!;
    const total = first.reduce((n, x) => n + tall.get(x)!, 0);
    const right: string[] = [];
    const lefts: string[] = [];
    let sum = 0;
    for (const id of [...first].sort((a, b) => card.get(b)!.x - card.get(a)!.x)) {
      const fits = narrow || first.length < 3 || sum + tall.get(id)! / 2 <= total / 2 + 1;
      (fits ? right : lefts).push(id);
      if (fits) sum += tall.get(id)!;
    }
    const order = (l: string[]) => l.sort((a, b) => first.indexOf(a) - first.indexOf(b));
    side(order(right), 1, r);
    side(order(lefts), -1, r);
    if (net) {
      const hub = card.get(r)!;
      circle(g.filter((id) => id !== r).sort((a, b) => turn(card.get(a)!, hub) - turn(card.get(b)!, hub)), r, size).forEach((q, id) => at.set(id, q));
    }
    const b = bounds([...at].map(([id, q]) => ({ ...q, ...size(id) })))!;
    const dx = start.x;
    const dy: number = top === null ? start.y : low + 90 - b.top;
    top ??= b.top + dy;
    for (const [id, q] of at) out.set(id, { x: q.x + dx, y: q.y + dy });
    low = b.bottom + dy;
  }
  // Loose cards: rows, as wide as the trees or about four cards.
  if (loose.length) {
    const all = bounds([...out].map(([id, q]) => ({ ...q, ...size(id) })));
    const x0 = all ? all.left : start.x;
    const wide = Math.max(narrow ? 420 : 960, all ? all.right - all.left : 0);
    let x = x0;
    let y = all ? low + 90 : start.y;
    let row = 0;
    for (const id of loose.sort((a, b) => card.get(a)!.y - card.get(b)!.y || card.get(a)!.x - card.get(b)!.x)) {
      const z = size(id);
      if (x > x0 && x + z.w > x0 + wide) {
        x = x0;
        y += row + 26;
        row = 0;
      }
      out.set(id, { x: x + z.w / 2, y: y + z.h / 2 });
      x += z.w + 26;
      row = Math.max(row, z.h);
    }
  }
  return out;
}

// ---------- ready-made starts ----------

export type Start = 'premise' | 'whatif';
/** Questions around one idea. The answers are typed over them or hung on them. */
export function startMap(title: string, texts: string[], colors: string[]): MindMap {
  const root: MindCard = { id: newId(), text: title, x: 0, y: 0, look: 'title' };
  const cards = texts.map((text, i): MindCard => {
    const right = i % 2 === 0;
    const row = Math.floor(i / 2);
    const rows = Math.ceil((texts.length - (right ? 0 : 1)) / 2);
    return { id: newId(), text, x: right ? 330 : -330, y: (row - (rows - 1) / 2) * 120, color: colors[i % colors.length] };
  });
  return { cards: [root, ...cards], lines: cards.map((c) => ({ id: newId(), from: root.id, to: c.id })) };
}

/** Who shares scenes with whom: the busiest character in the middle, the others around, a line per real bond. */
export function peopleMap(stats: PersonStats[], people: Record<string, Person>, scenes: (n: number) => string): MindMap {
  const list = [...stats].sort((a, b) => b.words - a.words).slice(0, 24);
  if (!list.length) return EMPTY;
  const cards: MindCard[] = [];
  const spots = circle(list.slice(1).map((p) => p.name), list[0].name, () => ({ w: 150, h: 66 }));
  list.forEach((p, i) => {
    const x = Math.round(spots.get(p.name)!.x);
    const y = Math.round(spots.get(p.name)!.y);
    const c = people[p.name]?.color;
    cards.push({ id: newId(), text: p.name, x, y, person: p.name, ...(i ? {} : { look: 'title' as const }), ...(c && /^#[0-9a-f]{6}$/i.test(c) ? { color: c } : {}) });
  });
  const id = new Map(cards.map((c) => [c.person!, c.id]));
  const pairs: { a: string; b: string; n: number }[] = [];
  for (const p of list) for (const w of p.with) if (id.has(w.name) && p.name < w.name) pairs.push({ a: p.name, b: w.name, n: w.scenes });
  const rank = new Map(list.map((p, i) => [p.name, i]));
  const kept = pairs.sort((x, y) => y.n - x.n).filter((x, i) => i < list.length * 1.6 || rank.get(x.a) === 0 || rank.get(x.b) === 0);
  return { cards, lines: kept.map(({ a, b, n }) => (rank.get(a)! < rank.get(b)! ? { id: newId(), from: id.get(a)!, to: id.get(b)!, label: scenes(n) } : { id: newId(), from: id.get(b)!, to: id.get(a)!, label: scenes(n) })) };
}

/** The title, the acts, and the beats of each act (or its scenes when there are no beats). */
export function storyMap(title: string, beats: Beat[], structure: StoryStructure | undefined, map: StoryMap): MindMap {
  const root: MindCard = { id: newId(), text: title, x: 0, y: 0, look: 'title' };
  const cards: MindCard[] = [root];
  const lines: MindLine[] = [];
  const hang = (c: MindCard, from: string) => {
    cards.push(c);
    lines.push({ id: newId(), from, to: c.id });
  };
  const parts = structure?.parts ?? [];
  const at = new Map<string, string>();
  parts.forEach((p, i) => {
    const act = p.level === 'seq' ? [...parts.slice(0, i)].reverse().find((x) => x.level === 'act') : undefined;
    const c: MindCard = { id: newId(), text: p.title, x: i < parts.length / 2 ? 1 : -1, y: i, ...(p.color ? { color: p.color } : {}) };
    at.set(p.id, c.id);
    hang(c, (act && at.get(act.id)) ?? root.id);
  });
  const list = beatsInOrder(beats, structure);
  if (list.length) list.forEach((b, i) => hang({ id: newId(), text: [b.title, b.text].filter(Boolean).join('\n'), x: 0, y: i, look: 'note', beat: b.id, ...(b.color ? { color: b.color } : {}) }, (b.part && at.get(b.part)) ?? root.id));
  else
    map.scenes.forEach((s, i) => {
      const part = map.parts[s.seq >= 0 ? s.seq : s.act]?.part.id;
      hang({ id: newId(), text: s.heading, x: 0, y: i, look: 'note', scene: s.id, ...(s.color ? { color: s.color } : {}) }, (part && at.get(part)) ?? root.id);
    });
  return { cards, lines };
}

/** Put `b` under what is already there. */
export function below(a: MindMap, b: MindMap, size: Size): MindMap {
  const boxes = (m: MindMap) => bounds(m.cards.map((c) => ({ x: c.x, y: c.y, ...size(c.id) })));
  const ba = boxes(a);
  const bb = boxes(b);
  const dy = ba && bb ? ba.bottom + 120 - bb.top : 0;
  const dx = ba && bb ? (ba.left + ba.right) / 2 - (bb.left + bb.right) / 2 : 0;
  return addCards(a, b.cards.map((c) => ({ ...c, x: Math.round(c.x + dx), y: Math.round(c.y + dy) })), b.lines);
}

/** First line, and the rest: a card as the title and the details of a beat or a scene. */
export function splitText(text: string): { title: string; rest: string } {
  const [title, ...rest] = text.trim().split('\n');
  return title.length <= 120 ? { title: title.trim(), rest: rest.join('\n').trim() } : { title: `${title.slice(0, 117).replace(/\s+\S*$/, '')}…`, rest: text.trim() };
}
