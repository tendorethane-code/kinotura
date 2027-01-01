// "Cek kesehatan naskah": things a writer usually wants to know before sending a draft. Only facts the text shows (no
// judgement of the story): one person or place written in two ways, format slips, scenes without what the others have.
// Each issue points to a paragraph to jump to; most can be put right with one press, and all can be waved away.

import type { Fix } from './editor/fixes';
import { paragraphText, type Paragraph } from './model/types';
import { formatEighths, parseHeading } from './reports';

export const GROUPS = { people: 'Tokoh', places: 'Lokasi dan waktu', format: 'Format', scenes: 'Scene' } as const;

export interface HealthIssue {
  kind: 'names' | 'long' | 'cue' | 'orphan' | 'heading' | 'place' | 'time' | 'timelang' | 'notime' | 'setting' | 'nosetting' | 'twice' | 'extension' | 'parens' | 'element' | 'blank';
  group: keyof typeof GROUPS;
  text: string;
  para: number;
  /** Names the issue by what it says, so that "Abaikan" holds on when the script changes around it. */
  key: string;
  /** What "Betulkan" does, and what its button says. */
  fix?: Fix;
  fixLabel?: string;
}

const SPEECH = new Set(['dialogue', 'parenthetical', 'lyrics']);

/** The name in a character cue, without (V.O.), (CONT'D) and the like. */
export function cueName(text: string): string {
  return text.replace(/\(.*?\)/g, '').replace(/\^/g, '').trim().toUpperCase();
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}

/** Two names that differ by a typo or two (BUDI / BUDDY) but are not short words like ANA / ANI. */
export function similarNames(a: string, b: string): boolean {
  if (a === b) return false;
  // Numbered roles are different people, not typos: PELAYAN / PELAYAN 2, POLISI 1 / POLISI 2 (seen in a real script).
  const base = (s: string) => s.replace(/\s*#?\d+$/, '');
  if (base(a) === base(b) && (base(a) !== a || base(b) !== b)) return false;
  const n = Math.min(a.length, b.length);
  if (n < 4) return false;
  const d = distance(a, b);
  // One slip anywhere, or two when the names clearly start the same (BUDI / BUDDY).
  return d <= 1 || (d === 2 && a.slice(0, 3) === b.slice(0, 3));
}

const plainPlace = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');
/** One place written in two ways: other spaces or punctuation, or a slip in one word. KAMAR 1 and KAMAR 2 are two places. */
export function similarPlaces(a: string, b: string, names: ReadonlySet<string> = new Set()): boolean {
  if (a === b) return false;
  if (plainPlace(a) === plainPlace(b)) return true;
  const x = a.split(/\s+/);
  const y = b.split(/\s+/);
  if (x.length !== y.length) return false;
  const off = x.map((w, i) => [w, y[i]]).filter(([v, w]) => v !== w);
  if (off.length !== 1) return false;
  const [v, w] = off[0];
  // RUMAH RATIH and RUMAH RATNA belong to two people.
  if (/\d/.test(v + w) || (names.has(v) && names.has(w))) return false;
  const n = Math.min(v.length, w.length);
  return n >= 4 && distance(v, w) <= 1;
}

const TIMES: [string, string][] = [['PAGI', 'MORNING'], ['SIANG', 'DAY'], ['SORE', 'AFTERNOON'], ['MALAM', 'NIGHT'], ['SENJA', 'DUSK'], ['SUBUH', 'DAWN'], ['LANJUTAN', 'CONTINUOUS'], ['KEMUDIAN', 'LATER']];
const KNOWN_TIMES = new Set([...TIMES.flat(), 'DINI HARI', 'BEBERAPA SAAT KEMUDIAN', 'EVENING', 'SAME', 'SAAT YANG SAMA', 'SAMA']);
/** INT./EXT. and its relatives: which way of writing belongs with which. */
const settingFamily = (s: string) => (/INT.*EXT|EXT.*INT|^I\/E/.test(s) ? 'INT./EXT.' : /^(EXT|EKST)/.test(s) ? 'EXT.' : /^INT/.test(s) ? 'INT.' : s);
const clip = (s: string, n = 44) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
const times = (n: number) => `${n}×`;

/** Counts how each thing is written; `variants` gives the rarer ways beside the most used one. */
class Ways {
  private of = new Map<string, Map<string, number[]>>();
  add(what: string, way: string, para: number): void {
    const m = this.of.get(what) ?? new Map<string, number[]>();
    m.set(way, [...(m.get(way) ?? []), para]);
    this.of.set(what, m);
  }
  variants(): { way: string; paras: number[]; best: string; bestCount: number }[] {
    return [...this.of.values()].flatMap((m) => {
      const [top, ...rest] = [...m].sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0]);
      return rest.map(([way, paras]) => ({ way, paras, best: top[0], bestCount: top[1].length }));
    });
  }
}

