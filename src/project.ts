// The Kinotura project file (.kinotura): everything the app knows about a script in one file, including what .fdx
// cannot hold (notes, Story Map, beats, comments, schedule, who got which PDF). JSON, so it can be read without the
// app. Also holds a whole library ("Cadangkan semua").

import { locate } from './model/anchor';
import { BASE } from './model/elements';
import { readMind } from './model/mind';
import { newId, paragraphText, type CallSheet, type Paragraph, type Production, type Run, type Script } from './model/types';
import type { StoredScript } from './storage/db';

/** Raised when an older Kinotura could not read the file correctly. */
export const PROJECT_VERSION = 1;

interface ProjectFile {
  kinotura: number;
  savedAt: string;
  scripts: StoredScript[];
}

export class ProjectError extends Error {}

export function serializeProject(recs: StoredScript[], now = new Date()): string {
  const scripts = recs.map(({ backup: _backup, exports: _exports, drive: _drive, ...r }) => r); // when it was backed up is this device's business
  return JSON.stringify({ kinotura: PROJECT_VERSION, savedAt: now.toISOString(), scripts } satisfies ProjectFile);
}

type Kind = 'string' | 'object' | 'array' | 'boolean';
/** Every field of Script: adding one without deciding here is a compile error, so none is lost on the way. */
const FIELDS: Record<keyof Script, Kind> = {
  title: 'string',
  format: 'string',
  paragraphs: 'array',
  titlePage: 'object',
  elementOverrides: 'object',
  print: 'object',
  revisionMode: 'object',
  contentTail: 'array',
  notes: 'array',
  structure: 'object',
  beats: 'array',
  plots: 'array',
  mind: 'object',
  timeline: 'object',
  production: 'object',
  track: 'object',
  people: 'object',
  setups: 'array',
  comments: 'array',
  gone: 'object',
  healthOk: 'array',
  scraps: 'array',
  bookmarks: 'array',
  highlight: 'boolean',
  writing: 'object',
  fdxShell: 'string',
};

