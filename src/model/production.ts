// Breakdown, shooting schedule, day out of days and call sheets, worked out from the script. What the script says is
// never stored twice: only what the crew adds to it (things, places, days, times).

import type { Layout } from '../layout/paginate';
import { buildReport, parseHeading } from '../reports';
import { characterName } from './elements';
import { NOW, timeScenes, erasOf } from './timeline';
import { newId, paragraphText, type BreakdownTag, type Paragraph, type Place, type PrintSettings, type Production, type SceneInfo, type Script, type ShootDay } from './types';

export interface Category {
  id: string;
  label: string;
  color: string;
}
export const CATEGORIES: Category[] = [
  { id: 'extras', label: 'Figuran', color: '#3a9d5d' },
  { id: 'props', label: 'Properti', color: '#8a5cc7' },
  { id: 'wardrobe', label: 'Kostum', color: '#c25a9a' },
  { id: 'makeup', label: 'Makeup dan rambut', color: '#d9534f' },
  { id: 'set', label: 'Set dan dekorasi', color: '#a8742a' },
  { id: 'vehicles', label: 'Kendaraan', color: '#3f6fd1' },
  { id: 'animals', label: 'Hewan', color: '#6f8f2f' },
  { id: 'stunts', label: 'Stunt', color: '#e0662d' },
  { id: 'sfx', label: 'Efek khusus', color: '#2f8fb5' },
  { id: 'vfx', label: 'Efek visual', color: '#1f9e96' },
  { id: 'sound', label: 'Suara dan musik', color: '#7a7f8a' },
  { id: 'gear', label: 'Alat khusus', color: '#b39200' },
];
export const categoryOf = (id: string): Category => CATEGORIES.find((c) => c.id === id) ?? { id, label: id, color: '#7a7f8a' };

export const DEPARTMENTS = ['Produksi', 'Penyutradaraan', 'Kamera', 'Lampu dan grip', 'Suara', 'Artistik', 'Kostum', 'Makeup dan rambut', 'Lokasi', 'Transportasi', 'Konsumsi'];

/** Small, stable and quick; tells whether something changed, nothing more. */
export function hash(s: string): string {
  let a = 0x811c9dc5;
  let b = 0x1000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ (c + i), 0x5bd1e995);
  }
  return ((a >>> 0).toString(36) + (b >>> 0).toString(36)).slice(0, 12);
}

export type Light = 'day' | 'night' | '';
export interface SceneRow {
  id: string;
  para: number;
  number: string;
  heading: string;
  /** INT, EXT, INT/EXT or ''. */
  io: string;
  /** The location as the heading writes it. */
  set: string;
  time: string;
  light: Light;
  page: string;
  eighths: number;
  /** Day of the story, with the period when it is not the present. */
  story: string;
  /** Everybody the scene needs: who speaks, and who was added by hand. */
  cast: string[];
  /** Named in the action without speaking: perhaps in the scene. */
  maybe: string[];
  tags: BreakdownTag[];
  note: string;
  print: string;
}

const NIGHT = /MALAM|NIGHT|EVENING|DINI HARI|MIDNIGHT|MAGHRIB|MAGRIB|SENJA|DUSK|SUBUH|DAWN|FAJAR/;
const DAY = /PAGI|SIANG|SORE|DAY|MORNING|AFTERNOON|NOON|PETANG|SUNRISE|SUNSET/;
export const lightOf = (time: string): Light => (NIGHT.test(time) ? 'night' : DAY.test(time) ? 'day' : '');
const ioOf = (s: string) => {
  const x = s.replace(/EKST/g, 'EXT').replace(/\./g, '');
  return /^I\/E$|INT.*EXT|EXT.*INT/.test(x) ? 'INT/EXT' : x === 'EST' ? 'EXT' : x;
};

