// What the script says about its characters: who speaks where, with whom, how much and how. Facts counted from the
// text; screen time is an estimate (one page, one minute) and is called that in the app.

import { namesIn } from '../editor/rename';
import { parseHeading } from '../reports';
import type { MapScene, StoryMap } from './structure';
import { paragraphText, type Paragraph, type Person, type Setup } from './types';

export interface Line {
  para: number;
  text: string;
  /** Index in map.scenes; -1 before the first scene. */
  scene: number;
}

export interface PersonStats {
  name: string;
  speeches: number;
  words: number;
  /** Scenes (indexes) where the character speaks, and where they speak or are named in the action. */
  speaks: number[];
  appears: number[];
  lines: Line[];
  /** Length of the scenes they appear in, in eighths. */
  screen: number;
  /** Longest stretch without them between two appearances, in eighths, and the scenes around it. */
  gap: { length: number; from: number; to: number } | null;
  /** Words per speech; share of speeches with a question. */
  perSpeech: number;
  questions: number;
  /** Words this character uses far more than the others. */
  ownWords: string[];
  /** Other characters by number of shared scenes. */
  with: { name: string; scenes: number }[];
}

/** The notes on one character changed; empty fields and empty characters are not kept. */
export function withPerson(people: Record<string, Person>, name: string, patch: Partial<Person>): Record<string, Person> | undefined {
  const next = { ...people[name], ...patch };
  for (const k of Object.keys(next) as (keyof Person)[]) if (next[k] === undefined || next[k] === '' || (Array.isArray(next[k]) && !next[k]!.length)) delete next[k];
  const all = { ...people, [name]: next };
  if (!Object.keys(next).length) delete all[name];
  return Object.keys(all).length ? all : undefined;
}

const wordsOf = (t: string) => t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
const SPEECH = new Set(['dialogue', 'lyrics']);

export function peopleOf(ps: Paragraph[], map: StoryMap): PersonStats[] {
  const all = new Map<string, { speaks: Set<number>; appears: Set<number>; lines: Line[]; speeches: number; words: Map<string, number>; total: number }>();
  const get = (n: string) => {
    let e = all.get(n);
    if (!e) all.set(n, (e = { speaks: new Set(), appears: new Set(), lines: [], speeches: 0, words: new Map(), total: 0 }));
    return e;
  };
  const sceneAt = new Map(map.scenes.map((s, k) => [s.para, k]));
  let scene = -1;
  let speakers: string[] = [];
  ps.forEach((p, i) => {
    const text = paragraphText(p);
    if (p.type === 'scene') {
      scene = sceneAt.get(i) ?? scene;
      speakers = [];
    } else if (p.type === 'character') {
      speakers = namesIn(text);
      for (const n of speakers) {
        const e = get(n);
        e.speeches++;
        if (scene >= 0) {
          e.speaks.add(scene);
          e.appears.add(scene);
        }
      }
    } else if (SPEECH.has(p.type)) {
      for (const n of speakers) {
        const e = get(n);
        e.lines.push({ para: i, text, scene });
        for (const w of wordsOf(text)) {
          const k = w.toLowerCase();
          e.words.set(k, (e.words.get(k) ?? 0) + 1);
          e.total++;
        }
      }
    } else if (p.type !== 'parenthetical') speakers = [];
  });

  // Named in the action. Longest names first, so PAK BUDI is not also counted as BUDI.
  const names = [...all.keys()].sort((a, b) => b.length - a.length);
  if (names.length) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
    scene = -1;
    ps.forEach((p, i) => {
      if (p.type === 'scene') scene = sceneAt.get(i) ?? scene;
      else if (scene >= 0 && (p.type === 'action' || p.type === 'general' || p.type === 'shot'))
        for (const m of paragraphText(p).matchAll(re)) if (/^[\p{Lu}\p{N}]/u.test(m[0])) all.get(m[0].replace(/\s+/g, ' ').toUpperCase())?.appears.add(scene);
    });
  }

  const everyone = new Map<string, number>();
  let everyTotal = 0;
  for (const e of all.values()) {
    for (const [w, n] of e.words) everyone.set(w, (everyone.get(w) ?? 0) + n);
    everyTotal += e.total;
  }
  const nameWords = new Set(names.flatMap((n) => n.toLowerCase().split(' ')));

  return [...all]
    .map(([name, e]): PersonStats => {
      const appears = [...e.appears].sort((a, b) => a - b);
      let gap: PersonStats['gap'] = null;
      appears.forEach((k, j) => {
        const next = appears[j + 1];
        if (next === undefined) return;
        const length = map.scenes[next].start - (map.scenes[k].start + map.scenes[k].length);
        if (length > (gap?.length ?? 0)) gap = { length, from: k, to: next };
      });
      const own = [...e.words]
        .filter(([w, n]) => n >= 3 && w.length >= 3 && !nameWords.has(w))
        .map(([w, n]) => {
          const others = ((everyone.get(w) ?? 0) - n + 0.5) / (everyTotal - e.total + 1);
          return { w, ratio: n / e.total / others, n };
        })
        .filter((x) => x.ratio >= 3)
        .sort((a, b) => b.ratio * Math.log(b.n + 1) - a.ratio * Math.log(a.n + 1));
      const shared = new Map<string, number>();
      for (const [other, o] of all) if (other !== name) for (const k of e.appears) if (o.appears.has(k)) shared.set(other, (shared.get(other) ?? 0) + 1);
      return {
        name,
        speeches: e.speeches,
        words: e.total,
        speaks: [...e.speaks].sort((a, b) => a - b),
        appears,
        lines: e.lines,
        screen: appears.reduce((n, k) => n + map.scenes[k].length, 0),
        gap,
        perSpeech: e.speeches ? e.total / e.speeches : 0,
        questions: e.lines.length ? e.lines.filter((l) => l.text.includes('?')).length / e.lines.length : 0,
        ownWords: all.size > 1 ? own.slice(0, 6).map((x) => x.w) : [],
        with: [...shared].map(([n, scenes]) => ({ name: n, scenes })).sort((a, b) => b.scenes - a.scenes || a.name.localeCompare(b.name)),
      };
    })
    .sort((a, b) => b.words - a.words || b.speeches - a.speeches || a.name.localeCompare(b.name));
}

