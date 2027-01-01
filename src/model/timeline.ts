// Chronology: on which day of the story every scene happens. Days are worked out from the headings (MALAM, then PAGI =
// the next day; 3 HARI KEMUDIAN; FLASHBACK); the writer only corrects what was guessed wrong, and a correction carries
// on to the scenes after it. Used by the Kronologi screen and by the shooting schedule.

import { paragraphText, type Paragraph, type SceneTime, type Timeline } from './types';

/** The period the story is told in, and the one automatic flashbacks go to. */
export const NOW = 'now';
export const PAST = 'past';

/** Order within a day. Small hours come after the night before, not before the morning. */
const RANKS: [RegExp, number][] = [
  [/DINI HARI|TENGAH MALAM|MIDNIGHT/, 6],
  [/SUBUH|FAJAR|DAWN|SUNRISE|MATAHARI TERBIT/, 0],
  [/PAGI|MORNING/, 1],
  [/SIANG|NOON/, 2],
  [/SORE|AFTERNOON|PETANG/, 3],
  [/SENJA|MAGHRIB|MAGRIB|DUSK|SUNSET|MATAHARI TERBENAM/, 4],
  [/MALAM|NIGHT|EVENING/, 5],
  [/\bDAY\b/, 2],
];
const SAME = /CONTINUOUS|LANJUTAN|SAAT YANG SAMA|SAME TIME|\bSAME\b|MOMENTS? LATER|BEBERAPA SAAT|KEMUDIAN|\bLATER\b/;
const WORDS: Record<string, number> = { SATU: 1, SE: 1, DUA: 2, TIGA: 3, EMPAT: 4, LIMA: 5, ENAM: 6, TUJUH: 7, DELAPAN: 8, SEMBILAN: 9, SEPULUH: 10, ONE: 1, A: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, TEN: 10 };

/** Days a heading says have passed; 0 = it says nothing. */
function jump(h: string): number {
  if (/KEESOKAN|ESOK HARI|BESOKNYA|NEXT (DAY|MORNING|NIGHT)|HARI BERIKUTNYA/.test(h)) return 1;
  const m = /(?:(\d+|[A-Z]+)\s+|\b(SE))(HARI|MINGGU|BULAN|TAHUN|DAYS?|WEEKS?|MONTHS?|YEARS?)\s+(?:KEMUDIAN|LATER|BERLALU)/.exec(h);
  if (!m) return 0;
  const n = m[2] ? 1 : /^\d+$/.test(m[1]) ? Number(m[1]) : (WORDS[m[1]] ?? 1);
  const unit = { H: 1, D: 1, M: m[3].startsWith('MINGGU') ? 7 : 30, W: 7, B: 30, T: 365, Y: 365 }[m[3][0]] ?? 1;
  return Math.min(36500, n * unit);
}

export interface TimedScene {
  id: string;
  /** Period (Timeline.eras id). '' = outside time: dream, imagination. */
  era: string;
  day: number;
  /** The writer set the day here; otherwise it was worked out. */
  set: boolean;
  /** Time of day 0–6; -1 = the heading does not say. */
  rank: number;
  /** What the heading says about it. */
  time: string;
  /** Position in the story's own order, 0-based; -1 outside time. */
  order: number;
  issue?: string;
}

const clean = (h: string) => h.toUpperCase().replace(/\s+/g, ' ');

export const erasOf = (t: Timeline | undefined, scenes: TimedScene[] = []): { id: string; name: string }[] => {
  const eras = t?.eras?.length ? [...t.eras] : [{ id: NOW, name: 'Sekarang' }];
  if (!eras.some((e) => e.id === NOW)) eras.push({ id: NOW, name: 'Sekarang' });
  if (!eras.some((e) => e.id === PAST) && scenes.some((s) => s.era === PAST)) eras.unshift({ id: PAST, name: 'Masa lalu' });
  return eras;
};