/** Every scene that is still in the script, in script order. */
export function sceneRows(script: Pick<Script, 'timeline' | 'production'>, ps: Paragraph[], layout: Layout, print: PrintSettings = {}): SceneRow[] {
  const report = buildReport(ps, layout, print);
  const times = new Map(timeScenes(ps, script.timeline).map((t) => [t.id, t]));
  const eras = new Map(erasOf(script.timeline, [...times.values()]).map((e) => [e.id, e.name]));
  const prod = script.production ?? {};
  const speakers = report.characters.map((c) => c.name).filter((n) => n.length > 1);
  const byScene = new Map<string, BreakdownTag[]>();
  for (const t of prod.tags ?? []) for (const s of t.scenes) byScene.set(s, [...(byScene.get(s) ?? []), t]);
  const order = new Map(CATEGORIES.map((c, i) => [c.id, i]));
  const out: SceneRow[] = [];
  report.scenes.forEach((s, k) => {
    const head = ps[s.para];
    if (head.omitted) return;
    const end = report.scenes[k + 1]?.para ?? ps.length;
    const own = ps.slice(s.para, end);
    const h = parseHeading(s.heading);
    const info: SceneInfo = prod.scenes?.[head.id] ?? {};
    const speaking = s.characters.filter((c) => !info.drop?.includes(c));
    const cast = [...speaking, ...(info.add ?? []).filter((c) => !speaking.includes(c))];
    const action = own.filter((p) => p.type !== 'dialogue' && p.type !== 'character').map(paragraphText).join(' ').toUpperCase();
    const t = times.get(head.id);
    out.push({
      id: head.id,
      para: s.para,
      number: s.number,
      heading: s.heading,
      io: ioOf(h.setting),
      set: h.location || s.heading,
      time: h.time,
      light: lightOf(h.time),
      page: s.page,
      eighths: s.eighths,
      story: t ? (t.era === '' ? 'Di luar waktu' : `${t.era === NOW ? '' : `${eras.get(t.era) ?? ''}, `}hari ${t.day}`) : '',
      cast,
      maybe: speakers.filter((n) => !cast.includes(n) && !info.drop?.includes(n) && new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(action)),
      tags: (byScene.get(head.id) ?? []).sort((a, b) => (order.get(a.cat) ?? 99) - (order.get(b.cat) ?? 99) || a.name.localeCompare(b.name)),
      note: info.note ?? '',
      print: hash(own.map((p) => `${p.type}:${paragraphText(p)}`).join('\n')),
    });
  });
  return out;
}

// ---------- cast ----------

export interface CastRow {
  name: string;
  no: number;
  /** The number was given by hand or fixed by a schedule. */
  fixed: boolean;
  actor: string;
  phone: string;
  scenes: SceneRow[];
  eighths: number;
}

/** Everybody in the script, with their number: fixed ones first, the others by how many scenes they have. */
export function castList(prod: Production | undefined, rows: SceneRow[]): CastRow[] {
  const by = new Map<string, SceneRow[]>();
  for (const r of rows) for (const c of r.cast) by.set(c, [...(by.get(c) ?? []), r]);
  const names = [...by].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([n]) => n);
  const taken = new Set<number>();
  const no = new Map<string, number>();
  // A number also belongs to somebody who is not in the script just now: nobody else gets it.
  for (const [n, c] of Object.entries(prod?.cast ?? {})) {
    if (!c.no) continue;
    taken.add(c.no);
    if (by.has(n)) no.set(n, c.no);
  }
  let next = 1;
  for (const n of names) {
    if (no.has(n)) continue;
    while (taken.has(next)) next++;
    taken.add(next);
    no.set(n, next);
  }
  return names
    .map((name) => ({ name, no: no.get(name)!, fixed: !!prod?.cast?.[name]?.no, actor: prod?.cast?.[name]?.actor ?? '', phone: prod?.cast?.[name]?.phone ?? '', scenes: by.get(name)!, eighths: by.get(name)!.reduce((n, r) => n + r.eighths, 0) }))
    .sort((a, b) => a.no - b.no);
}

/** Write the numbers down, so that they stay when the script changes. */
export function fixCast(prod: Production, rows: SceneRow[]): Production {
  const cast = { ...prod.cast };
  for (const c of castList(prod, rows)) cast[c.name] = { ...cast[c.name], no: c.no };
  return { ...prod, cast };
}

// ---------- changes to the breakdown ----------

const sameName = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

export function addTag(prod: Production, cat: string, name: string, scenes: string[]): Production {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!clean || !scenes.length) return prod;
  const tags = prod.tags ?? [];
  const had = tags.find((t) => t.cat === cat && sameName(t.name, clean));
  if (had) return { ...prod, tags: tags.map((t) => (t === had ? { ...t, scenes: [...new Set([...t.scenes, ...scenes])] } : t)) };
  return { ...prod, tags: [...tags, { id: newId(), cat, name: clean, scenes: [...new Set(scenes)] }] };
}

/** Take a thing out of one scene, or out of all. A thing in no scene is gone. */
export function dropTag(prod: Production, id: string, scene?: string): Production {
  const tags = (prod.tags ?? []).map((t) => (t.id !== id ? t : { ...t, scenes: scene ? t.scenes.filter((s) => s !== scene) : [] })).filter((t) => t.scenes.length);
  return { ...prod, tags };
}

