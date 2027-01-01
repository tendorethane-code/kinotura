// Story Map: the writer's plan (acts and sequences with target lengths) against the script as written.
// Lengths come from the same pagination as the PDF, in eighths of a page, so the parts always add up to the whole.

import { pageName, type Layout } from '../layout/paginate';
import { paperOf, sceneLabel } from './elements';
import { newId, paragraphText, type Paragraph, type PrintSettings, type StoryPart, type StoryStructure } from './types';

export const PART_COLORS = ['#2f8fb5', '#e3a33b', '#8a5cc7', '#3a9d5d', '#c25a9a', '#3f6fd1', '#d4b106', '#d9534f'];

export interface MapScene {
  /** Index of the scene heading paragraph. */
  para: number;
  id: string;
  number: string;
  heading: string;
  /** Number of the page it starts on, as printed. */
  page: string;
  omitted?: boolean;
  /** Position and length in eighths of a page. */
  start: number;
  length: number;
  color?: string;
  /** Index in `parts` of the act and the sequence it is in; -1 = before the first one. */
  act: number;
  seq: number;
}

export interface MapPart {
  part: StoryPart;
  /** First scene (index in `scenes`); -1 while it has no starting scene. */
  scene: number;
  /** One past its last scene. */
  sceneEnd: number;
  start: number;
  length: number;
  /** Planned length and start in pages; undefined without a target. */
  target?: number;
  targetStart?: number;
  /** A later part of the same kind has begun, so this one can be judged as finished. */
  closed: boolean;
  /** The next part of its kind is planned but has no starting scene: this one still holds scenes that belong there. */
  holdsNext: boolean;
}

export interface StoryMap {
  /** Whole script, in eighths. */
  total: number;
  /** Sum of the acts' targets in pages (0 = no targets). */
  target: number;
  scenes: MapScene[];
  parts: MapPart[];
  /** Before the first act (cold open, FADE IN): scenes and length. */
  before: { scenes: number; length: number };
}

/** Sequences of the act at `k` (indexes in parts). */
function childrenOf(parts: StoryPart[], k: number): number[] {
  const out: number[] = [];
  for (let i = k + 1; i < parts.length && parts[i].level === 'seq'; i++) out.push(i);
  return out;
}

/** Target of a part: an act with sequences is the sum of those that have one. */
export function targetOf(parts: StoryPart[], k: number): number | undefined {
  const p = parts[k];
  if (p.level === 'seq') return p.target;
  const kids = childrenOf(parts, k).map((i) => parts[i].target).filter((t): t is number => t !== undefined);
  return kids.length ? kids.reduce((a, b) => a + b, 0) : p.target;
}

