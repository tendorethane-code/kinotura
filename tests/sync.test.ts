// Several devices, one folder, and everything in the wrong order: no words may be lost, and all must end up the same.

import { describe, expect, it } from 'vitest';
import { syncAll, type LocalStore, type RemoteFile, type RemoteStore } from '../src/model/sync';
import { makeParagraph, paragraphText, type Script } from '../src/model/types';
import type { StoredScript } from '../src/storage/db';

const clone = <T>(x: T): T => structuredClone(x);
const words = (s: Script) => s.paragraphs.map(paragraphText).join(' ');

class Folder implements RemoteStore {
  files = new Map<string, RemoteFile & { text: string }>();
  n = 0;
  /** Called before every step: lets something else happen in between, or fail. */
  hook: () => void | Promise<void> = () => {};
  async list() {
    await this.hook();
    return [...this.files.values()].map(({ text: _, ...f }) => f);
  }
  async read(id: string) {
    await this.hook();
    const f = this.files.get(id);
    if (!f) throw new Error('404');
    return f.text;
  }
  async create(script: string, _name: string, text: string) {
    await this.hook();
    const f = { fileId: `f${++this.n}`, script, sum: `s${++this.n}`, created: String(this.n).padStart(6, '0'), text };
    this.files.set(f.fileId, f);
    return f;
  }
  async replace(id: string, sum: string, _name: string, text: string) {
    await this.hook();
    const f = this.files.get(id);
    if (!f || f.sum !== sum) return null;
    const next = { ...f, sum: `s${++this.n}`, text };
    this.files.set(id, next);
    return next;
  }
  async remove(id: string) {
    await this.hook();
    this.files.delete(id);
  }
}

class Device implements LocalStore {
  recs = new Map<string, StoredScript>();
  history: { id: string; text: string; name: string }[] = [];
  deleted = new Set<string>();
  constructor(
    readonly name: string,
    public clock = 0,
  ) {}
  async list() {
    return [...this.recs.values()].map(clone);
  }
  async swap(was: StoredScript | undefined, next: StoredScript) {
    const now = this.recs.get(next.id);
    if (now?.updatedAt !== was?.updatedAt || JSON.stringify(now?.edits) !== JSON.stringify(was?.edits)) return false;
    this.recs.set(next.id, clone(next));
    return true;
  }
  async snapshot(id: string, script: Script, _at: number, name: string) {
    this.history.push({ id, text: words(script), name });
  }
  touch(rec: StoredScript) {
    rec.updatedAt = ++this.clock;
    rec.edits = { ...rec.edits, [this.name]: (rec.edits?.[this.name] ?? 0) + 1 };
    rec.by = { id: this.name, name: this.name };
  }
  gone() {
    return this.deleted;
  }
  add(id: string, text: string) {
    const rec: StoredScript = { id, title: id, updatedAt: 0, script: { title: id, paragraphs: [makeParagraph('action', text)] } };
    this.touch(rec);
    this.recs.set(id, rec);
  }
  type(id: string, text: string) {
    const rec = clone(this.recs.get(id)!);
    rec.script.paragraphs.push(makeParagraph('action', text));
    this.touch(rec);
    this.recs.set(id, rec);
  }
  text(id: string) {
    return words(this.recs.get(id)!.script);
  }
  all() {
    return [...[...this.recs.values()].map((r) => words(r.script)), ...this.history.map((h) => h.text)].join(' ');
  }
}