export function editTag(prod: Production, id: string, patch: { name?: string; cat?: string }): Production {
  const t = prod.tags?.find((x) => x.id === id);
  if (!t) return prod;
  const next = { ...t, ...patch, name: (patch.name ?? t.name).replace(/\s+/g, ' ').trim().slice(0, 80) || t.name };
  // The new name may be that of another thing: then they are one.
  return addTagKeepingId({ ...prod, tags: prod.tags!.filter((x) => x.id !== id) }, next);
}
function addTagKeepingId(prod: Production, t: BreakdownTag): Production {
  const had = prod.tags!.find((x) => x.cat === t.cat && sameName(x.name, t.name));
  return had ? addTag(prod, t.cat, t.name, t.scenes) : { ...prod, tags: [...prod.tags!, t] };
}

/** Other scenes whose text has these words. */
export function scenesNaming(name: string, rows: SceneRow[], ps: Paragraph[]): string[] {
  const re = wordsRe([name]);
  if (!re) return [];
  return rows.filter((r, i) => {
    const text = ps.slice(r.para, rows[i + 1]?.para ?? ps.length).map(paragraphText).join('\n');
    return new RegExp(re.source, 'iu').test(text);
  }).map((r) => r.id);
}
/** Finds these names in a text, longest first, as whole words. */
export function wordsRe(names: string[]): RegExp | null {
  const list = names.map((n) => n.trim()).filter(Boolean).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  return list.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null;
}

export function setScene(prod: Production, id: string, patch: Partial<SceneInfo>): Production {
  const next: SceneInfo = { ...prod.scenes?.[id], ...patch };
  for (const k of Object.keys(next) as (keyof SceneInfo)[]) if (next[k] === undefined || next[k] === '' || (Array.isArray(next[k]) && !(next[k] as string[]).length)) delete next[k];
  const scenes = { ...prod.scenes, [id]: next };
  if (!Object.keys(next).length) delete scenes[id];
  return { ...prod, scenes };
}

/** Put somebody in a scene or take them out, whether they speak there or not. */
export function setInScene(prod: Production, row: SceneRow, speaking: string[], name: string, on: boolean): Production {
  const n = characterName(name);
  const info = prod.scenes?.[row.id] ?? {};
  const add = (info.add ?? []).filter((x) => x !== n);
  const drop = (info.drop ?? []).filter((x) => x !== n);
  if (on && !speaking.includes(n)) add.push(n);
  if (!on) drop.push(n);
  return setScene(prod, row.id, { add, drop });
}

// ---------- places ----------

export interface PlaceRow {
  set: string;
  place: string;
  scenes: SceneRow[];
  eighths: number;
  int: number;
  ext: number;
  day: number;
  night: number;
}
export const placeName = (prod: Production | undefined, set: string): string => prod?.places?.[set]?.name?.trim() || '';

export function placeRows(prod: Production | undefined, rows: SceneRow[]): PlaceRow[] {
  const by = new Map<string, SceneRow[]>();
  for (const r of rows) by.set(r.set, [...(by.get(r.set) ?? []), r]);
  return [...by]
    .map(([set, scenes]) => ({
      set,
      place: placeName(prod, set),
      scenes,
      eighths: scenes.reduce((n, r) => n + r.eighths, 0),
      int: scenes.filter((r) => r.io.startsWith('INT')).length,
      ext: scenes.filter((r) => r.io.endsWith('EXT')).length,
      day: scenes.filter((r) => r.light === 'day').length,
      night: scenes.filter((r) => r.light === 'night').length,
    }))
    .sort((a, b) => b.scenes.length - a.scenes.length || b.eighths - a.eighths || a.set.localeCompare(b.set));
}

// ---------- schedule ----------

export const iso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Noon, so that no clock change moves the date. */
export const dateOf = (s: string): Date => new Date(`${s}T12:00:00`);

/** Give the days dates one after another from `start`, skipping weekdays without shooting. */
export function spreadDates(days: ShootDay[], start: string, off: number[] = []): ShootDay[] {
  const d = dateOf(start);
  if (Number.isNaN(d.getTime())) return days;
  const free = new Set(off.length < 7 ? off : []);
  return days.map((x) => {
    while (free.has(d.getDay())) d.setDate(d.getDate() + 1);
    const out = { ...x, date: iso(d) };
    d.setDate(d.getDate() + 1);
    return out;
  });
}

