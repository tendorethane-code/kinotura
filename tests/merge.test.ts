import { describe, expect, it } from 'vitest';
import { buried, changed, mergeComments } from '../src/model/merge';
import { makeParagraph, type Comment, type Script } from '../src/model/types';
import { compareWithLocal, parseProject, serializeProject } from '../src/project';

const C = (id: string, text = id): Comment => ({ id, para: 'p', text, at: 1 });
const R = (id: string, at = 2) => ({ id, text: id, at });
type Side = Pick<Script, 'comments' | 'gone'>;
const drop = (s: Side, id: string): Side => ({ comments: s.comments!.filter((c) => c.id !== id), gone: buried(s.gone, s.comments!.find((c) => c.id === id)!) });
const merge = (a: Side, b: Side): Side => { const { comments, gone } = mergeComments(a, b); return { comments, gone }; };
const plain = (s: Side) => JSON.stringify([[...(s.comments ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1)).map((c) => Object.entries(c).sort(([a], [b]) => (a < b ? -1 : 1))), Object.entries(s.gone ?? {}).sort()]);

describe('comments from two devices', () => {
  const base: Side = { comments: [C('a'), C('b')] };

  it('new comments and replies of both sides', () => {
    const one = { comments: [changed(base.comments![0], { reply: R('r1') }), base.comments![1], C('c')] };
    const two = { comments: [changed(base.comments![0], { reply: R('r2', 3) }), base.comments![1], C('d')] };
    const m = mergeComments(one, two);
    expect(m.news).toBe(2);
    expect(m.comments!.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(m.comments![0].replies!.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('done here, a typo corrected there: both', () => {
    const m = mergeComments({ comments: [changed(base.comments![0], { done: true })] }, { comments: [changed(base.comments![0], { text: 'baru' })] });
    expect(m.comments![0]).toMatchObject({ text: 'baru', done: true });
    expect(m.news).toBe(0);
  });

  it('a deleted comment stays deleted, unless it was answered meanwhile', () => {
    const without = drop(base, 'a');
    expect(merge(base, without).comments!.map((c) => c.id)).toEqual(['b']);
    expect(merge(without, base).comments!.map((c) => c.id)).toEqual(['b']);
    const answered = { comments: [changed(base.comments![0], { reply: R('r') }), base.comments![1]] };
    const m = merge(without, answered);
    expect(m.comments!.map((c) => c.id).sort()).toEqual(['a', 'b']);
    expect(m.gone).toBeUndefined();
  });

  it('rewritten on both sides: both versions are still there, the same way on both devices', () => {
    const x = { comments: [changed(base.comments![0], { text: 'versi satu' })] };
    const y = { comments: [changed(base.comments![0], { text: 'versi dua' })] };
    const m = merge(x, y);
    expect([m.comments![0].text, m.comments![0].replies![0].text].sort()).toEqual(['versi dua', 'versi satu']);
    expect(plain(merge(y, x))).toBe(plain(m));
    expect(plain(merge(m, y))).toBe(plain(m));
  });

  it('an answer opens a comment again', () => {
    const done = changed(C('a'), { done: true });
    expect(done).toMatchObject({ done: true, rev: 1, doneRev: 1 });
    const again = changed(done, { reply: R('r') });
    expect(again).toMatchObject({ rev: 2, doneRev: 2 });
    expect('done' in again).toBe(false);
  });

  it('600 random histories on two devices: either way round the same, twice the same as once, no reply lost', () => {
    let seed = 3;
    const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let n = 0; n < 600; n++) {
      let next = 0;
      const act = (s: Side, who: string): Side => {
        const list = s.comments ?? [];
        const c = list[r(list.length || 1)];
        const put = (x: Comment) => ({ ...s, comments: list.map((y) => (y.id === x.id ? x : y)) });
        switch (c ? r(5) : 0) {
          case 0: return { ...s, comments: [...list, C(`${who}${next++}`)] };
          case 1: return put(changed(c, { text: `${who}${next++}` }));
          case 2: return put(changed(c, { done: !c.done }));
          case 3: return put(changed(c, { reply: R(`${who}${next++}`, 2 + next) }));
          default: return drop(s, c.id);
        }
      };
      let a: Side = { comments: [C('a'), C('b'), C('c')] };
      let b = a;
      for (let k = r(6); k > 0; k--) a = act(a, 'x');
      for (let k = r(6); k > 0; k--) b = act(b, 'y');
      const ab = merge(a, b);
      expect(plain(merge(b, a))).toBe(plain(ab));
      expect(plain(merge(ab, b))).toBe(plain(ab));
      expect(plain(merge(a, ab))).toBe(plain(ab));
      const ids = new Set((ab.comments ?? []).flatMap((c) => (c.replies ?? []).map((x) => x.id)));
      for (const c of [...(a.comments ?? []), ...(b.comments ?? [])]) if ((ab.comments ?? []).some((x) => x.id === c.id)) for (const x of c.replies ?? []) expect(ids.has(x.id)).toBe(true);
    }
  });

  it('travels in the project file; damaged counters are dropped; equal times with other content are not the same', () => {
    const script: Script = { title: 'T', paragraphs: [{ ...makeParagraph('action', 'x'), id: 'p' }], comments: [changed(C('a'), { text: 'y' })], gone: { z: 2 } };
    const rec = { id: 'i', title: 'T', updatedAt: 5, script };
    const [back] = parseProject(serializeProject([rec]));
    expect(back.script).toEqual(script);
    expect(compareWithLocal(back, rec)).toBe('same');
    expect(compareWithLocal({ ...back, script: { ...script, comments: [] } }, rec)).toBe('differs');
    const bad = JSON.parse(serializeProject([rec]));
    bad.scripts[0].script.comments[0].rev = 'x';
    bad.scripts[0].script.gone = { z: 'x', y: 1 };
    const [b] = parseProject(JSON.stringify(bad));
    expect([b.script.comments![0].rev, b.script.gone]).toEqual([undefined, { y: 1 }]);
  });
});