export function timeScenes(ps: Paragraph[], t: Timeline | undefined): TimedScene[] {
  const known = new Set([...(t?.eras ?? []).map((e) => e.id), NOW, PAST, '']);
  // Every period keeps its own clock: a flashback does not move the present.
  const clock = new Map<string, { day: number; rank: number }>();
  const out: TimedScene[] = [];
  for (const p of ps) {
    if (p.type !== 'scene') continue;
    const h = clean(paragraphText(p));
    const own: SceneTime = t?.scenes?.[p.id] ?? {};
    const guess = /FLASH ?BACK|KILAS BALIK/.test(h) && !/(END|AKHIR|SELESAI|BACK TO|KEMBALI)[^-]*(FLASH ?BACK|KILAS BALIK|PRESENT)/.test(h) ? PAST : /\bMIMPI\b|\bDREAM\b|BAYANGAN|IMAGIN|KHAYALAN/.test(h) ? '' : NOW;
    const era = own.era !== undefined && known.has(own.era) ? own.era : guess;
    const tail = h.slice(Math.max(0, h.search(/\s[-–—]{1,2}\s/)));
    const same = SAME.test(tail) && !jump(h);
    const rank = RANKS.find(([re]) => re.test(tail))?.[1] ?? -1;
    const c = clock.get(era) ?? { day: 1, rank: -1 };
    const first = !clock.has(era);
    let issue: string | undefined;
    let day = c.day;
    if (own.day !== undefined) {
      day = own.day;
      if (!first && day < c.day) issue = `Hari ${day}, padahal scene sebelumnya sudah hari ${c.day}. Kalau ini kilas balik, pindahkan ke masa lain.`;
      else if (!first && day === c.day && rank >= 0 && c.rank >= 0 && rank < c.rank && !same) issue = 'Waktunya mundur di hari yang sama.';
    } else if (!first) {
      const by = jump(h);
      if (by) day += by;
      else if (!same && rank >= 0 && c.rank >= 0 && rank < c.rank) day += 1;
    }
    if (!issue && !first && own.day !== undefined && day > c.day && /CONTINUOUS|LANJUTAN|SAAT YANG SAMA/.test(tail)) issue = `Ditulis langsung menyambung, tetapi harinya berbeda (hari ${c.day} ke ${day}).`;
    const last = out[out.length - 1];
    if (!issue && last && last.era !== era && /CONTINUOUS|LANJUTAN|SAAT YANG SAMA/.test(tail)) issue = 'Ditulis langsung menyambung, tetapi scene sebelumnya ada di masa lain.';
    const now = rank >= 0 ? rank : day === c.day ? c.rank : -1;
    if (era) clock.set(era, { day, rank: now });
    out.push({ id: p.id, era, day: era ? day : 0, set: own.day !== undefined, rank: now, time: /\s[-–—]{1,2}\s/.test(h) ? h.split(/\s[-–—]{1,2}\s/).pop()! : '', order: -1, ...(issue ? { issue } : {}) });
  }
  const eraAt = new Map(erasOf(t, out).map((e, i) => [e.id, i]));
  inStoryOrder(out, eraAt).forEach((s, i) => (s.order = i));
  return out;
}

/** Periods in their order, then day, then as written (two scenes of one day keep the order the audience sees). */
function inStoryOrder(list: TimedScene[], eraAt: Map<string, number>): TimedScene[] {
  const at = new Map(list.map((s, i) => [s, i]));
  return list.filter((s) => s.era).sort((a, b) => (eraAt.get(a.era) ?? 0) - (eraAt.get(b.era) ?? 0) || a.day - b.day || at.get(a)! - at.get(b)!);
}

export interface DayGroup {
  era: string;
  day: number;
  /** Indexes in the scene list. */
  scenes: number[];
}

/** Scenes under their day: as the audience sees them, or as the story happened. */
export function groupDays(list: TimedScene[], story: boolean): DayGroup[] {
  const idx = list.map((_, i) => i);
  const order = story ? [...idx.filter((i) => list[i].order >= 0).sort((a, b) => list[a].order - list[b].order), ...idx.filter((i) => list[i].order < 0)] : idx;
  const out: DayGroup[] = [];
  for (const i of order) {
    const s = list[i];
    const g = out[out.length - 1];
    if (g && g.era === s.era && g.day === s.day) g.scenes.push(i);
    else out.push({ era: s.era, day: s.day, scenes: [i] });
  }
  return out;
}

// ---------- changes ----------

const tidy = (t: Timeline): Timeline | undefined => {
  const scenes = Object.fromEntries(Object.entries(t.scenes ?? {}).filter(([, x]) => x.day !== undefined || x.era !== undefined));
  const out: Timeline = { ...(t.eras?.length ? { eras: t.eras } : {}), ...(Object.keys(scenes).length ? { scenes } : {}) };
  return Object.keys(out).length ? out : undefined;
};

export function setSceneTime(t: Timeline | undefined, id: string, patch: Partial<SceneTime>): Timeline | undefined {
  const next = { ...t?.scenes?.[id], ...patch };
  for (const k of ['day', 'era'] as const) if (next[k] === undefined) delete next[k];
  return tidy({ ...t, scenes: { ...t?.scenes, [id]: next } });
}

/** A new period before or after the present. The list is written down in full from then on. */
export function addEra(t: Timeline | undefined, scenes: TimedScene[], era: { id: string; name: string }, before: boolean): Timeline {
  const eras = erasOf(t, scenes);
  const at = eras.findIndex((e) => e.id === NOW);
  return { ...t, eras: before ? [...eras.slice(0, at), era, ...eras.slice(at)] : [...eras, era] };
}

export function dropEra(t: Timeline | undefined, id: string): Timeline | undefined {
  return tidy({ eras: (t?.eras ?? []).filter((e) => e.id !== id), scenes: Object.fromEntries(Object.entries(t?.scenes ?? {}).map(([k, x]) => [k, x.era === id ? { ...(x.day === undefined ? {} : { day: x.day }) } : x])) });
}

export const renameEra = (t: Timeline | undefined, scenes: TimedScene[], id: string, name: string): Timeline => ({ ...t, eras: erasOf(t, scenes).map((e) => (e.id === id ? { ...e, name } : e)) });

/** Move a period one place earlier or later. */
export function moveEra(t: Timeline | undefined, scenes: TimedScene[], id: string, by: 1 | -1): Timeline {
  const eras = erasOf(t, scenes);
  const at = eras.findIndex((e) => e.id === id);
  const to = at + by;
  if (at >= 0 && to >= 0 && to < eras.length) [eras[at], eras[to]] = [eras[to], eras[at]];
  return { ...t, eras };
}