/** What is not in a day yet. */
export const unplanned = (prod: Production | undefined, rows: SceneRow[]): SceneRow[] => {
  const has = new Set((prod?.days ?? []).flatMap((d) => d.scenes));
  return rows.filter((r) => !has.has(r.id));
};

/**
 * A first plan: everything at one place together, day scenes before night scenes, no more than `perDay` eighths a day,
 * and never a day scene after a night scene on the same day.
 */
export function autoPlan(prod: Production, rows: SceneRow[], perDay: number): ShootDay[] {
  const place = (r: SceneRow) => (placeName(prod, r.set) || r.set).toUpperCase();
  const groups = new Map<string, SceneRow[]>();
  for (const r of rows) groups.set(place(r), [...(groups.get(place(r)) ?? []), r]);
  const size = (list: SceneRow[]) => list.reduce((n, r) => n + r.eighths, 0);
  const days: ShootDay[] = [];
  let cur: ShootDay | null = null;
  let used = 0;
  let night = false;
  const add = (r: SceneRow) => {
    if (!cur || (used > 0 && used + r.eighths > perDay) || (night && r.light === 'day')) {
      cur = { id: newId(), scenes: [] };
      days.push(cur);
      used = 0;
      night = false;
    }
    cur.scenes.push(r.id);
    used += r.eighths;
    night ||= r.light === 'night';
  };
  for (const [, list] of [...groups].sort((a, b) => size(b[1]) - size(a[1]))) {
    const sets = new Map<string, SceneRow[]>();
    for (const light of ['day', '', 'night'] as Light[]) {
      sets.clear();
      for (const r of list) if (r.light === light) sets.set(r.set, [...(sets.get(r.set) ?? []), r]);
      // Outside first: the light and the weather do not wait.
      for (const s of [...sets.values()].sort((a, b) => size(b) - size(a))) for (const r of [...s].sort((a, b) => Number(b.io.endsWith('EXT')) - Number(a.io.endsWith('EXT')))) add(r);
    }
  }
  return days;
}

/** Move scenes to a place in a day (or out of the plan), and remember how they read now. */
export function moveScenes(prod: Production, ids: string[], day: string | null, before: string | null, rows: SceneRow[]): Production {
  const set = new Set(ids);
  const days = (prod.days ?? []).map((d) => ({ ...d, scenes: d.scenes.filter((s) => !set.has(s)) }));
  const to = days.find((d) => d.id === day);
  if (to) {
    const at = before && !set.has(before) ? to.scenes.indexOf(before) : -1;
    to.scenes.splice(at < 0 ? to.scenes.length : at, 0, ...ids);
  }
  return day ? markSeen({ ...prod, days }, ids, rows) : { ...prod, days };
}

export function markSeen(prod: Production, ids: string[], rows: SceneRow[]): Production {
  const set = new Set(ids);
  let out = prod;
  for (const r of rows) if (set.has(r.id) && prod.scenes?.[r.id]?.seen !== r.print) out = setScene(out, r.id, { seen: r.print });
  return out;
}

export interface DayView {
  day: ShootDay;
  n: number;
  rows: SceneRow[];
  /** Planned scenes that are no longer in the script, or omitted. */
  gone: number;
  eighths: number;
  /** Scenes whose text changed after they were planned. */
  changed: string[];
  /** Since the schedule was last shared. */
  moved: boolean;
  /** The call sheet that was shared no longer holds: because of the plan, of the script, or both. */
  stale: { plan: boolean; script: boolean } | null;
  cast: string[];
  places: string[];
}

const sheetPlan = (d: ShootDay, rows: SceneRow[], prod: Production): string => {
  const { sent: _, ...sheet } = d.sheet ?? {};
  return hash(JSON.stringify([d.date ?? '', rows.map((r) => [r.id, r.number]), sheet, rows.map((r) => prod.places?.[r.set] ?? null)]));
};
const scriptState = (rows: SceneRow[]): string => hash(rows.map((r) => `${r.id}:${r.print}:${r.cast.join()}:${r.tags.map((t) => t.cat + t.name).join()}`).join('|'));
const dayPlan = (d: ShootDay): string => hash(`${d.date ?? ''}|${d.scenes.join()}`);