export function buildStoryMap(structure: StoryStructure | undefined, ps: Paragraph[], layout: Layout, print: PrintSettings = {}): StoryMap {
  const plan = structure?.parts ?? [];
  const cap = paperOf(print).lines;
  // Where each paragraph begins, in eighths of a page from the top of page 1.
  const at = new Map<number, { e: number; page: string }>();
  let total = 0;
  // Locked pages can be nearly empty (10A with two lines): then a page counts for what is on it.
  const locked = ps.some((p) => p.pages?.length);
  let before = 0;
  layout.pages.forEach((page, pi) => {
    const name = pageName(layout, pi);
    page.lines.forEach((l, li) => {
      if (!l) return;
      for (const para of l.right ? [l.para, l.right.para] : [l.para]) if (!at.has(para)) at.set(para, { e: Math.round((before + li / cap) * 8), page: name });
      total = Math.max(total, Math.ceil((before + (li + 1) / cap) * 8));
    });
    before += locked ? page.lines.length / cap : 1;
  });

  const scenes: MapScene[] = [];
  const marks = new Map<string, number>();
  let waiting: string[] = [];
  ps.forEach((p, i) => {
    // A heading that was turned into another element keeps its mark: the part then starts at the next scene.
    if (p.story) waiting.push(...[p.story.act, p.story.seq].filter((x): x is string => !!x));
    if (p.type !== 'scene') return;
    for (const id of waiting) if (!marks.has(id)) marks.set(id, scenes.length);
    waiting = [];
    const prev = scenes[scenes.length - 1];
    const here = at.get(i) ?? { e: prev?.start ?? 0, page: prev?.page ?? '1' };
    scenes.push({
      para: i,
      id: p.id,
      number: sceneLabel(p, scenes.length + 1, print),
      heading: paragraphText(p).toUpperCase().trim(),
      page: here.page,
      start: here.e,
      length: 0,
      color: p.card?.color,
      ...(p.omitted ? { omitted: true } : {}),
      act: -1,
      seq: -1,
    });
  });
  scenes.forEach((s, k) => (s.length = (scenes[k + 1]?.start ?? total) - s.start));

  // Parts must run in story order. A mark out of order (an unusual edit, a file from elsewhere) counts as not placed.
  const placed: number[] = [];
  let last = -1;
  let lastLevel: 'act' | 'seq' = 'act';
  plan.forEach((part, k) => {
    const s = marks.get(part.id) ?? -1;
    const ok = s > last || (s === last && s >= 0 && lastLevel === 'act' && part.level === 'seq');
    placed[k] = ok ? s : -1;
    if (ok) {
      last = s;
      lastLevel = part.level;
    }
  });

  let plannedAt = 0;
  let planKnown = true;
  const parts: MapPart[] = plan.map((part, k) => {
    const scene = placed[k];
    let next = -1;
    for (let j = k + 1; j < plan.length; j++) {
      if (placed[j] < 0 || (part.level === 'act' && plan[j].level === 'seq')) continue;
      next = placed[j];
      break;
    }
    const sceneEnd = scene < 0 ? -1 : next < 0 ? scenes.length : next;
    const start = scene < 0 ? 0 : scenes[scene].start;
    const end = scene < 0 ? 0 : sceneEnd < scenes.length ? scenes[sceneEnd].start : total;
    const target = targetOf(plan, k);
    let follower = k + 1;
    while (follower < plan.length && part.level === 'act' && plan[follower].level === 'seq') follower++;
    const holdsNext = scene >= 0 && follower < plan.length && plan[follower].level === part.level && placed[follower] < 0;
    return { part, scene, sceneEnd, start, length: end - start, target, closed: scene >= 0 && next >= 0, holdsNext };
  });
  plan.forEach((part, k) => {
    if (part.level !== 'act') return;
    if (planKnown) parts[k].targetStart = plannedAt;
    let inner = plannedAt;
    let innerKnown = planKnown;
    for (const c of childrenOf(plan, k)) {
      if (innerKnown) parts[c].targetStart = inner;
      if (plan[c].target === undefined) innerKnown = false;
      else inner += plan[c].target!;
    }
    const t = parts[k].target;
    if (t === undefined) planKnown = false;
    else plannedAt += t;
  });
  parts.forEach((p, k) => {
    if (p.scene < 0) return;
    for (let s = p.scene; s < p.sceneEnd; s++) scenes[s][p.part.level] = k;
  });
  const firstAct = parts.find((p) => p.part.level === 'act' && p.scene >= 0);
  return {
    total,
    target: parts.reduce((n, p) => n + (p.part.level === 'act' ? (p.target ?? 0) : 0), 0),
    scenes,
    parts,
    before: firstAct ? { scenes: firstAct.scene, length: firstAct.start } : { scenes: scenes.length, length: total },
  };
}

