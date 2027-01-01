import { describe, expect, it } from 'vitest';
import { SaveQueue } from '../src/saves';

interface R { id: string; v: number }
/** A disk whose writes end only when told to. */
function disk() {
  const stored = new Map<string, number>();
  const open: { id: string; v: number; end(fail?: boolean): Promise<void> }[] = [];
  const log: string[] = [];
  const q = new SaveQueue<R>(
    (r) => new Promise((ok, no) => {
      const v = r.v; // cloned at the moment of the write, like IndexedDB
      open.push({ id: r.id, v, end: async (fail) => { fail ? no(new Error('penuh')) : (stored.set(r.id, v), ok()); await tick(); } });
    }),
    (r, e, first) => log.push(`${r.id}${e ? `:gagal${first ? '' : ' lagi'}` : ':ok'}`),
  );
  return { q, stored, open, log };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('save queue', () => {
  it('settle waits for a script that was left, not only for the open one', async () => {
    const { q, stored, open } = disk();
    void q.put({ id: 'A', v: 1 });
    void q.put({ id: 'B', v: 1 });
    await tick();
    let done: boolean | undefined;
    void q.settle().then((x) => (done = x));
    await open.find((o) => o.id === 'B')!.end();
    await tick();
    expect(done).toBeUndefined();
    expect(q.peek('A')).toEqual({ id: 'A', v: 1 });
    await open.find((o) => o.id === 'A')!.end();
    await tick();
    expect(done).toBe(true);
    expect([...stored]).toEqual([['B', 1], ['A', 1]]);
  });

  it('a later success for B does not hide the failure of A; A is tried again', async () => {
    const { q, stored, open, log } = disk();
    const a = q.put({ id: 'A', v: 7 });
    await tick();
    await open[0].end(true);
    expect(await a).toBe(false);
    const b = q.put({ id: 'B', v: 1 });
    await tick();
    await open[1].end();
    expect(await b).toBe(true);
    expect([q.clean, q.hasFailed, q.peek('A')?.v]).toEqual([false, true, 7]);
    const s = q.settle();
    await tick();
    await open[2].end(true);
    expect(await s).toBe(false);
    const t = q.settle();
    await tick();
    await open[3].end();
    expect(await t).toBe(true);
    expect([stored.get('A'), q.hasFailed]).toEqual([7, false]);
    expect(log).toEqual(['A:gagal', 'B:ok', 'A:gagal lagi', 'A:ok']);
  });

  it('the same record changed during a write is written once more, in order', async () => {
    const { q, stored, open } = disk();
    const r = { id: 'A', v: 1 };
    const first = q.put(r);
    await tick();
    r.v = 2;
    void q.put(r);
    r.v = 3;
    void q.put(r);
    await open[0].end();
    expect([open.length, q.clean]).toEqual([2, false]);
    await open[1].end();
    expect(await first).toBe(true);
    expect([stored.get('A'), open.length, q.clean]).toEqual([3, 2, true]);
  });

  it('a deleted script is not written again', async () => {
    const { q, open } = disk();
    void q.put({ id: 'A', v: 1 });
    await tick();
    void q.put({ id: 'A', v: 2 });
    const f = q.forget('A');
    await open[0].end();
    await f;
    expect([open.length, q.clean]).toEqual([1, true]);
  });

  it('a write that ends in the same instant leaves nothing behind', async () => {
    const q = new SaveQueue<R>(async () => {});
    for (let i = 0; i < 5; i++) expect(await q.put({ id: 'A', v: i })).toBe(true);
    let bad = true;
    const thrown = new SaveQueue<R>(() => { if (bad) throw new Error('x'); return Promise.resolve(); });
    expect(await thrown.put({ id: 'A', v: 1 })).toBe(false);
    expect(await thrown.settle()).toBe(false);
    bad = false;
    expect(await thrown.settle()).toBe(true); // really tried again, not stuck
  });
});