export function dayViews(prod: Production | undefined, rows: SceneRow[]): DayView[] {
  const by = new Map(rows.map((r) => [r.id, r]));
  const shared = prod?.shared?.plan;
  return (prod?.days ?? []).map((day, i) => {
    const own = day.scenes.map((s) => by.get(s)).filter((r): r is SceneRow => !!r);
    const sent = day.sheet?.sent;
    const plan = !!sent && sent.plan !== sheetPlan(day, own, prod!);
    const script = !!sent && sent.script !== scriptState(own);
    return {
      day,
      n: i + 1,
      rows: own,
      gone: day.scenes.length - own.length,
      eighths: own.reduce((n, r) => n + r.eighths, 0),
      changed: own.filter((r) => prod!.scenes?.[r.id]?.seen && prod!.scenes[r.id].seen !== r.print).map((r) => r.id),
      moved: !!shared && shared[day.id] !== dayPlan(day),
      stale: plan || script ? { plan, script } : null,
      cast: [...new Set(own.flatMap((r) => r.cast))],
      places: [...new Set(own.map((r) => placeName(prod, r.set) || r.set))],
    };
  });
}

export const sharedPlan = (prod: Production, at = Date.now()): Production => ({ ...prod, shared: { at, plan: Object.fromEntries((prod.days ?? []).map((d) => [d.id, dayPlan(d)])) } });

export function sentSheet(prod: Production, view: DayView, at = Date.now()): Production {
  return patchDay(prod, view.day.id, { sheet: { ...view.day.sheet, sent: { at, plan: sheetPlan(view.day, view.rows, prod), script: scriptState(view.rows) } } });
}

export const patchDay = (prod: Production, id: string, patch: Partial<ShootDay>): Production => ({ ...prod, days: (prod.days ?? []).map((d) => (d.id === id ? { ...d, ...patch } : d)) });

// ---------- day out of days ----------

export interface DoodRow extends CastRow {
  /** One per shooting day: '' not needed yet or any more, H = on hold between two work days. */
  marks: ('' | 'SW' | 'W' | 'WF' | 'SWF' | 'H')[];
  work: number;
  hold: number;
}

export function dayOutOfDays(prod: Production | undefined, rows: SceneRow[]): DoodRow[] {
  const days = dayViews(prod, rows);
  return castList(prod, rows)
    .map((c) => {
      const on = days.map((d) => d.cast.includes(c.name));
      const first = on.indexOf(true);
      const last = on.lastIndexOf(true);
      const marks = on.map((w, i): DoodRow['marks'][number] => (first < 0 || i < first || i > last ? '' : !w ? 'H' : first === last ? 'SWF' : i === first ? 'SW' : i === last ? 'WF' : 'W'));
      return { ...c, marks, work: on.filter(Boolean).length, hold: marks.filter((m) => m === 'H').length };
    })
    .filter((c) => c.work);
}

// ---------- files ----------

