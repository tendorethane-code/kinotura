// What was typed in the last moment before the page closed (Safari ends a page before storing is over).
import { describe, expect, it } from 'vitest';
import { keepLastWords, readLastWords, restoreLastWords } from '../src/lastwords';
import type { StoredScript } from '../src/storage/db';

class Store {
  m = new Map<string, string>();
  limit = Infinity;
  get length() {
    return this.m.size;
  }
  key = (i: number) => [...this.m.keys()][i] ?? null;
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => {
    if (v.length > this.limit) throw new Error('penuh');
    this.m.set(k, v);
  };
  removeItem = (k: string) => void this.m.delete(k);
  clear = () => this.m.clear();
}
const rec = (id: string, updatedAt: number, text: string) => ({ id, title: id, updatedAt, script: { paragraphs: [{ id: 'p', type: 'action', runs: [{ text }] }] } }) as unknown as StoredScript;
/** The note of a page that is gone: this page would skip its own. */
const old = (s: Store, list: unknown, name = 'lain') => s.setItem(`kinotura:titipan:${name}`, typeof list === 'string' ? list : JSON.stringify(list));

const world = (stored: StoredScript[]) => {
  const db = new Map(stored.map((r) => [r.id, r]));
  const seen = new Map<string, number>();
  const history: StoredScript[] = [];
  const get = async (id: string) => db.get(id);
  const put = async (r: StoredScript) => {
    const was = db.get(r.id);
    if (was && was.updatedAt !== seen.get(r.id)) history.push(was);
    db.set(r.id, r);
  };
  const keep = async (r: StoredScript) => void history.push(r);
  return { db, history, run: (s: Store, p = put) => restoreLastWords(get, (r) => void seen.set(r.id, r.updatedAt), p, keep, s as unknown as Storage) };
};

describe('last words', () => {
  it('come back when storing was cut off, and the note is thrown away', async () => {
    const s = new Store();
    const w = world([rec('a', 1, 'lama')]);
    old(s, [{ rec: rec('a', 5, 'lama dan baru'), base: 1 }]);
    expect(await w.run(s)).toEqual(['a']);
    expect(w.db.get('a')!.updatedAt).toBe(5);
    expect(w.history).toEqual([]);
    expect(s.length).toBe(0);
  });
  it('change nothing when they were stored after all', async () => {
    const s = new Store();
    const w = world([rec('a', 5, 'x')]);
    old(s, [{ rec: rec('a', 5, 'x'), base: 1 }]);
    expect(await w.run(s)).toEqual([]);
    expect(w.history).toEqual([]);
    expect(s.length).toBe(0);
  });
  it('never lose what another tab stored, whichever is newer', async () => {
    for (const other of [3, 9]) {
      const s = new Store();
      const w = world([rec('a', other, 'tab lain')]);
      old(s, [{ rec: rec('a', 5, 'tab ini'), base: 1 }]);
      await w.run(s);
      const texts = [w.db.get('a')!, ...w.history].map((r) => r.updatedAt).sort();
      expect(texts).toEqual([5, other].sort());
      expect(w.db.get('a')!.updatedAt).toBe(Math.max(5, other));
    }
  });
  it('a script that was never stored, two pages at once, and damaged notes', async () => {
    const s = new Store();
    const w = world([]);
    old(s, [{ rec: rec('baru', 2, 'x') }], '1');
    old(s, [{ rec: rec('b', 3, 'y') }], '2');
    old(s, '[{"rec":{"id":"c","upda', '3');
    old(s, [{ rec: { id: 'd' } }, null, 4], '4');
    expect((await w.run(s)).sort()).toEqual(['b', 'baru']);
    expect(s.length).toBe(0);
  });
  it('the note stays when storing fails', async () => {
    const s = new Store();
    const w = world([]);
    old(s, [{ rec: rec('a', 2, 'x') }]);
    await w.run(s, async () => Promise.reject(new Error('penuh')));
    expect(s.length).toBe(1);
  });
  it('a page writes one note, takes it back, and does not stumble over a full device', () => {
    const s = new Store();
    const st = s as unknown as Storage;
    expect(keepLastWords([{ rec: rec('a', 1, 'x') }], st)).toBe(true);
    expect(keepLastWords([{ rec: rec('a', 2, 'xy') }], st)).toBe(true);
    expect(s.length).toBe(1);
    expect(readLastWords(st)).toEqual([]); // its own
    expect(keepLastWords([], st)).toBe(true);
    expect(s.length).toBe(0);
    s.limit = 3;
    expect(keepLastWords([{ rec: rec('a', 1, 'x') }], st)).toBe(false);
  });
});
