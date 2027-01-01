// The scene table (Navigator): one row per scene with everything known about it, filters, and CSV of what is shown.

import { namesIn } from '../editor/rename';
import { formatEighths, parseHeading } from '../reports';
import { openComments } from './marks';
import type { StoryMap } from './structure';
import { NOW, erasOf, timeScenes } from './timeline';
import { paragraphText, type Comment, type Paragraph, type Timeline } from './types';

export interface SceneInfo {
  para: number;
  id: string;
  number: string;
  heading: string;
  summary: string;
  color?: string;
  page: number;
  eighths: number;
  act: string;
  seq: string;
  characters: string[];
  setting: string;
  location: string;
  time: string;
  comments: number;
  /** Day of the story, with its period when that is not the present. */
  day: string;
}

export const COLUMNS = [
  { id: 'heading', label: 'Scene heading' },
  { id: 'summary', label: 'Ringkasan' },
  { id: 'page', label: 'Halaman' },
  { id: 'length', label: 'Panjang' },
  { id: 'act', label: 'Act' },
  { id: 'characters', label: 'Tokoh' },
  { id: 'setting', label: 'INT/EXT' },
  { id: 'location', label: 'Lokasi' },
  { id: 'time', label: 'Waktu' },
  { id: 'day', label: 'Hari cerita' },
  { id: 'comments', label: 'Komentar' },
] as const;
export type ColumnId = (typeof COLUMNS)[number]['id'];
export const DEFAULT_COLUMNS: ColumnId[] = ['heading', 'summary', 'page', 'length', 'characters'];

export function sceneTable(ps: Paragraph[], map: StoryMap, comments: Comment[] | undefined, timeline?: Timeline): SceneInfo[] {
  const times = timeScenes(ps, timeline);
  const eras = new Map(erasOf(timeline, times).map((e) => [e.id, e.name]));
  const ends = [...map.scenes.slice(1).map((s) => s.para), ps.length];
  return map.scenes.map((s, k) => {
    const names = new Set<string>();
    const ids = new Set<string>();
    for (let i = s.para; i < ends[k]; i++) {
      ids.add(ps[i].id);
      if (ps[i].type === 'character') namesIn(paragraphText(ps[i])).forEach((n) => names.add(n));
    }
    const heading = paragraphText(ps[s.para]);
    const { setting, location, time } = parseHeading(heading);
    return {
      para: s.para,
      id: s.id,
      number: s.number,
      heading,
      summary: ps[s.para].card?.summary ?? '',
      ...(ps[s.para].card?.color ? { color: ps[s.para].card!.color } : {}),
      page: s.page,
      eighths: s.length,
      act: map.parts[s.act]?.part.title ?? '',
      seq: map.parts[s.seq]?.part.title ?? '',
      characters: [...names],
      setting: setting.replace(/\.$/, '').replace(/\./g, ''),
      location,
      time,
      day: !times[k] || !times[k].era ? 'Di luar waktu' : `${times[k].era === NOW ? '' : `${eras.get(times[k].era)}, `}hari ${times[k].day}`,
      comments: openComments((comments ?? []).filter((c) => ids.has(c.para))),
    };
  });
}

export interface SceneFilter {
  q: string;
  who: string;
  setting: string;
  time: string;
  act: string;
}
export const NO_FILTER: SceneFilter = { q: '', who: '', setting: '', time: '', act: '' };

export function filterScenes(rows: SceneInfo[], f: SceneFilter): SceneInfo[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!q || `${r.number} ${r.heading} ${r.summary} ${r.characters.join(' ')} ${r.act} ${r.seq}`.toLowerCase().includes(q)) &&
      (!f.who || r.characters.includes(f.who)) &&
      (!f.setting || r.setting === f.setting) &&
      (!f.time || r.time === f.time) &&
      (!f.act || r.act === f.act),
  );
}

export const cellText = (r: SceneInfo, c: ColumnId): string =>
  ({ heading: r.heading.toUpperCase(), summary: r.summary, page: String(r.page), length: formatEighths(r.eighths), act: [r.act, r.seq].filter(Boolean).join(' · '), characters: r.characters.join(', '), setting: r.setting, location: r.location, time: r.time, day: r.day, comments: r.comments ? String(r.comments) : '' })[c];

/** A cell a spreadsheet shows as text: quotes doubled, and never read as a formula. */
export function csvCell(v: string): string {
  const s = /^[=+\-@\t]/.test(v) ? `'${v}` : v;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function sceneCsv(rows: SceneInfo[], cols: ColumnId[]): string {
  const head = ['No.', ...cols.map((c) => COLUMNS.find((x) => x.id === c)!.label)];
  return `${[head, ...rows.map((r) => [r.number, ...cols.map((c) => cellText(r, c))])].map((l) => l.map(csvCell).join(',')).join('\n')}\n`;
}
