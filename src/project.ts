// The Kinotura project file (.kinotura): everything the app knows about a script in one file, including what .fdx
// cannot hold (notes, Story Map, beats, comments, schedule, who got which PDF). JSON, so it can be read without the
// app. Also holds a whole library ("Cadangkan semua").

import { BASE } from './model/elements';
import { newId, type Paragraph, type Run, type Script } from './model/types';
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
  const scripts = recs.map(({ backup: _backup, ...r }) => r); // when it was backed up is this device's business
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
  people: 'object',
  setups: 'array',
  comments: 'array',
  bookmarks: 'array',
  highlight: 'boolean',
  writing: 'object',
  fdxShell: 'string',
};

/** Text fields the screens read without asking. */
const MUST: Record<string, string[]> = { notes: ['title', 'text'], beats: ['title'], setups: ['title'], comments: ['para', 'text'], bookmarks: ['para'] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const fits = (v: unknown, k: Kind) => (k === 'array' ? Array.isArray(v) : k === 'object' ? isObject(v) : typeof v === k);

function readParagraph(v: unknown, seen: Set<string>): Paragraph | null {
  if (!isObject(v) || !Array.isArray(v.runs)) return null;
  const runs = v.runs.filter((r): r is Record<string, unknown> => isObject(r) && typeof r.text === 'string') as unknown as Run[];
  const known = typeof v.type === 'string' && Object.hasOwn(BASE, v.type);
  let id = typeof v.id === 'string' && v.id ? v.id : newId();
  if (seen.has(id)) id = newId();
  seen.add(id);
  return { ...(v as unknown as Paragraph), id, type: known ? (v.type as Paragraph['type']) : 'general', runs };
}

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
  if (out.comments) out.comments = (out.comments as Record<string, unknown>[]).map((c) => ({ ...c, at: typeof c.at === 'number' ? c.at : 0, ...(c.replies === undefined ? {} : { replies: (Array.isArray(c.replies) ? c.replies : []).filter((r) => isObject(r) && typeof r.id === 'string' && typeof r.text === 'string') }) }));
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
  const seen = new Set<string>();
  out.paragraphs = v.paragraphs.map((p) => readParagraph(p, seen)).filter((p) => p !== null);
  out.title = typeof v.title === 'string' ? v.title : '';
  return out as unknown as Script;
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
      ...(Array.isArray(r.shares) ? { shares: r.shares.filter(isObject) as unknown as StoredScript['shares'] } : {}),
      ...(typeof r.folder === 'string' && r.folder ? { folder: r.folder } : {}),
    };
  });
  if (!recs.length) throw new ProjectError('File ini tidak berisi naskah.');
  return recs;
}

/** How a script from a file relates to the one with the same id on this device. */
export function compareWithLocal(file: StoredScript, local: StoredScript | undefined): 'new' | 'same' | 'file-newer' | 'local-newer' {
  if (!local) return 'new';
  if (file.updatedAt === local.updatedAt) return 'same';
  return file.updatedAt > local.updatedAt ? 'file-newer' : 'local-newer';
}

const DAY = 24 * 60 * 60 * 1000;
/** Is it time to remind the writer? Only for work worth losing sleep over, and never the same week twice. */
export function backupState(rec: Pick<StoredScript, 'backup' | 'updatedAt'>, pages: number, now = Date.now()): 'fresh' | 'changed' | 'due' | 'never' {
  if (!rec.backup) return pages >= 5 ? 'due' : 'never';
  if (rec.updatedAt <= rec.backup.updatedAt) return 'fresh';
  return now - rec.backup.at > 7 * DAY ? 'due' : 'changed';
}