/** Text fields the screens read without asking. */
const MUST: Record<string, string[]> = { notes: ['title', 'text'], beats: ['title'], plots: ['name'], setups: ['title'], comments: ['para', 'text'], bookmarks: ['para'] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const fits = (v: unknown, k: Kind) => (k === 'array' ? Array.isArray(v) : k === 'object' ? isObject(v) : typeof v === k);

function readParagraph(v: unknown, seen: Map<string, Paragraph[]>): Paragraph | null {
  if (!isObject(v) || !Array.isArray(v.runs)) return null;
  const runs = v.runs.filter((r): r is Record<string, unknown> => isObject(r) && typeof r.text === 'string') as unknown as Run[];
  const known = typeof v.type === 'string' && Object.hasOwn(BASE, v.type);
  const was = typeof v.id === 'string' && v.id ? v.id : newId();
  const twins = seen.get(was) ?? [];
  const p: Paragraph = { ...(v as unknown as Paragraph), id: twins.length ? newId() : was, type: known ? (v.type as Paragraph['type']) : 'general', runs };
  // Data of later features inside a paragraph: whole or not at all.
  const isRuns = (x: unknown) => Array.isArray(x) && x.every((r) => isObject(r) && typeof r.text === 'string');
  if (p.pages !== undefined && !(Array.isArray(p.pages) && p.pages.every((m) => isObject(m) && typeof m.label === 'string' && (m.at === undefined || isSpan(m.at))))) delete p.pages;
  if (p.alts !== undefined && !(isObject(p.alts) && Array.isArray(p.alts.list) && p.alts.list.every(isRuns) && Number.isInteger(p.alts.at) && p.alts.at >= 0 && p.alts.at < p.alts.list.length)) delete p.alts;
  if (p.omitted !== undefined) {
    const kept = Array.isArray(p.omitted) ? readParagraphs(p.omitted) : [];
    if (kept.length) p.omitted = kept;
    else delete p.omitted;
  }
  seen.set(was, [...twins, p]);
  return p;
}

const readParagraphs = (v: unknown[]): Paragraph[] => {
  const seen = new Map<string, Paragraph[]>();
  return v.map((p) => readParagraph(p, seen)).filter((p) => p !== null);
};

/**
 * Two paragraphs had the same id: whatever pointed at it may mean either of them. A comment goes to the one that has
 * its words; any other link is taken off. Having no place is better than quietly standing at the wrong one.
 */
function clearTwins(s: Script, seen: Map<string, Paragraph[]>): void {
  const twins = new Map([...seen].filter(([, list]) => list.length > 1));
  if (!twins.size) return;
  const keep = (id: string | undefined) => (id !== undefined && twins.has(id) ? undefined : id);
  s.comments = s.comments?.map((c) => {
    const list = twins.get(c.para);
    if (!list) return c;
    const fit = c.quote ? list.filter((p) => typeof locate(paragraphText(p), c.span, c.quote) !== 'string') : [];
    return { ...c, para: fit.length === 1 ? fit[0].id : '' };
  });
  s.bookmarks = s.bookmarks?.map((b) => ({ ...b, para: keep(b.para) ?? '' }));
  s.beats = s.beats?.map((b) => (b.scenes ? { ...b, scenes: b.scenes.filter((id) => !twins.has(id)) } : b));
  if (s.mind) s.mind = { ...s.mind, cards: s.mind.cards.map(({ scene, ...c }) => (keep(scene) ? { ...c, scene } : c)) };
  s.setups = s.setups?.map(({ setup, payoff, ...x }) => ({ ...x, ...(keep(setup) ? { setup } : {}), ...(keep(payoff) ? { payoff } : {}) }));
}

const isSpan = (x: unknown) => isObject(x) && typeof x.from === 'number' && ['text', 'before', 'after'].every((k) => typeof x[k] === 'string');
const without = (o: Record<string, unknown>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

function readScript(v: unknown): Script {
  if (!isObject(v) || !Array.isArray(v.paragraphs)) throw new ProjectError('File ini rusak atau tidak lengkap: isi naskahnya tidak ditemukan.');
  const out: Record<string, unknown> = {};
  for (const [k, kind] of Object.entries(FIELDS)) if (v[k] !== undefined && fits(v[k], kind)) out[k] = v[k];
  // Lists of records: anything else in them would break the screens that show them.
  for (const [k, must] of Object.entries(MUST))
    if (out[k]) out[k] = (out[k] as unknown[]).filter((x): x is Record<string, unknown> => isObject(x) && typeof x.id === 'string').map((x) => ({ ...x, ...Object.fromEntries(must.map((f) => [f, typeof x[f] === 'string' ? x[f] : ''])) }));
  if (out.structure) {
    const parts = (out.structure as Record<string, unknown>).parts;
    if (Array.isArray(parts)) out.structure = { parts: parts.filter((x) => isObject(x) && typeof x.id === 'string' && typeof x.title === 'string' && (x.level === 'act' || x.level === 'seq')) };
    else delete out.structure;
  }
  if (out.comments) out.comments = (out.comments as Record<string, unknown>[]).map((c) => ({ ...(isSpan(c.span) ? c : without(c, 'span')), at: typeof c.at === 'number' ? c.at : 0, ...(c.replies === undefined ? {} : { replies: (Array.isArray(c.replies) ? c.replies : []).filter((r) => isObject(r) && typeof r.id === 'string' && typeof r.text === 'string') }) }));
  const count = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;
  for (const c of (out.comments ?? []) as Record<string, unknown>[]) for (const k of ['rev', 'textRev', 'doneRev']) if (!count(c[k])) delete c[k];
  if (out.gone) out.gone = Object.fromEntries(Object.entries(out.gone as object).filter(([, n]) => count(n)));
  if (out.scraps) out.scraps = (out.scraps as unknown[]).filter((x): x is Record<string, unknown> => isObject(x) && typeof x.id === 'string' && Array.isArray(x.paragraphs)).map((x) => ({ id: x.id, at: typeof x.at === 'number' ? x.at : 0, paragraphs: readParagraphs(x.paragraphs as unknown[]), ...(typeof x.scene === 'string' ? { scene: x.scene } : {}) })).filter((x) => x.paragraphs.length);
  if (out.healthOk) out.healthOk = (out.healthOk as unknown[]).filter((x) => typeof x === 'string');
  if (out.people) out.people = Object.fromEntries(Object.entries(out.people as object).filter(([, x]) => isObject(x)));
  // Lists inside those records too: a screen calls includes() or join() on them.
  for (const [rec, key] of [...((out.beats ?? []) as Record<string, unknown>[]).map((b) => [b, 'scenes'] as const), ...Object.values((out.people ?? {}) as Record<string, Record<string, unknown>>).map((x) => [x, 'traits'] as const)])
    if (rec[key] !== undefined && !(Array.isArray(rec[key]) && (rec[key] as unknown[]).every((x) => typeof x === 'string'))) delete rec[key];
  if (out.writing) {
    const w = out.writing as Record<string, unknown>;
    const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
    const days = isObject(w.days) ? Object.fromEntries(Object.entries(w.days).filter(([k, d]) => /^\d{4}-\d\d-\d\d$/.test(k) && isObject(d) && num(d.w) && num(d.m))) : {};
    const g = w.goal;
    out.writing = { days, ...(isObject(g) && (g.unit === 'words' || g.unit === 'minutes') && num(g.amount) && g.amount ? { goal: { unit: g.unit, amount: g.amount } } : {}) };
  }
  if (out.track) {
    const t = out.track as Record<string, unknown>;
    if (!Array.isArray(t.base)) delete out.track;
    else out.track = { at: typeof t.at === 'number' ? t.at : 0, ...(typeof t.by === 'string' ? { by: t.by } : {}), base: readParagraphs(t.base), ...(isObject(t.log) ? { log: Object.fromEntries(Object.entries(t.log).filter(([, x]) => isObject(x) && typeof x.at === 'number' && typeof x.of === 'string')) } : {}) };
  }
  if (out.timeline) {
    const { eras, scenes } = out.timeline as Record<string, unknown>;
    out.timeline = {
      ...(Array.isArray(eras) ? { eras: eras.filter((e) => isObject(e) && typeof e.id === 'string' && typeof e.name === 'string') } : {}),
      ...(isObject(scenes) ? { scenes: Object.fromEntries(Object.entries(scenes).filter(([, x]) => isObject(x)).map(([k, x]) => { const s = x as Record<string, unknown>; return [k, { ...(Number.isInteger(s.day) ? { day: s.day } : {}), ...(typeof s.era === 'string' ? { era: s.era } : {}) }]; })) } : {}),
    };
  }
  if (out.mind) {
    out.mind = readMind(out.mind);
    if (!out.mind) delete out.mind;
  }
  if (out.production) out.production = readProduction(out.production as Record<string, unknown>);
  const seen = new Map<string, Paragraph[]>();
  out.paragraphs = v.paragraphs.map((p) => readParagraph(p, seen)).filter((p) => p !== null);
  out.title = typeof v.title === 'string' ? v.title : '';
  const script = out as unknown as Script;
  clearTwins(script, seen);
  return script;
}

/** Everything the production screens count on is there and of the right kind; the rest is left out. */
function readProduction(v: Record<string, unknown>): Production {
  const str = (o: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.filter((k) => typeof o[k] === 'string' && o[k]).map((k) => [k, (o[k] as string).slice(0, 4000)]));
  const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
  const map = <T>(x: unknown, f: (r: Record<string, unknown>) => T): Record<string, T> => (isObject(x) ? Object.fromEntries(Object.entries(x).filter(([, r]) => isObject(r)).map(([k, r]) => [k, f(r as Record<string, unknown>)])) : {});
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((r): r is Record<string, unknown> => isObject(r) && typeof r.id === 'string') : []);
  const place = (r: Record<string, unknown>) => str(r, ['name', 'address', 'parking', 'hospital']);
  const whole = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
  const sheet = (r: Record<string, unknown>): CallSheet => {
    const sent = r.sent;
    return {
      ...str(r, ['call', 'wrap', 'weather', 'city', 'sunrise', 'sunset', 'notes']),
      ...(isObject(r.people) ? { people: map(r.people, (x) => str(x, ['pickup', 'makeup', 'set'])) } : {}),
      ...(isObject(r.depts) ? { depts: str(r.depts, Object.keys(r.depts)) } : {}),
      ...(isObject(r.place) ? { place: place(r.place) } : {}),
      ...(isObject(sent) && typeof sent.at === 'number' && typeof sent.plan === 'string' && typeof sent.script === 'string' ? { sent: { at: sent.at, plan: sent.plan, script: sent.script } } : {}),
    };
  };
  const shared = v.shared;
  return {
    ...(Array.isArray(v.tags) ? { tags: list(v.tags).filter((t) => typeof t.cat === 'string' && typeof t.name === 'string').map((t) => ({ id: t.id as string, cat: t.cat as string, name: t.name as string, scenes: strings(t.scenes) })) } : {}),
    ...(isObject(v.cast) ? { cast: map(v.cast, (r) => ({ ...(whole(r.no, 1, 9999) ? { no: r.no as number } : {}), ...str(r, ['actor', 'phone']) })) } : {}),
    ...(isObject(v.places) ? { places: map(v.places, place) } : {}),
    ...(isObject(v.scenes) ? { scenes: map(v.scenes, (r) => ({ ...str(r, ['note', 'seen']), ...(Array.isArray(r.add) ? { add: strings(r.add) } : {}), ...(Array.isArray(r.drop) ? { drop: strings(r.drop) } : {}) })) } : {}),
    ...(Array.isArray(v.days) ? { days: list(v.days).map((d) => ({ id: d.id as string, ...(typeof d.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.date) ? { date: d.date } : {}), scenes: strings(d.scenes), ...str(d, ['note']), ...(isObject(d.sheet) ? { sheet: sheet(d.sheet) } : {}) })) } : {}),
    ...(Array.isArray(v.off) ? { off: v.off.filter((x) => whole(x, 0, 6)) as number[] } : {}),
    ...(whole(v.perDay, 1, 400) ? { perDay: v.perDay as number } : {}),
    ...(Array.isArray(v.crew) ? { crew: list(v.crew).map((c) => ({ id: c.id as string, dept: '', name: '', ...str(c, ['dept', 'role', 'name', 'phone']) })) } : {}),
    ...str(v, ['company']),
    ...(isObject(shared) && typeof shared.at === 'number' && isObject(shared.plan) ? { shared: { at: shared.at, plan: str(shared.plan, Object.keys(shared.plan)) as Record<string, string> } } : {}),
  };
}

