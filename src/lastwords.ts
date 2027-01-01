// The last words before a page closes. Storing a script takes a few steps, and Safari ends a page that is closed or
// reloaded before the last of them: what was typed in the second before was gone. So whatever is not stored yet when the
// page goes away is also put down in one step that cannot be cut off, and picked up at the next start.

import type { StoredScript } from './storage/db';

const PREFIX = 'kinotura:titipan:';
/** One place per page: two tabs closing together must not overwrite each other. */
const mine = `${PREFIX}${Math.random().toString(36).slice(2)}`;

export interface LastWords {
  rec: StoredScript;
  /** The stored state this page went on from (updatedAt): what another tab stored since then goes to the history. */
  base?: number;
}

/** Called when the page goes away or to the background, with everything not stored yet (nothing = forget the old note). */
export function keepLastWords(list: LastWords[], store: Storage = localStorage): boolean {
  try {
    if (list.length) store.setItem(mine, JSON.stringify(list));
    else store.removeItem(mine);
    return true;
  } catch {
    return false; // full: the normal way of saving is still under way
  }
}

/** What earlier pages could not store any more, oldest first. */
export function readLastWords(store: Storage = localStorage): { key: string; list: LastWords[] }[] {
  const out: { key: string; list: LastWords[] }[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key?.startsWith(PREFIX) || key === mine) continue;
    let list: LastWords[] = [];
    try {
      const v: unknown = JSON.parse(store.getItem(key) ?? '');
      if (Array.isArray(v)) list = (v as LastWords[]).filter((x) => typeof x?.rec?.id === 'string' && Array.isArray(x.rec.script?.paragraphs) && typeof x.rec.updatedAt === 'number');
    } catch {
      // cut off or not ours: nothing to save
    }
    out.push({ key, list });
  }
  return out.sort((a, b) => (a.list[0]?.rec.updatedAt ?? 0) - (b.list[0]?.rec.updatedAt ?? 0));
}

/**
 * Put back what is newer than the stored script. `put` stores one (and keeps an unseen version of another tab), `seen`
 * tells it what the record goes on from. When another tab has stored something newer that cannot know these words, they
 * go to the history (`keep`). A note is thrown away only when its records are stored. Returns the titles put back.
 */
export async function restoreLastWords(
  get: (id: string) => Promise<StoredScript | undefined>,
  seen: (r: { id: string; updatedAt: number }) => void,
  put: (rec: StoredScript) => Promise<unknown>,
  keep: (rec: StoredScript) => Promise<unknown>,
  store: Storage = localStorage,
): Promise<string[]> {
  const back: string[] = [];
  for (const { key, list } of readLastWords(store)) {
    let done = true;
    for (const { rec, base } of list) {
      try {
        const now = await get(rec.id);
        if (now?.updatedAt === rec.updatedAt) continue;
        if (now && now.updatedAt > rec.updatedAt) {
          await keep(rec);
          continue;
        }
        if (now) seen({ id: rec.id, updatedAt: base ?? now.updatedAt });
        await put(rec);
        back.push(rec.title);
      } catch {
        done = false;
      }
    }
    if (done) store.removeItem(key);
  }
  return back;
}
