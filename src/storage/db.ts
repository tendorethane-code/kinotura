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

export interface StoredScript {
  id: string;
  title: string;
  updatedAt: number;
  script: Script;
  shares?: ShareRecord[];
  /** Last time everything of this script left the device as a .kinotura file, and which state that was. */
  backup?: { at: number; updatedAt: number };
  /** Folder in Naskah saya; absent = no folder. */
  folder?: string;
}

interface Snapshot {
  id?: number;
  scriptId: string;
  at: number;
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

export async function putScript(rec: StoredScript): Promise<void> {
  const tx = (await db()).transaction('scripts', 'readwrite');
  await tx.store.put(rec);
  await tx.done;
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

/** Store a snapshot and keep only the newest SNAPSHOTS_KEPT for the script. */
export async function addSnapshot(scriptId: string, script: Script, at = Date.now()): Promise<void> {
  const d = await db();
  const tx = d.transaction('snapshots', 'readwrite');
  await tx.store.add({ scriptId, at, script });
  const keys = await tx.store.index('byScript').getAllKeys(scriptId);
  const excess = keys.length - SNAPSHOTS_KEPT;
  for (let i = 0; i < excess; i++) await tx.store.delete(keys[i]);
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
