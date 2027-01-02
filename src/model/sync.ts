// Keeping the scripts of several devices the same through one folder of files. Knows nothing of Google: it talks to a
// place that can list, read, create and replace files. Rule above all: no words are ever lost. When two devices changed
// the same script, one version stays in front and the other goes to the history on both, with a name.

import { compareWithLocal, mergeEdits, parseProject, serializeProject } from '../project';
import type { StoredScript } from '../storage/db';
import { mergeComments } from './merge';
import type { Script } from './types';

export interface RemoteFile {
  fileId: string;
  /** StoredScript.id */
  script: string;
  /** Changes whenever the contents do. */
  sum: string;
  created: string;
}
export interface RemoteStore {
  list(): Promise<RemoteFile[]>;
  read(fileId: string): Promise<string>;
  create(script: string, name: string, text: string): Promise<RemoteFile>;
  /** Null when the file is no longer as `sum` says: somebody was faster. */
  replace(fileId: string, sum: string, name: string, text: string): Promise<RemoteFile | null>;
  remove(fileId: string): Promise<void>;
}
export interface LocalStore {
  list(): Promise<StoredScript[]>;
  /** Store `next` if the script is still as `was` (undefined = not there). False when it changed in the meantime. */
  swap(was: StoredScript | undefined, next: StoredScript): Promise<boolean>;
  snapshot(id: string, script: Script, at: number, name: string): Promise<void>;
  /** Count a change by this device. */
  touch(rec: StoredScript): void;
  /** Scripts that were deleted on this device. */
  gone(): Set<string>;
}

export interface SyncResult {
  up: number;
  down: number;
  /** Titles of scripts that were changed on two devices, with the name of the other. */
  both: { title: string; from: string }[];
  /** Scripts whose file somebody took out of the folder: kept here, not sent again by themselves. */
  lost: string[];
  /** Scripts whose own file was refused (an error with `onlyThis`). The others went on. */
  failed: { title: string; why: string }[];
  /** Something moved while this ran: do it again soon. */
  again: boolean;
}

const sameEdits = (a: StoredScript['edits'] = {}, b: StoredScript['edits'] = {}) => Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
export const fileName = (title: string): string => `${(title.trim() || 'Tanpa judul').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 100)}.kinotura`;
const textOf = (rec: StoredScript) => serializeProject([rec]);

export async function syncAll(local: LocalStore, remote: RemoteStore): Promise<SyncResult> {
  const out: SyncResult = { up: 0, down: 0, both: [], lost: [], failed: [], again: false };
  const gone = local.gone();
  const files = new Map<string, RemoteFile[]>();
  for (const f of (await remote.list()).sort((a, b) => a.created.localeCompare(b.created) || a.fileId.localeCompare(b.fileId))) files.set(f.script, [...(files.get(f.script) ?? []), f]);
  const mine = new Map((await local.list()).map((r) => [r.id, r]));

  const link = async (rec: StoredScript, f: RemoteFile) => {
    // Only what was sent counts as sent: a word typed meanwhile stays unsent.
    if (!(await local.swap(rec, { ...rec, drive: { fileId: f.fileId, sum: f.sum, edits: rec.edits } }))) out.again = true;
  };
  const send = async (rec: StoredScript, f?: RemoteFile) => {
    const text = textOf(rec);
    const done = f ? await remote.replace(f.fileId, f.sum, fileName(rec.title), text) : await remote.create(rec.id, fileName(rec.title), text);
    if (!done) {
      out.again = true;
      return;
    }
    out.up++;
    await link(rec, done);
  };

  for (const id of new Set([...mine.keys(), ...files.keys()])) {
    try {
      await one(id);
    } catch (e) {
      // One bad file must never keep the other scripts from being sent.
      if (!(e as { onlyThis?: boolean }).onlyThis) throw e;
      out.failed.push({ title: mine.get(id)?.title ?? id, why: (e as Error).message });
    }
  }
  return out;

  async function one(id: string): Promise<void> {
    let rec = mine.get(id);
    const [f, ...extra] = files.get(id) ?? [];
    if (!rec) {
      if (!f || gone.has(id)) return;
      const theirs = read(await remote.read(f.fileId), id);
      if (!theirs) return;
      const next = { ...theirs, drive: { fileId: f.fileId, sum: f.sum, edits: theirs.edits } };
      if (await local.swap(undefined, next)) {
        out.down++;
        rec = next;
      } else out.again = true;
      if (!rec) return;
    } else if (!f) {
      if (rec.drive) out.lost.push(rec.title);
      else await send(rec);
      return;
    } else {
      const theirsNew = rec.drive?.sum !== f.sum;
      const mineNew = !rec.drive || !sameEdits(rec.edits, rec.drive.edits);
      if (theirsNew) rec = (await take(rec, f, true)) ?? rec;
      else if (mineNew) await send(rec, f);
    }
    // Two devices sent the script for the first time at the same moment: the older file stays, the other goes in it.
    for (const x of extra) {
      const now = (await local.list()).find((r) => r.id === id);
      if (!now) break;
      const merged = await take(now, x, false);
      if (merged) await remote.remove(x.fileId);
    }
  }

  /** Bring the contents of a file into the local script. `main`: it is the script's own file, and gets the result. */
  async function take(rec: StoredScript, f: RemoteFile, main: boolean): Promise<StoredScript | null> {
    const theirs = read(await remote.read(f.fileId), rec.id);
    if (!theirs) return null;
    const how = compareWithLocal(theirs, rec);
    const from = theirs.by?.name ?? 'perangkat lain';
    if (how === 'same') {
      if (!main) return rec;
      await link({ ...rec, edits: mergeEdits(rec.edits, theirs.edits) }, f);
      return rec;
    }
    if (how === 'local-newer') {
      if (main) await send(rec, f);
      else out.again = true;
      return rec;
    }
    if (how === 'file-newer') {
      const next: StoredScript = { ...theirs, ...own(rec), drive: main ? { fileId: f.fileId, sum: f.sum, edits: theirs.edits } : rec.drive };
      if (!(await local.swap(rec, next))) {
        out.again = true;
        return null;
      }
      // Its words are in `next` already; the version of before is only a convenience, without a name.
      await local.snapshot(rec.id, rec.script, rec.updatedAt, '');
      out.down++;
      if (!main) out.again = true;
      return next;
    }
    // Both were changed: ours stays in front, theirs goes to the history, and that is a new state of its own.
    const notes = mergeComments(rec.script, theirs.script);
    const next: StoredScript = { ...rec, script: { ...rec.script, comments: notes.comments, gone: notes.gone }, edits: mergeEdits(rec.edits, theirs.edits) };
    await local.snapshot(rec.id, theirs.script, theirs.updatedAt, `Versi dari ${from}`);
    local.touch(next);
    if (!(await local.swap(rec, next))) {
      out.again = true;
      return null;
    }
    out.both.push({ title: rec.title, from });
    if (main) await send(next, f);
    else out.again = true;
    return next;
  }
}

/** What belongs to this device and not to the script. */
const own = (r: StoredScript): Partial<StoredScript> => ({ ...(r.backup ? { backup: r.backup } : {}), ...(r.exports ? { exports: r.exports } : {}) });

function read(text: string, id: string): StoredScript | null {
  try {
    return parseProject(text).find((r) => r.id === id) ?? null;
  } catch {
    // Damaged, or from a newer Kinotura: left alone.
    return null;
  }
}