describe('sync', () => {
  it('sends, fetches, and does nothing when nothing changed', async () => {
    const [f, a, b] = [new Folder(), new Device('A'), new Device('B')];
    a.add('x', 'satu');
    expect(await syncAll(a, f)).toMatchObject({ up: 1, down: 0 });
    expect(await syncAll(b, f)).toMatchObject({ up: 0, down: 1 });
    expect(b.text('x')).toBe('satu');
    for (const d of [a, b]) expect(await syncAll(d, f)).toEqual({ up: 0, down: 0, both: [], lost: [], failed: [], again: false });
    b.type('x', 'dua');
    await syncAll(b, f);
    expect(await syncAll(a, f)).toMatchObject({ up: 0, down: 1, both: [] });
    expect(a.text('x')).toBe('satu dua');
  });
  it('a clock that is wrong by years changes nothing', async () => {
    const [f, a, b] = [new Folder(), new Device('A', 0), new Device('B', 1e12)];
    a.add('x', 'satu');
    await syncAll(a, f);
    await syncAll(b, f);
    a.type('x', 'dua');
    await syncAll(a, f);
    expect(await syncAll(b, f)).toMatchObject({ down: 1, both: [] });
    expect(b.text('x')).toBe('satu dua');
  });
  it('changed on both: one in front, the other in the history of both, and then quiet', async () => {
    const [f, a, b] = [new Folder(), new Device('A'), new Device('B')];
    a.add('x', 'satu');
    await syncAll(a, f);
    await syncAll(b, f);
    a.type('x', 'dariA');
    b.type('x', 'dariB');
    await syncAll(a, f);
    expect((await syncAll(b, f)).both).toEqual([{ title: 'x', from: 'A' }]);
    expect(b.text('x')).toBe('satu dariB');
    expect(b.history).toMatchObject([{ text: 'satu dariA', name: 'Versi dari A' }]);
    expect(await syncAll(a, f)).toMatchObject({ down: 1, both: [] });
    expect(a.text('x')).toBe('satu dariB');
    expect(a.all()).toContain('dariA');
    for (const d of [a, b]) expect(await syncAll(d, f)).toMatchObject({ up: 0, down: 0, both: [] });
  });
  it('deleted here stays deleted here and stays in the folder; taken out of the folder stays here', async () => {
    const [f, a, b] = [new Folder(), new Device('A'), new Device('B')];
    a.add('x', 'satu');
    await syncAll(a, f);
    await syncAll(b, f);
    b.recs.delete('x');
    b.deleted.add('x');
    await syncAll(b, f);
    expect([b.recs.size, f.files.size]).toEqual([0, 1]);
    f.files.clear();
    expect(await syncAll(a, f)).toMatchObject({ up: 0, lost: ['x'] });
    expect(a.text('x')).toBe('satu');
  });
  it('words typed while it runs are kept, and sent the next time', async () => {
    const [f, a, b] = [new Folder(), new Device('A'), new Device('B')];
    a.add('x', 'satu');
    let n = 0;
    f.hook = () => void (++n === 2 && a.type('x', 'sela'));
    expect((await syncAll(a, f)).again).toBe(true);
    f.hook = () => {};
    expect(a.text('x')).toBe('satu sela');
    await syncAll(a, f);
    await syncAll(b, f);
    expect(b.text('x')).toBe('satu sela');
  });
  it('a damaged file, or one of a newer Kinotura, is left alone', async () => {
    const [f, a] = [new Folder(), new Device('A')];
    a.add('x', 'satu');
    await syncAll(a, f);
    const only = [...f.files.values()][0];
    f.files.set(only.fileId, { ...only, sum: 'lain', text: '{"kinotura":99,"scripts":[]}' });
    a.type('x', 'dua');
    await syncAll(a, f);
    expect([...f.files.values()][0].text).toContain('99');
    expect(a.text('x')).toBe('satu dua');
  });

  it('300 random histories of 3 devices with lost connections: no word lost, all the same in the end', async () => {
    let a = 11;
    const rnd = (k: number) => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) % k;
    };
    let conflicts = 0;
    let broken = 0;
    for (let run = 0; run < 300; run++) {
      const f = new Folder();
      const ds = [new Device('A'), new Device('B', 5000), new Device('C', 90)];
      const said: string[] = [];
      const say = () => (said.push(`k${run}_${said.length}`), said[said.length - 1]);
      // Now and then the same script begins on two devices at once (a file carried over by hand before the first sync).
      ds[0].add('x', say());
      if (!rnd(3)) ds[1].recs.set('x', clone(ds[0].recs.get('x')!));
      for (let step = 0; step < 24; step++) {
        const d = ds[rnd(3)];
        const what = rnd(10);
        if (what < 5 && d.recs.has('x')) d.type('x', say());
        else if (what === 5 && !d.recs.has(`y${d.name}`)) d.add(`y${d.name}`, say());
        else {
          // Something may go wrong, or happen elsewhere, at any step.
          const at = rnd(9);
          let n = 0;
          const other = ds[rnd(3)];
          const mode = rnd(4);
          f.hook = () => {
            if (++n !== at) return;
            if (mode === 0) throw new Error('koneksi putus');
            if (mode === 1 && d.recs.has('x')) d.type('x', say());
            if (mode === 2 && other !== d) {
              const was = f.hook;
              f.hook = () => {};
              return syncAll(other, f).then(() => void (f.hook = was));
            }
          };
          await syncAll(d, f).then((r) => void (conflicts += r.both.length), () => void broken++);
          f.hook = () => {};
        }
      }
      for (let k = 0; k < 6; k++) for (const d of ds) await syncAll(d, f);
      for (const d of ds) expect(await syncAll(d, f), `run ${run}`).toMatchObject({ up: 0, down: 0, both: [], again: false });
      // Every word is somewhere: in the script or in the history of a device.
      const everything = ds.map((d) => d.all()).join(' ').split(/\s+/);
      const has = new Set(everything);
      expect(said.filter((w) => !has.has(w)), `run ${run}`).toEqual([]);
      for (const id of ds[0].recs.keys()) expect(new Set(ds.map((d) => d.text(id))).size, `run ${run} ${id}`).toBe(1);
      expect([...f.files.values()].filter((x) => x.script === 'x').length).toBe(1);
    }
    // The test is worth something only if these really happened.
    expect(conflicts).toBeGreaterThan(200);
    expect(broken).toBeGreaterThan(50);
  }, 60_000);
});

describe('a file that Drive refuses', () => {
  const refuse = (folder: Folder, title: string, err: Error) => {
    const create = folder.create.bind(folder);
    folder.create = async (script, name, text) => {
      if (script === title) throw err;
      return create(script, name, text);
    };
  };

  it('holds up only itself: the scripts after it are still sent, and it is named', async () => {
    const folder = new Folder();
    const a = new Device('A');
    for (const id of ['satu', 'dua', 'tiga']) a.add(id, `isi ${id}`);
    refuse(folder, 'satu', Object.assign(new Error('terlalu besar'), { onlyThis: true }));
    const r = await syncAll(a, folder);
    expect(r.failed).toEqual([{ title: 'satu', why: 'terlalu besar' }]);
    expect([...folder.files.values()].map((f) => f.script).sort()).toEqual(['dua', 'tiga']);
    expect(words(a.recs.get('satu')!.script)).toBe('isi satu');
    expect(a.recs.get('satu')!.drive).toBeUndefined();
  });

  it('but no connection, a full Drive or a used-up key stops the round', async () => {
    const folder = new Folder();
    const a = new Device('A');
    for (const id of ['satu', 'dua']) a.add(id, `isi ${id}`);
    refuse(folder, 'satu', new Error('putus'));
    await expect(syncAll(a, folder)).rejects.toThrow('putus');
    expect(folder.files.size).toBe(0);
  });
});
