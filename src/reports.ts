import { pageName, type Layout } from './layout/paginate';
import { characterName, paperOf, sceneLabel } from './model/elements';
import { paragraphText, type Paragraph, type PrintSettings } from './model/types';

// Script reports (Final Draft "Reports", WriterDuet Pro statistics): scenes with their page and
// length in eighths, characters with speeches and words, locations, and an estimated running time.

export interface SceneRow {
  /** Index of the scene heading paragraph. */
  para: number;
  number: string;
  heading: string;
  page: string;
  /** Length in eighths of a page (production convention), at least 1. */
  eighths: number;
  characters: string[];
}

export interface CharacterRow {
  name: string;
  speeches: number;
  words: number;
  scenes: number;
  firstPage: string;
}

export interface LocationRow {
  location: string;
  setting: string;
  times: string[];
  scenes: number;
}

export interface Report {
  pages: number;
  /** One page is roughly one minute of screen time. */
  minutes: number;
  scenes: SceneRow[];
  characters: CharacterRow[];
  locations: LocationRow[];
  words: number;
}

const PREFIX = /^(INT\.?\s?\/\s?EXT\.?|EXT\.?\s?\/\s?INT\.?|I\/E\.?|INT\.|EXT\.|EKST\.|EST\.)\s*/i;
const SEPARATORS = [' — ', ' – ', ' - '];

export function parseHeading(heading: string): { setting: string; location: string; time: string } {
  const h = heading.toUpperCase().trim();
  const m = PREFIX.exec(h);
  const setting = m ? m[1].replace(/\s+/g, '') : '';
  let rest = m ? h.slice(m[0].length) : h;
  let time = '';
  const sep = SEPARATORS.find((s) => rest.includes(s));
  if (sep) {
    const at = rest.lastIndexOf(sep);
    time = rest.slice(at + sep.length).trim();
    rest = rest.slice(0, at);
  }
  return { setting, location: rest.trim(), time };
}

const countWords = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

export function buildReport(paragraphs: Paragraph[], layout: Layout, print: PrintSettings = {}): Report {
  const cap = paperOf(print).lines;
  // First page and number of lines of every paragraph (blank lines count for the element they precede).
  const firstPage = new Map<number, string>();
  const linesOf = new Map<number, number>();
  layout.pages.forEach((page, pi) => {
    let pendingBlank = 0;
    const name = pageName(layout, pi);
    for (const l of page.lines) {
      if (!l) {
        pendingBlank += 1;
        continue;
      }
      if (!firstPage.has(l.para)) firstPage.set(l.para, name);
      if (l.right && !firstPage.has(l.right.para)) firstPage.set(l.right.para, name);
      // (CONTINUED) belongs to the page, not to the scene's length.
      if (l.kind === 'continued') {
        pendingBlank = 0;
        continue;
      }
      linesOf.set(l.para, (linesOf.get(l.para) ?? 0) + 1 + pendingBlank);
      pendingBlank = 0;
    }
  });

  const scenes: SceneRow[] = [];
  const chars = new Map<string, CharacterRow & { sceneSet: Set<number> }>();
  const locs = new Map<string, LocationRow & { timeSet: Set<string> }>();
  const sceneLines: number[] = [];
  let current: SceneRow | undefined;
  let speaker = '';
  let words = 0;

  paragraphs.forEach((p, i) => {
    const text = paragraphText(p);
    words += countWords(text);
    if (p.type === 'scene') {
      current = { para: i, number: sceneLabel(p, scenes.length + 1, print), heading: text.toUpperCase(), page: firstPage.get(i) ?? '1', eighths: 0, characters: [] };
      scenes.push(current);
      sceneLines.push(0);
      const { setting, location, time } = parseHeading(text);
      const key = location || text.toUpperCase();
      const row = locs.get(key) ?? { location: key, setting, times: [], scenes: 0, timeSet: new Set<string>() };
      row.scenes += 1;
      if (time) row.timeSet.add(time);
      if (setting && !row.setting.includes(setting)) row.setting = row.setting ? `${row.setting}, ${setting}` : setting;
      locs.set(key, row);
    }
    if (current) sceneLines[sceneLines.length - 1] += linesOf.get(i) ?? 0;
    if (p.type === 'character') {
      speaker = characterName(text);
      if (!speaker) return;
      const row = chars.get(speaker) ?? { name: speaker, speeches: 0, words: 0, scenes: 0, firstPage: firstPage.get(i) ?? '1', sceneSet: new Set<number>() };
      row.speeches += 1;
      row.sceneSet.add(scenes.length);
      chars.set(speaker, row);
      if (current && !current.characters.includes(speaker)) current.characters.push(speaker);
    } else if (p.type === 'dialogue' && speaker) {
      chars.get(speaker)!.words += countWords(text);
    } else if (p.type !== 'parenthetical' && p.type !== 'lyrics') {
      speaker = '';
    }
  });

  scenes.forEach((s, k) => (s.eighths = Math.max(1, Math.ceil((sceneLines[k] / cap) * 8))));

  return {
    pages: layout.pages.length,
    minutes: layout.pages.length,
    words,
    scenes,
    characters: [...chars.values()]
      .map(({ sceneSet, ...c }) => ({ ...c, scenes: sceneSet.size }))
      .sort((a, b) => b.speeches - a.speeches || a.name.localeCompare(b.name)),
    locations: [...locs.values()]
      .map(({ timeSet, ...l }) => ({ ...l, times: [...timeSet] }))
      .sort((a, b) => b.scenes - a.scenes || a.location.localeCompare(b.location)),
  };
}

/** "1 4/8" style page length. */
export function formatEighths(e: number): string {
  const whole = Math.floor(e / 8);
  const rest = e % 8;
  return [whole ? String(whole) : '', rest ? `${rest}/8` : ''].filter(Boolean).join(' ') || '0';
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function reportCsv(r: Report): string {
  const rows: (string | number)[][] = [
    ['Scene', 'Scene heading', 'Halaman', 'Panjang (1/8 hal.)', 'Characters'],
    ...r.scenes.map((s) => [s.number, s.heading, s.page, formatEighths(s.eighths), s.characters.join(', ')]),
    [],
    ['Character', 'Jumlah dialogue', 'Kata', 'Scenes', 'Muncul pertama (hal.)'],
    ...r.characters.map((c) => [c.name, c.speeches, c.words, c.scenes, c.firstPage]),
    [],
    ['Lokasi', 'INT/EXT', 'Waktu', 'Jumlah scene'],
    ...r.locations.map((l) => [l.location, l.setting, l.times.join(', '), l.scenes]),
  ];
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}