/** Scenes (first and last index, inclusive) where part `k` may start without changing the order of the parts. */
export function startRange(map: StoryMap, k: number): [number, number] {
  const me = map.parts[k].part.level;
  let from = 0;
  let to = map.scenes.length - 1;
  for (let i = k - 1; i >= 0; i--) {
    const p = map.parts[i];
    if (p.scene < 0) continue;
    from = p.scene + (p.part.level === 'act' && me === 'seq' ? 0 : 1);
    break;
  }
  for (let i = k + 1; i < map.parts.length; i++) {
    const p = map.parts[i];
    if (p.scene < 0) continue;
    to = p.scene - (me === 'act' && p.part.level === 'seq' ? 0 : 1);
    break;
  }
  return [from, to];
}

/** The scene in the allowed range that begins closest to the planned start; -1 without a plan or a scene. */
export function suggestedStart(map: StoryMap, k: number): number {
  const t = map.parts[k].targetStart;
  if (t === undefined) return -1;
  const [from, to] = startRange(map, k);
  // The script has not reached that page yet: any suggestion would be wrong.
  if (t * 8 > map.total) return -1;
  let best = -1;
  for (let s = from; s <= to; s++) if (best < 0 || Math.abs(map.scenes[s].start - t * 8) < Math.abs(map.scenes[best].start - t * 8)) best = s;
  return best;
}

/** Whole pages in proportion to `weights`, adding up to exactly `total` (largest remainder), each at least 1. */
export function share(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const t = Math.max(total, weights.length);
  const raw = weights.map((w) => 1 + ((t - weights.length) * w) / sum);
  const out = raw.map(Math.floor);
  const order = raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let left = t - out.reduce((a, b) => a + b, 0), j = 0; left > 0; left--, j++) out[order[j % order.length][1]] += 1;
  return out;
}

export interface StoryTemplate {
  id: string;
  name: string;
  hint: string;
  /** Per act: its share of the whole and the number of sequences. */
  acts: { weight: number; seqs?: number }[];
}

export const TEMPLATES: StoryTemplate[] = [
  { id: 'three', name: '3 Act', hint: 'Awal ¼, tengah ½, akhir ¼', acts: [{ weight: 1 }, { weight: 2 }, { weight: 1 }] },
  { id: 'eight', name: '3 Act · 8 Sequence', hint: '2, 4, lalu 2 sequence', acts: [{ weight: 1, seqs: 2 }, { weight: 2, seqs: 4 }, { weight: 1, seqs: 2 }] },
  { id: 'five', name: '5 Act', hint: 'Lima bagian sama panjang', acts: [1, 1, 1, 1, 1].map((weight) => ({ weight })) },
  { id: 'one', name: 'Susun sendiri', hint: 'Mulai dari satu Act', acts: [{ weight: 1 }] },
];

export function fromTemplate(t: StoryTemplate, pages: number): StoryStructure {
  const parts: StoryPart[] = [];
  let seqNo = 0;
  // The smallest unit gets the whole pages, so sequences and acts both add up.
  const units = t.acts.flatMap((a) => Array.from({ length: a.seqs ?? 1 }, () => a.weight / (a.seqs ?? 1)));
  const sizes = share(pages, units);
  let u = 0;
  t.acts.forEach((a, i) => {
    const act: StoryPart = { id: newId(), level: 'act', title: `Act ${i + 1}`, color: PART_COLORS[i % PART_COLORS.length] };
    parts.push(act);
    if (!a.seqs) act.target = sizes[u++];
    for (let s = 0; s < (a.seqs ?? 0); s++) parts.push({ id: newId(), level: 'seq', title: `Sequence ${++seqNo}`, target: sizes[u++] });
  });
  return { parts };
}

/** Plan from the New Act elements already in the script (series, sitcom, stage): each starts at the scene after it. */
export function fromNewActs(ps: Paragraph[]): { structure: StoryStructure; starts: { part: string; scene: string }[] } {
  const parts: StoryPart[] = [];
  const starts: { part: string; scene: string }[] = [];
  let open: StoryPart | undefined;
  for (const p of ps) {
    if (p.type === 'act') {
      // Two act headings without a scene between them: only the last one can start at the next scene.
      open = { id: newId(), level: 'act', title: paragraphText(p).trim().slice(0, 60) || `Act ${parts.length + 1}`, color: PART_COLORS[parts.length % PART_COLORS.length] };
      parts.push(open);
    } else if (p.type === 'scene' && open) {
      starts.push({ part: open.id, scene: p.id });
      open = undefined;
    }
  }
  return { structure: { parts }, starts };
}

