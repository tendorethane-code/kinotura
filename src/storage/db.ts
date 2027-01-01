import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Script } from '../model/types';

// Local storage of scripts in IndexedDB. A save resolves only after the transaction has committed,
// so the UI never says "Tersimpan" for data that is not on disk yet.

export interface ShareRecord {
  /** Recipient name ('' when none was given). */
  to: string;
  at: string;
  /** Watermark text ('' when none). */
  watermark: string;
  /** Hidden trace code of that PDF (src/pdf/protect.ts). */
  code?: string;
  level?: 'basic' | 'protected' | 'max';
}

export type ExportKind = 'pdf' | 'fdx' | 'fountain' | 'kinotura' | 'doc';

export interface StoredScript {
  id: string;
  title: string;
  updatedAt: number;
  script: Script;
  shares?: ShareRecord[];
  /** Last time everything of this script left the device as a .kinotura file, and which state that was. */
  backup?: { at: number; updatedAt: number };
  /** How often it was saved on each device (src/device.ts), and the last one that did. */
  edits?: Record<string, number>;
  by?: { id: string; name: string };
  /** When it last left as a file of each kind, and how its text read then. This device's business only. */
  exports?: Partial<Record<ExportKind, { at: number; text: string }>>;
  /** Its file in Google Drive, and what had been sent when they were last the same (src/model/sync.ts). */
  drive?: { fileId: string; sum: string; edits?: Record<string, number> };
  /** Folder in Naskah saya; absent = no folder. */
  folder?: string;
  /** Only in a project file: the versions with a name. On the device they are in the history. */
  versions?: { at: number; name: string; script: Script }[];
}

export interface Snapshot {
  id?: number;
  scriptId: string;
  at: number;
  /** Given by the writer; a named version is never thrown away by itself. */
  name?: string;
  script: Script;
}

interface KinoturaDB extends DBSchema {
  scripts: { key: string; value: StoredScript; indexes: { byUpdated: number } };
  snapshots: { key: number; value: Snapshot; indexes: { byScript: string } };
}

export const SNAPSHOT_EVERY_MS = 5 * 60 * 1000;
export const SNAPSHOTS_KEPT = 30;

let dbp: Promise<IDBPDatabase<KinoturaDB>> | undefined;

function db(): Promise<IDBPDatabase<KinoturaDB>> {
  dbp ??= openDB<KinoturaDB>('kinotura', 1, {
    upgrade(d) {
      const s = d.createObjectStore('scripts', { keyPath: 'id' });
      s.createIndex('byUpdated', 'updatedAt');
      const snap = d.createObjectStore('snapshots', { keyPath: 'id', autoIncrement: true });
      snap.createIndex('byScript', 'scriptId');
    },
  });
  return dbp;
}

export async function listScripts(): Promise<StoredScript[]> {
  const all = await (await db()).getAll('scripts');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getScript(id: string): Promise<StoredScript | undefined> {
  return (await db()).get('scripts', id);
}

/** updatedAt of each script as this tab last read or wrote it. */
const known = new Map<string, number>();
/** This tab goes on from the stored state with this time. */
export const seenScript = (rec: Pick<StoredScript, 'id' | 'updatedAt'>): void => void known.set(rec.id, rec.updatedAt);

/**
 * Store a script. If another tab stored a version this one has never seen, that version goes to the history first, in the
 * same transaction: two tabs saving in the same instant cannot lose either. Returns true when that happened.
 */
export async function putScript(rec: StoredScript): Promise<boolean> {
  const tx = (await db()).transaction(['scripts', 'snapshots'], 'readwrite');
  const store = tx.objectStore('scripts');
  const base = known.get(rec.id);
  const at = rec.updatedAt; // the record may go on changing while this waits
  let other = false;
  if (base !== undefined) {
    // Only the keys: reading the stored script itself at every save would cost time for nothing.
    for (let c = await store.index('byUpdated').openKeyCursor(); c; c = await c.continue())
      if (c.primaryKey === rec.id) {
        other = c.key !== base && c.key !== at;
        break;
      }
  }
  const before = other ? await store.get(rec.id) : undefined;
  if (before) await tx.objectStore('snapshots').add({ scriptId: rec.id, at: before.updatedAt, script: before.script });
  await store.put(rec);
  await tx.done;
  known.set(rec.id, at);
  return !!before;
}

/** Change a stored script, reading and writing in one transaction: nothing another tab stores in between is undone. */
export async function changeScript(id: string, change: (rec: StoredScript) => void): Promise<boolean> {
  const tx = (await db()).transaction('scripts', 'readwrite');
  const rec = await tx.store.get(id);
  if (rec) {
    change(rec);
    await tx.store.put(rec);
  }
  await tx.done;
  if (rec && known.has(id)) known.set(id, rec.updatedAt);
  return !!rec;
}

export async function deleteScript(id: string): Promise<void> {
  const d = await db();
  const tx = d.transaction(['scripts', 'snapshots'], 'readwrite');
  await tx.objectStore('scripts').delete(id);
  const idx = tx.objectStore('snapshots').index('byScript');
  for (let c = await idx.openCursor(id); c; c = await c.continue()) await c.delete();
  await tx.done;
}

/** Store a snapshot and keep only the newest SNAPSHOTS_KEPT for the script, besides those with a name. */
export async function addSnapshot(scriptId: string, script: Script, at = Date.now(), name?: string): Promise<void> {
  const d = await db();
  const tx = d.transaction('snapshots', 'readwrite');
  await tx.store.add({ scriptId, at, script, ...(name ? { name } : {}) });
  const index = tx.store.index('byScript');
  // Most often there is nothing to throw away: then the versions themselves need not be read.
  if (!name && (await index.count(scriptId)) > SNAPSHOTS_KEPT) {
    const old: { key: number; at: number }[] = [];
    for (let c = await index.openCursor(scriptId); c; c = await c.continue()) if (!c.value.name) old.push({ key: c.primaryKey, at: c.value.at });
    old.sort((a, b) => b.at - a.at);
    for (const x of old.slice(SNAPSHOTS_KEPT)) await tx.store.delete(x.key);
  }
  await tx.done;
}

/** Give a version a name, or take it away ('' = it may be thrown away again when it gets old). */
export async function nameSnapshot(id: number, name: string): Promise<void> {
  const tx = (await db()).transaction('snapshots', 'readwrite');
  const s = await tx.store.get(id);
  if (s) {
    if (name) s.name = name;
    else delete s.name;
    await tx.store.put(s);
  }
  await tx.done;
}

export async function listSnapshots(scriptId: string): Promise<Snapshot[]> {
  const all = await (await db()).getAllFromIndex('snapshots', 'byScript', scriptId);
  return all.sort((a, b) => b.at - a.at);
}

/** Ask the browser not to evict our data. Returns whether storage is persistent. */
export async function requestPersistence(): Promise<boolean | 'unsupported'> {
  if (!navigator.storage?.persist) return 'unsupported';
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