export interface Representation {
  /** Characters and words by gender, for those whose gender the writer filled in. */
  by: { gender: 'f' | 'm' | 'x'; people: number; words: number }[];
  unknown: number;
  /** Scenes where two named women speak right after each other. Undefined until two women are marked. */
  womenTalk?: number[];
}

export function representation(ps: Paragraph[], map: StoryMap, stats: PersonStats[], people: Record<string, Person>): Representation {
  const g = (n: string) => people[n]?.gender;
  const by = (['f', 'm', 'x'] as const)
    .map((gender) => {
      const list = stats.filter((s) => g(s.name) === gender);
      return { gender, people: list.length, words: list.reduce((n, s) => n + s.words, 0) };
    })
    .filter((x) => x.people);
  const out: Representation = { by, unknown: stats.filter((s) => !g(s.name)).length };
  if (stats.filter((s) => g(s.name) === 'f').length >= 2) {
    const found = new Set<number>();
    const sceneAt = new Map(map.scenes.map((s, k) => [s.para, k]));
    let scene = -1;
    let last: string[] = [];
    ps.forEach((p, i) => {
      if (p.type === 'scene') {
        scene = sceneAt.get(i) ?? scene;
        last = [];
      }
      if (p.type !== 'character') return;
      const now = namesIn(paragraphText(p));
      if (scene >= 0 && now.some((a) => g(a) === 'f' && last.some((b) => b !== a && g(b) === 'f'))) found.add(scene);
      last = now;
    });
    out.womenTalk = [...found].sort((a, b) => a - b);
  }
  return out;
}

export interface Tempo {
  /** Average scene length, in eighths. */
  average: number;
  /** Share of dialogue words per stretch of pages. */
  talk: { from: number; to: number; share: number; words: number }[];
  interior: number;
  exterior: number;
  night: number;
  day: number;
  longest: MapScene | undefined;
}

const NIGHT = /MALAM|NIGHT|DINI HARI|SUBUH|MIDNIGHT|DAWN/;
const DAY = /PAGI|SIANG|SORE|DAY|MORNING|AFTERNOON|PETANG|SENJA|DUSK|MAGIC HOUR/;

export function tempoOf(ps: Paragraph[], map: StoryMap): Tempo {
  const sc = map.scenes;
  const pagesTotal = Math.max(1, Math.ceil(map.total / 8));
  const step = pagesTotal <= 30 ? 2 : pagesTotal <= 70 ? 5 : 10;
  const bins = Array.from({ length: Math.ceil(pagesTotal / step) }, (_, i) => ({ from: i * step + 1, to: Math.min(pagesTotal, (i + 1) * step), talk: 0, all: 0 }));
  // Words of a scene are spread over the pages it covers.
  sc.forEach((s, k) => {
    let talk = 0;
    let all = 0;
    for (let i = s.para + 1; i < (sc[k + 1]?.para ?? ps.length); i++) {
      const n = wordsOf(paragraphText(ps[i])).length;
      if (SPEECH.has(ps[i].type)) talk += n;
      if (SPEECH.has(ps[i].type) || ps[i].type === 'action' || ps[i].type === 'general') all += n;
    }
    const a = s.start / 8;
    const b = Math.max(a + 0.05, (s.start + s.length) / 8);
    bins.forEach((bin) => {
      const part = Math.max(0, Math.min(b, bin.to) - Math.max(a, bin.from - 1)) / (b - a);
      bin.talk += talk * part;
      bin.all += all * part;
    });
  });
  const heads = sc.map((s) => parseHeading(s.heading));
  return {
    average: sc.length ? sc.reduce((n, s) => n + s.length, 0) / sc.length : 0,
    talk: bins.map((b) => ({ from: b.from, to: b.to, share: b.all ? b.talk / b.all : 0, words: Math.round(b.all) })),
    interior: heads.filter((h) => h.setting.startsWith('INT')).length,
    exterior: heads.filter((h) => /^E/.test(h.setting)).length,
    night: heads.filter((h) => NIGHT.test(h.time)).length,
    day: heads.filter((h) => DAY.test(h.time) && !NIGHT.test(h.time)).length,
    longest: [...sc].sort((a, b) => b.length - a.length)[0],
  };
}

/** What is still wrong with a setup/payoff pair; undefined = complete and in order. */
export function setupProblem(s: Setup, map: StoryMap): string | undefined {
  const a = map.scenes.findIndex((x) => x.id === s.setup);
  const b = map.scenes.findIndex((x) => x.id === s.payoff);
  if (a < 0 && b < 0) return 'Belum dihubungkan ke scene';
  if (b < 0) return 'Payoff belum ada';
  if (a < 0) return 'Setup belum ada';
  if (b < a) return 'Payoff muncul sebelum setup';
  if (a === b) return 'Setup dan payoff di scene yang sama';
  return undefined;
}