// ---------- changes to the plan (each returns a new structure) ----------

const at = (s: StoryStructure, id: string) => s.parts.findIndex((p) => p.id === id);

export function patchPart(s: StoryStructure, id: string, patch: Partial<StoryPart>): StoryStructure {
  return { parts: s.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

/** Set a part's target. For an act with sequences the pages are divided over them, keeping their proportions. */
export function setTarget(s: StoryStructure, id: string, pages: number | undefined): StoryStructure {
  const k = at(s, id);
  if (k < 0) return s;
  const kids = s.parts[k].level === 'act' ? childrenOf(s.parts, k) : [];
  if (!kids.length) return patchPart(s, id, { target: pages });
  const sizes = pages === undefined ? undefined : share(pages, kids.map((i) => s.parts[i].target ?? 1));
  return { parts: s.parts.map((p, i) => (kids.includes(i) ? { ...p, target: sizes?.[kids.indexOf(i)] } : p)) };
}

/** Rescale the whole plan to a new total. Does nothing useful without targets, so those parts get an equal share. */
export function setTotal(s: StoryStructure, pages: number): StoryStructure {
  const leaf = s.parts.map((p, i) => p.level === 'seq' || !childrenOf(s.parts, i).length);
  const idx = s.parts.map((_, i) => i).filter((i) => leaf[i]);
  const known = idx.map((i) => s.parts[i].target).filter((t): t is number => !!t);
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  const sizes = share(pages, idx.map((i) => s.parts[i].target || avg));
  return { parts: s.parts.map((p, i) => (leaf[i] ? { ...p, target: sizes[idx.indexOf(i)] } : p)) };
}

export function addAct(s: StoryStructure): StoryStructure {
  const n = s.parts.filter((p) => p.level === 'act').length;
  return { parts: [...s.parts, { id: newId(), level: 'act', title: `Act ${n + 1}`, color: PART_COLORS[n % PART_COLORS.length] }] };
}

/** A new sequence at the end of an act. The first one takes over the act's own target, so the plan keeps its length. */
export function addSequence(s: StoryStructure, actId: string): StoryStructure {
  const k = at(s, actId);
  if (k < 0) return s;
  const kids = childrenOf(s.parts, k);
  const n = s.parts.filter((p) => p.level === 'seq').length;
  const seq: StoryPart = { id: newId(), level: 'seq', title: `Sequence ${n + 1}` };
  if (!kids.length && s.parts[k].target) seq.target = s.parts[k].target;
  const parts = [...s.parts];
  parts.splice(k + kids.length + 1, 0, seq);
  return { parts };
}

/** Ids that go when this part is removed: an act takes its sequences along. */
export function removedWith(s: StoryStructure, id: string): string[] {
  const k = at(s, id);
  if (k < 0) return [];
  return [id, ...(s.parts[k].level === 'act' ? childrenOf(s.parts, k).map((i) => s.parts[i].id) : [])];
}

export function removePart(s: StoryStructure, id: string): StoryStructure {
  const k = at(s, id);
  if (k < 0) return s;
  const gone = new Set(removedWith(s, id));
  let parts = s.parts.filter((p) => !gone.has(p.id));
  if (s.parts[k].level === 'seq') {
    // The last sequence of an act: the act gets its length back as its own target.
    let a = k - 1;
    while (a >= 0 && s.parts[a].level === 'seq') a--;
    if (a >= 0 && childrenOf(s.parts, a).length === 1) parts = parts.map((p) => (p.id === s.parts[a].id ? { ...p, target: s.parts[k].target } : p));
  }
  return { parts };
}