export const looksLikeProject = (name: string, text: string): boolean => /\.kinotura(\.json|\.txt)?$/i.test(name) || /^\s*\{\s*"kinotura"\s*:/.test(text);

/** Read a project file. Throws ProjectError with a message for the writer. */
export function parseProject(text: string): StoredScript[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ProjectError('File Kinotura ini tidak bisa dibaca. Mungkin unduhannya terputus; coba salin ulang filenya.');
  }
  if (!isObject(data) || typeof data.kinotura !== 'number' || !Array.isArray(data.scripts)) throw new ProjectError('Ini bukan file proyek Kinotura.');
  if (data.kinotura > PROJECT_VERSION) throw new ProjectError('File ini dibuat oleh Kinotura versi lebih baru. Perbarui Kinotura di perangkat ini, lalu buka lagi.');
  const recs = data.scripts.map((r): StoredScript => {
    if (!isObject(r)) throw new ProjectError('File ini rusak atau tidak lengkap.');
    const script = readScript(r.script);
    const title = typeof r.title === 'string' ? r.title : script.title;
    return {
      id: typeof r.id === 'string' && r.id ? r.id : newId(),
      title,
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
      script: { ...script, title },
      ...(isObject(r.edits) ? { edits: Object.fromEntries(Object.entries(r.edits).filter(([, n]) => typeof n === 'number' && Number.isInteger(n) && n > 0)) as Record<string, number> } : {}),
      ...(isObject(r.by) && typeof r.by.id === 'string' && typeof r.by.name === 'string' ? { by: { id: r.by.id, name: r.by.name.slice(0, 40) } } : {}),
      ...(Array.isArray(r.shares) ? { shares: r.shares.filter(isObject) as unknown as StoredScript['shares'] } : {}),
      ...(typeof r.folder === 'string' && r.folder ? { folder: r.folder } : {}),
      ...(Array.isArray(r.versions) ? { versions: r.versions.filter((x): x is Record<string, unknown> => isObject(x) && typeof x.at === 'number' && typeof x.name === 'string' && isObject(x.script) && Array.isArray(x.script.paragraphs)).map((x) => ({ at: x.at as number, name: x.name as string, script: readScript(x.script) })) } : {}),
    };
  });
  if (!recs.length) throw new ProjectError('File ini tidak berisi naskah.');
  return recs;
}