export interface HealthOptions {
  /** Keys the writer waved away (Script.healthOk). */
  ignored?: readonly string[];
  /** The line being written: unfinished, so not judged yet. */
  cursor?: string;
}

export function checkScript(ps: Paragraph[], scenes: { para: number; eighths: number; number: string }[] = [], o: HealthOptions = {}): HealthIssue[] {
  const out: HealthIssue[] = [];
  const text = ps.map((p) => paragraphText(p));
  const numberAt = new Map(scenes.map((s) => [s.para, s.number]));
  const sceneName = (i: number) => (numberAt.has(i) ? `Scene ${numberAt.get(i)}` : 'Scene ini');
  const replaced = (paras: number[], change: (t: string, i: number) => string): Fix => ({ do: 'texts', texts: paras.map((i) => [ps[i].id, change(text[i], i)]) });

  // ---------- people ----------
  // Character names: count, first place, and near-duplicates (the rarer one is the likely typo).
  const names = new Map<string, { count: number; first: number }>();
  const extensions = new Ways();
  ps.forEach((p, i) => {
    if (p.type !== 'character') return;
    for (const m of text[i].matchAll(/\([^)]*\)?/g)) {
      const way = m[0].toUpperCase().replace(/’/g, "'").trim();
      const what = way.replace(/[^\p{L}]/gu, '');
      if (what && what.length <= 6) extensions.add(what, way, i);
    }
    const n = cueName(text[i]);
    if (!n) return;
    const e = names.get(n);
    if (e) e.count++;
    else names.set(n, { count: 1, first: i });
  });
  const list = [...names.entries()];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const [a, ea] = list[i];
      const [b, eb] = list[j];
      if (!similarNames(a, b)) continue;
      const [rare, common] = ea.count <= eb.count ? [{ n: a, ...ea }, { n: b, ...eb }] : [{ n: b, ...eb }, { n: a, ...ea }];
      out.push({ kind: 'names', group: 'people', text: `${rare.n} (${times(rare.count)}) mirip ${common.n} (${times(common.count)}). Salah ketik?`, para: rare.first, key: `names:${[a, b].sort().join('|')}`, fix: { do: 'rename', from: rare.n, to: common.n }, fixLabel: `Jadikan ${common.n}` });
    }
  for (const v of extensions.variants())
    out.push({ kind: 'extension', group: 'people', text: `${v.way} ditulis ${times(v.paras.length)}, sedangkan ${v.best} ${times(v.bestCount)}.`, para: v.paras[0], key: `extension:${v.way}|${v.best}`, fix: replaced(v.paras, (t) => t.replace(/\([^)]*\)?/g, (m) => (m.toUpperCase().replace(/’/g, "'").trim() === v.way ? v.best : m))), fixLabel: `Samakan jadi ${v.best}` });

  // ---------- places and times ----------
  const heads = ps.flatMap((p, i) => (p.type === 'scene' && text[i].trim() ? [{ i, raw: text[i].replace(/\s+/g, ' ').trim().toUpperCase(), ...parseHeading(text[i]) }] : []));
  const places = new Map<string, number[]>();
  const settings = new Ways();
  const timeWays = new Ways();
  for (const h of heads) {
    if (h.location) places.set(h.location, [...(places.get(h.location) ?? []), h.i]);
    if (h.setting) settings.add(settingFamily(h.setting), h.setting, h.i);
    const pair = TIMES.find((t) => t.includes(h.time));
    if (pair) timeWays.add(pair[0], h.time, h.i);
  }
  const spoken = new Set([...names.keys()].flatMap((n) => n.split(/\s+/)));
  /** Puts `to` where `from` stands in these headings, whatever its capitals. */
  const swap = (paras: number[], from: string, to: string) =>
    replaced(paras, (t) => {
      const at = t.toUpperCase().indexOf(from);
      return at < 0 ? t : t.slice(0, at) + to + t.slice(at + from.length);
    });
  const spots = [...places];
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) {
      const [a, b] = [spots[i], spots[j]];
      if (Math.abs(a[0].length - b[0].length) > 4 || !similarPlaces(a[0], b[0], spoken)) continue;
      const [rare, common] = a[1].length < b[1].length || (a[1].length === b[1].length && a[1][0] > b[1][0]) ? [a, b] : [b, a];
      out.push({ kind: 'place', group: 'places', text: `Lokasi ${rare[0]} (${times(rare[1].length)}) mirip ${common[0]} (${times(common[1].length)}). Tempat yang sama?`, para: rare[1][0], key: `place:${[a[0], b[0]].sort().join('|')}`, fix: swap(rare[1], rare[0], common[0]), fixLabel: `Jadikan ${common[0]}` });
    }
  for (const v of timeWays.variants())
    out.push({ kind: 'timelang', group: 'places', text: `Waktu ditulis dua cara: ${v.best} (${times(v.bestCount)}) dan ${v.way} (${times(v.paras.length)}).`, para: v.paras[0], key: `timelang:${v.best}|${v.way}`, fix: replaced(v.paras, (t) => t.slice(0, t.toUpperCase().lastIndexOf(v.way)) + v.best + t.slice(t.toUpperCase().lastIndexOf(v.way) + v.way.length)), fixLabel: `Samakan jadi ${v.best}` });
  for (const v of settings.variants())
    out.push({ kind: 'setting', group: 'places', text: `${v.way} ditulis ${times(v.paras.length)}, sedangkan ${v.best} ${times(v.bestCount)}.`, para: v.paras[0], key: `setting:${v.way}|${v.best}`, fix: replaced(v.paras, (t) => t.replace(/^\s*(INT\.?\s?\/\s?EXT\.?|EXT\.?\s?\/\s?INT\.?|I\/E\.?|INT\.|EXT\.|EKST\.)/i, v.best)), fixLabel: `Samakan jadi ${v.best}` });
  const timed = heads.filter((h) => h.time).length;
  const set = heads.filter((h) => h.setting).length;
  for (const h of heads) {
    if (h.time && !KNOWN_TIMES.has(h.time)) {
      const near = [...KNOWN_TIMES].find((k) => k.length >= 4 && distance(k, h.time) === 1);
      if (near) out.push({ kind: 'time', group: 'places', text: `${sceneName(h.i)}: waktu “${h.time}”, maksudnya ${near}?`, para: h.i, key: `time:${h.time}`, fix: replaced([h.i], (t) => t.slice(0, t.toUpperCase().lastIndexOf(h.time)) + near + t.slice(t.toUpperCase().lastIndexOf(h.time) + h.time.length)), fixLabel: `Jadikan ${near}` });
    }
    if (ps[h.i].id === o.cursor) continue;
    const bare = /^(INT|EXT|EKST)\s+(?!\/)/.exec(h.raw);
    if (!h.setting && bare) out.push({ kind: 'nosetting', group: 'places', text: `${sceneName(h.i)}: titik sesudah ${bare[1]} terlewat.`, para: h.i, key: `nosetting:${ps[h.i].id}`, fix: replaced([h.i], (t) => t.replace(/^(\s*\p{L}+)/u, '$1.')), fixLabel: 'Tambahkan titik' });
    // Only where the other headings have it: a stage play or a radio script may do without altogether.
    else if (!h.setting && set >= 3 && set / heads.length >= 0.7) out.push({ kind: 'nosetting', group: 'places', text: `${sceneName(h.i)} tanpa INT. atau EXT.: “${clip(h.raw)}”`, para: h.i, key: `nosetting:${ps[h.i].id}` });
    if (!h.time && timed >= 3 && timed / heads.length >= 0.7) out.push({ kind: 'notime', group: 'places', text: `${sceneName(h.i)} tanpa waktu: “${clip(h.raw)}”`, para: h.i, key: `notime:${ps[h.i].id}` });
  }

  // ---------- scenes ----------
  for (const s of scenes)
    if (s.eighths > 40) out.push({ kind: 'long', group: 'scenes', text: `Scene ${s.number} sepanjang ${formatEighths(s.eighths)} halaman.`, para: s.para, key: `long:${ps[s.para]?.id}` });
  heads.forEach((h, k) => {
    const next = heads[k + 1];
    if (next && next.raw === h.raw && h.raw) out.push({ kind: 'twice', group: 'scenes', text: `${sceneName(h.i)} dan ${sceneName(next.i).replace('Scene ', '')} punya heading yang sama persis: “${clip(h.raw)}”. Masih satu scene?`, para: next.i, key: `twice:${ps[h.i].id}` });
  });

  // ---------- format ----------
  // Empty lines between a cue and its dialogue (seen in imported files) do not separate them.
  const near = (i: number, step: 1 | -1) => {
    let j = i + step;
    while (ps[j] && !text[j].trim()) j += step;
    return ps[j]?.type ?? '';
  };
  const blank: number[] = [];
  ps.forEach((p, i) => {
    const t = text[i].trim();
    if (!t && p.type !== 'scene' && i < ps.length - 1 && ps.length > 1 && p.id !== o.cursor) blank.push(i);
    if (p.type === 'scene' && !t) out.push({ kind: 'heading', group: 'format', text: 'Scene heading kosong.', para: i, key: `heading:${p.id}` });
    if (p.id === o.cursor) return;
    if (p.type === 'character' && t && !SPEECH.has(near(i, 1))) out.push({ kind: 'cue', group: 'people', text: `${cueName(t)} tanpa dialog.`, para: i, key: `cue:${p.id}` });
    if ((p.type === 'dialogue' || p.type === 'parenthetical') && t) {
      const prev = near(i, -1);
      if (prev !== 'character' && !SPEECH.has(prev)) out.push({ kind: 'orphan', group: 'people', text: `Dialog tanpa nama tokoh: “${clip(t, 40)}”`, para: i, key: `orphan:${p.id}` });
    }
    if (p.type === 'parenthetical' && t && !/^\(.*\)$/s.test(t)) out.push({ kind: 'parens', group: 'format', text: `Parenthetical tanpa tanda kurung lengkap: “${clip(t, 40)}”`, para: i, key: `parens:${p.id}`, fix: replaced([i], (x) => `(${x.trim().replace(/^\(|\)$/g, '')})`), fixLabel: 'Lengkapi kurung' });
    if ((p.type === 'action' || p.type === 'general') && t === t.toUpperCase()) {
      const as = /^(INT|EXT|EKST)\.[\s/]*\S/.test(t) ? 'scene' : /^[\p{L}\s]{2,30}\s(TO|KE):$/u.test(t) ? 'transition' : '';
      if (as) out.push({ kind: 'element', group: 'format', text: `“${clip(t)}” tampak seperti ${as === 'scene' ? 'scene heading' : 'transition'}, tetapi tertulis sebagai ${p.type === 'action' ? 'action' : 'general'}.`, para: i, key: `element:${p.id}`, fix: { do: 'type', ids: [p.id], type: as }, fixLabel: `Jadikan ${as === 'scene' ? 'scene heading' : 'transition'}` });
    }
  });
  if (blank.length) out.push({ kind: 'blank', group: 'format', text: `${blank.length} baris kosong di antara teks. Jarak antarbaris sudah diatur sendiri oleh Kinotura, jadi baris kosong menambah panjang halaman.`, para: blank[0], key: 'blank', fix: { do: 'remove', ids: blank.map((i) => ps[i].id) }, fixLabel: 'Hapus baris kosong' });

  const skip = new Set(o.ignored);
  return skip.size ? out.filter((x) => !skip.has(x.key)) : out;
}