const cell = (v: string | number) => {
  // A cell that begins like a formula is text here.
  const s = String(v).replace(/^([=+\-@\t\r])/, "'$1");
  return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csv = (rows: (string | number)[][]): string => rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

const eighthsText = (e: number) => `${Math.floor(e / 8) || ''}${e % 8 ? `${e >= 8 ? ' ' : ''}${e % 8}/8` : ''}` || '0';

export function breakdownCsv(prod: Production | undefined, rows: SceneRow[]): string {
  const no = new Map(castList(prod, rows).map((c) => [c.name, c.no]));
  return csv([
    ['Scene', 'INT/EXT', 'Set', 'Waktu', 'Hari cerita', 'Halaman', 'Panjang', 'Tempat syuting', 'Pemain', ...CATEGORIES.map((c) => c.label), 'Catatan'],
    ...rows.map((r) => [r.number, r.io, r.set, r.time, r.story, r.page, eighthsText(r.eighths), placeName(prod, r.set), r.cast.map((c) => `${no.get(c)}. ${c}`).join('; '), ...CATEGORIES.map((c) => r.tags.filter((t) => t.cat === c.id).map((t) => t.name).join('; ')), r.note]),
  ]);
}

export function scheduleCsv(prod: Production | undefined, rows: SceneRow[]): string {
  const no = new Map(castList(prod, rows).map((c) => [c.name, c.no]));
  return csv([
    ['Hari', 'Tanggal', 'Urutan', 'Scene', 'INT/EXT', 'Set', 'Waktu', 'Panjang', 'Tempat syuting', 'Pemain'],
    ...dayViews(prod, rows).flatMap((d) => d.rows.map((r, i) => [d.n, d.day.date ?? '', i + 1, r.number, r.io, r.set, r.time, eighthsText(r.eighths), placeName(prod, r.set), r.cast.map((c) => no.get(c) ?? '').join('; ')])),
  ]);
}

/** A calendar file: one entry per shooting day, at the call time when there is one. Times are local, without a zone. */
export function calendarIcs(title: string, prod: Production | undefined, rows: SceneRow[], now = new Date()): string {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const enc = new TextEncoder();
  // No line longer than 75 bytes; the rest goes on behind a space.
  const fold = (line: string) => {
    let out = '';
    let n = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (n + b > 74) {
        out += '\r\n ';
        n = 1;
      }
      out += ch;
      n += b;
    }
    return out;
  };
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const day = (s: string) => s.replace(/-/g, '');
  const next = (s: string) => {
    const d = dateOf(s);
    d.setDate(d.getDate() + 1);
    return iso(d);
  };
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kinotura//Jadwal syuting//ID', 'CALSCALE:GREGORIAN'];
  for (const d of dayViews(prod, rows)) {
    if (!d.day.date) continue;
    const { call, wrap } = d.day.sheet ?? {};
    const at = (t: string) => `${day(d.day.date!)}T${t.replace(':', '')}00`;
    out.push('BEGIN:VEVENT', `UID:${d.day.id}@kinotura`, `DTSTAMP:${stamp}`);
    if (call) {
      out.push(`DTSTART:${at(call)}`);
      if (wrap) out.push(`DTEND:${wrap > call ? at(wrap) : `${day(next(d.day.date))}T${wrap.replace(':', '')}00`}`);
      else out.push('DURATION:PT12H');
    } else out.push(`DTSTART;VALUE=DATE:${day(d.day.date)}`, `DTEND;VALUE=DATE:${day(next(d.day.date))}`);
    out.push(`SUMMARY:${esc(`${title}: hari syuting ${d.n}`)}`);
    if (d.places.length) out.push(`LOCATION:${esc(d.places.join(', '))}`);
    out.push(`DESCRIPTION:${esc(d.rows.map((r) => `${r.number}. ${r.heading}`).join('\n') || 'Belum ada scene')}`, 'END:VEVENT');
  }
  out.push('END:VCALENDAR');
  return `${out.map(fold).join('\r\n')}\r\n`;
}

/** A character got another name: their number, actor, times and places in scenes go along. */
export function renameInProduction(prod: Production, from: string, to: string): Production {
  if (from === to) return prod;
  const key = <T>(m: Record<string, T> | undefined) => {
    if (!m || !(from in m)) return m;
    const { [from]: own, ...rest } = m;
    return { ...rest, [to]: { ...own, ...rest[to] } };
  };
  const names = (l: string[] | undefined) => l && [...new Set(l.map((n) => (n === from ? to : n)))];
  const out: Production = { ...prod };
  if (prod.cast) out.cast = key(prod.cast);
  if (prod.scenes) out.scenes = Object.fromEntries(Object.entries(prod.scenes).map(([k, x]) => [k, { ...x, ...(x.add ? { add: names(x.add) } : {}), ...(x.drop ? { drop: names(x.drop) } : {}) }]));
  if (prod.days) out.days = prod.days.map((d) => (d.sheet?.people ? { ...d, sheet: { ...d.sheet, people: key(d.sheet.people) } } : d));
  return out;
}

export const STRIP: Record<string, { fill: string; label: string }> = {
  'INT|day': { fill: '#ffffff', label: 'INT siang' },
  'EXT|day': { fill: '#fdf0b0', label: 'EXT siang' },
  'INT|night': { fill: '#cadcf4', label: 'INT malam' },
  'EXT|night': { fill: '#cbe7d0', label: 'EXT malam' },
};
/** Strip colours as most schedules have them: white, yellow, blue and green. */
export const stripOf = (r: Pick<SceneRow, 'io' | 'light'>): { fill: string; label: string } => STRIP[`${r.io.endsWith('EXT') ? 'EXT' : 'INT'}|${r.light || 'day'}`];

export const showDate = (s: string | undefined, long = false): string => (s ? dateOf(s).toLocaleDateString('id-ID', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' }) : 'Tanpa tanggal');

/** Where the day begins: the sheet's own place, else the place of its first scene. */
export function baseOf(prod: Production, d: DayView): Place {
  const first = d.rows.map((r) => ({ ...prod.places?.[r.set], name: placeName(prod, r.set) || r.set }))[0];
  return { ...first, ...d.day.sheet?.place };
}