/** The same text for the same content, whatever the order of its fields. */
const sorted = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (isObject(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

/** How a script from a file relates to the one with the same id on this device. 'both' = each has changes the other lacks. */
export function compareWithLocal(file: StoredScript, local: StoredScript | undefined): 'new' | 'same' | 'differs' | 'file-newer' | 'local-newer' | 'both' {
  if (!local) return 'new';
  if (file.edits && local.edits) {
    const more = (a: Record<string, number>, b: Record<string, number>) => Object.entries(a).some(([k, n]) => n > (b[k] ?? 0));
    const ahead = more(file.edits, local.edits);
    const behind = more(local.edits, file.edits);
    if (ahead && behind) return sorted(file.script) === sorted(local.script) ? 'same' : 'both';
    if (ahead !== behind) return ahead ? 'file-newer' : 'local-newer';
    return sorted(file.script) === sorted(local.script) ? 'same' : 'differs';
  }
  // One of them comes from before the counting: only the clock is left. Equal times alone do not make them equal.
  if (file.updatedAt === local.updatedAt) return sorted(file.script) === sorted(local.script) ? 'same' : 'differs';
  return file.updatedAt > local.updatedAt ? 'file-newer' : 'local-newer';
}

/** The counts of a copy that holds, or has in its history, what both had. */
export const mergeEdits = (a: StoredScript['edits'], b: StoredScript['edits']): StoredScript['edits'] => {
  const out = { ...a };
  for (const [k, n] of Object.entries(b ?? {})) out[k] = Math.max(out[k] ?? 0, n);
  return Object.keys(out).length ? out : undefined;
};

const DAY = 24 * 60 * 60 * 1000;
/** Is it time to remind the writer? Only for work worth losing sleep over, and never the same week twice. */
export function backupState(rec: Pick<StoredScript, 'backup' | 'updatedAt'>, pages: number, now = Date.now()): 'fresh' | 'changed' | 'due' | 'never' {
  if (!rec.backup) return pages >= 5 ? 'due' : 'never';
  if (rec.updatedAt <= rec.backup.updatedAt) return 'fresh';
  return now - rec.backup.at > 7 * DAY ? 'due' : 'changed';
}
