// Story Map: plan against the script as written, and marks that survive editing.

import { history, redo, undo } from 'prosemirror-history';
import { EditorState, type Transaction } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { clearParts, placePart, placeParts, storyPlugin } from '../src/editor/story';
import { moveScene, sceneBlocks } from '../src/editor/scenes';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { setActiveScript } from '../src/editor/active';
import { revisionPlugin, uniqueIdsPlugin } from '../src/editor/view';
import { serializeFdx } from '../src/fdx/fdx';
import { serializeFountain } from '../src/fountain/fountain';
import { paginate } from '../src/layout/paginate';
import { addAct, addSequence, buildStoryMap, fromNewActs, fromTemplate, removePart, setTarget, setTotal, share, startRange, suggestedStart, targetOf, TEMPLATES } from '../src/model/structure';
import { verdict } from '../src/story';
import { makeParagraph, type Paragraph, type StoryStructure } from '../src/model/types';

const scene = (name: string, lines = 3): Paragraph[] => [
  { ...makeParagraph('scene', `INT. ${name} — PAGI`), id: name },
  ...Array.from({ length: lines }, (_, i) => ({ ...makeParagraph('action', `Aksi ${name} ${i}.`), id: `${name}-${i}` })),
];
const names = ['a', 'b', 'c', 'd', 'e', 'f'];
const paras = (lines = 3) => names.flatMap((n) => scene(n, lines));
const plan: StoryStructure = {
  parts: [
    { id: 'A1', level: 'act', title: 'Act 1', target: 2 },
    { id: 'A2', level: 'act', title: 'Act 2' },
    { id: 'S1', level: 'seq', title: 'Seq 1', target: 3 },
    { id: 'S2', level: 'seq', title: 'Seq 2', target: 1 },
    { id: 'A3', level: 'act', title: 'Act 3', target: 2 },
  ],
};
/** a b | c d · e | f : act 1 at a, act 2 and its first sequence at c, the second at e, act 3 at f. */
const marked = (lines = 3) =>
  paras(lines).map((p) => ({ ...p, ...({ a: { story: { act: 'A1' } }, c: { story: { act: 'A2', seq: 'S1' } }, e: { story: { seq: 'S2' } }, f: { story: { act: 'A3' } } } as Record<string, Partial<Paragraph>>)[p.id] }));
const mk = (ps: Paragraph[]) => EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: ps }), schema, plugins: [history(), uniqueIdsPlugin(), storyPlugin(), revisionPlugin()] });
const order = (s: EditorState) =>
  docToParagraphs(s.doc)
    .filter((p) => p.type === 'scene' || p.story)
    .map((p) => `${p.id}${p.story ? `[${[p.story.act, p.story.seq].filter(Boolean).join(',')}]` : ''}`)
    .join(' ');
const START = 'a[A1] b c[A2,S1] d e[S2] f[A3]';
const back = (s: EditorState, cmd: typeof undo) => {
  let out = s;
  cmd(s, (tr) => (out = s.apply(tr)));
  return out;
};
const go = (s: EditorState, tr: Transaction | null) => s.apply(tr!);
const del = (s: EditorState, from: number, to = from) => {
  const b = sceneBlocks(s.doc);
  return s.apply(s.tr.delete(b[from].from, b[to].to));
};
const mapOf = (ps: Paragraph[], st: StoryStructure | undefined = plan) => buildStoryMap(st, ps, paginate(ps));

describe('measuring', () => {
  it('parts add up to the whole script, and every scene knows its act and sequence', () => {
    const m = mapOf(marked(40));
    const acts = m.parts.filter((p) => p.part.level === 'act');
    expect(acts.reduce((n, p) => n + p.length, 0)).toBe(m.total);
    expect(m.scenes.reduce((n, s) => n + s.length, 0)).toBe(m.total);
    expect(m.parts[2].length + m.parts[3].length).toBe(m.parts[1].length);
    expect(m.scenes.map((s) => [s.act, s.seq])).toEqual([[0, -1], [0, -1], [1, 2], [1, 2], [1, 3], [4, -1]]);
    expect(m.parts.map((p) => [p.scene, p.sceneEnd])).toEqual([[0, 2], [2, 5], [2, 4], [4, 5], [5, 6]]);
    expect(m.total).toBe(Math.ceil((paginate(marked(40)).pages.length - 1) * 8 + (paginate(marked(40)).pages.at(-1)!.lines.length / 54) * 8));
  });

  it('an act with sequences uses their targets; planned starts follow', () => {
    const m = mapOf(marked());
    expect(m.target).toBe(8);
    expect(m.parts.map((p) => [p.target, p.targetStart])).toEqual([[2, 0], [4, 2], [3, 2], [1, 5], [2, 6]]);
  });

  it('without targets there is no total and no planned start after the gap', () => {
    const m = mapOf(marked(), { parts: [{ id: 'A1', level: 'act', title: '1' }, { id: 'A2', level: 'act', title: '2', target: 5 }] });
    expect(m.parts.map((p) => p.targetStart)).toEqual([0, undefined]);
    expect(m.target).toBe(5);
  });

  it('only a part followed by another of its kind is closed', () => {
    expect(mapOf(marked()).parts.map((p) => p.closed)).toEqual([true, true, true, true, false]);
  });

  it('a part is not called too long while the next one has no starting scene', () => {
    const m = mapOf(paras(40).map((p) => (p.id === 'a' ? { ...p, story: { act: 'A1' } } : p)));
    expect(m.parts[0].length).toBeGreaterThan(m.parts[0].target! * 8 + 8);
    expect(verdict(m.parts[0])).toBeNull();
    const whole = mapOf(marked(40));
    expect(whole.parts.map((p) => p.holdsNext)).toEqual([false, false, false, false, false]);
    expect(whole.parts.map((p) => verdict(p)?.kind)).toEqual(whole.parts.map((p) => { const d = p.length - p.target! * 8; return Math.abs(d) <= Math.max(8, p.target! * 0.8) ? 'ok' : d > 0 ? 'over' : p.closed ? 'under' : 'open'; }));
  });

  it('scenes before the first act are counted apart (cold open)', () => {
    const ps = marked().map((p) => (p.id === 'a' ? { ...p, story: undefined } : p.id === 'b' ? { ...p, story: { act: 'A1' } } : p));
    const m = mapOf(ps);
    expect(m.before.scenes).toBe(1);
    expect(m.scenes[0].act).toBe(-1);
    expect(m.before.length + m.parts.filter((p) => p.part.level === 'act').reduce((n, p) => n + p.length, 0)).toBe(m.total);
  });

  it('a mark out of story order or unknown does not break the map', () => {
    const ps = paras().map((p) => ({ ...p, story: p.id === 'a' ? { act: 'A2' } : p.id === 'c' ? { act: 'A1' } : p.id === 'd' ? { act: 'gone' } : undefined }));
    const m = mapOf(ps);
    expect(m.parts.map((p) => p.scene)).toEqual([2, -1, -1, -1, -1]);
  });

  it('empty script, no plan', () => {
    const m = buildStoryMap(undefined, [], paginate([]));
    expect([m.total, m.scenes.length, m.parts.length]).toEqual([0, 0, 0]);
  });

  it('a heading turned into another element lets its act start at the next scene', () => {
    const ps = marked().map((p) => (p.id === 'c' ? { ...p, type: 'action' as const } : p));
    expect(mapOf(ps).scenes[mapOf(ps).parts[1].scene].id).toBe('d');
  });
});

describe('choosing a start', () => {
  it('a part can only start between its neighbours', () => {
    const m = mapOf(marked());
    expect(m.parts.map((_, k) => startRange(m, k))).toEqual([[0, 1], [1, 2], [2, 3], [3, 4], [5, 5]]);
  });
  it('suggests the scene nearest the planned page, and nothing when the script is not that long yet', () => {
    const ps = paras(40).map((p) => (p.id === 'a' ? { ...p, story: { act: 'A1' } } : p));
    const m = mapOf(ps);
    const s = suggestedStart(m, 1);
    const d = (i: number) => Math.abs(m.scenes[i].start - 16);
    expect(m.scenes.slice(1).every((_, i) => d(s) <= d(i + 1))).toBe(true);
    expect(suggestedStart(mapOf(marked(1)), 4)).toBe(-1);
  });
});

describe('plan edits', () => {
  it('share() always adds up and never gives zero', () => {
    for (const total of [3, 7, 30, 95, 110, 121]) for (const w of [[1, 2, 1], [1, 1, 1, 1, 1], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]]) {
      const r = share(total, w);
      expect(r.reduce((a, b) => a + b, 0)).toBe(Math.max(total, w.length));
      expect(Math.min(...r)).toBeGreaterThan(0);
    }
  });
  it('templates add up to the chosen length', () => {
    for (const t of TEMPLATES) for (const pages of [30, 95, 110]) {
      const s = fromTemplate(t, pages);
      expect(mapOf([], s).target).toBe(pages);
      expect(new Set(s.parts.map((p) => p.id)).size).toBe(s.parts.length);
    }
  });
  it('changing an act with sequences divides its pages; changing the total keeps the proportions', () => {
    const s = setTarget(plan, 'A2', 8);
    expect([targetOf(s.parts, 1), s.parts[2].target, s.parts[3].target]).toEqual([8, 6, 2]);
    expect(mapOf([], setTotal(plan, 100)).target).toBe(100);
  });
  it('the first sequence takes the act target, the last one gives it back', () => {
    const one: StoryStructure = { parts: [{ id: 'x', level: 'act', title: 'Act 1', target: 25 }] };
    const two = addSequence(one, 'x');
    expect(targetOf(two.parts, 0)).toBe(25);
    expect(targetOf(removePart(two, two.parts[1].id).parts, 0)).toBe(25);
    expect(addAct(two).parts.map((p) => p.level)).toEqual(['act', 'seq', 'act']);
    expect(removePart(plan, 'A2').parts.map((p) => p.id)).toEqual(['A1', 'A3']);
  });
  it('reads the New Act elements of a series', () => {
    const ps = [makeParagraph('act', 'TEASER'), ...scene('a'), makeParagraph('act', 'ACT ONE'), makeParagraph('act', 'ACT TWO'), ...scene('b')];
    const { structure, starts } = fromNewActs(ps);
    expect(structure.parts.map((p) => p.title)).toEqual(['TEASER', 'ACT ONE', 'ACT TWO']);
    expect(starts.map((s) => s.scene)).toEqual(['a', 'b']);
    expect(starts[1].part).toBe(structure.parts[2].id);
  });
});

describe('marks follow the edits', () => {
  it('moving the first scene of an act leaves the act where it was; undo and redo agree', () => {
    const s0 = mk(marked());
    const s1 = go(s0, moveScene(s0, 2, 5));
    expect(order(s1)).toBe('a[A1] b d[A2,S1] e[S2] f[A3] c');
    const s2 = back(s1, undo);
    expect(order(s2)).toBe(START);
    expect(order(back(s2, redo))).toBe(order(s1));
  });
  it('a scene moved within or to the front', () => {
    const s0 = mk(marked());
    expect(order(go(s0, moveScene(s0, 2, 3)))).toBe('a[A1] b d[A2,S1] c e[S2] f[A3]');
    expect(order(go(s0, moveScene(s0, 3, 0)))).toBe('d[A1] a b c[A2,S1] e[S2] f[A3]');
    expect(order(go(s0, moveScene(s0, 2, 0)))).toBe('c[A1] a b d[A2,S1] e[S2] f[A3]');
  });
  it('the only scene of a part: the part is left without a start instead of swallowing the next one', () => {
    const s0 = mk(marked());
    expect(order(go(s0, moveScene(s0, 5, 1)))).toBe('a[A1] f b c[A2,S1] d e[S2]');
    expect(order(del(s0, 4))).toBe('a[A1] b c[A2,S1] d f[A3]');
  });
  it('deleting hands over, also for several scenes at once, and undo brings everything back', () => {
    const s0 = mk(marked());
    const s1 = del(s0, 2);
    expect(order(s1)).toBe('a[A1] b d[A2,S1] e[S2] f[A3]');
    expect(order(back(s1, undo))).toBe(START);
    const s2 = del(s0, 2, 3);
    expect(order(s2)).toBe('a[A1] b e[A2,S2] f[A3]');
    expect(order(back(s2, undo))).toBe(START);
  });
  it('ordinary typing changes nothing and appends nothing', () => {
    const s0 = mk(marked());
    const { state, transactions } = s0.applyTransaction(s0.tr.insertText('x', 3));
    expect(order(state)).toBe(START);
    expect(transactions.length).toBe(1);
  });
  it('placing, moving and clearing a part is one undo step each', () => {
    const s0 = mk(marked());
    const s1 = go(s0, placePart(s0, 'act', 'A2', 'b'));
    expect(order(s1)).toBe('a[A1] b[A2] c[S1] d e[S2] f[A3]');
    expect(order(back(s1, undo))).toBe(START);
    const s2 = go(s0, clearParts(s0, ['A2', 'S1', 'S2']));
    expect(order(s2)).toBe('a[A1] b c d e f[A3]');
    expect(order(back(s2, undo))).toBe(START);
    expect(clearParts(s2, ['A2'])).toBeNull();
    const s3 = go(mk(paras()), placeParts(mk(paras()), [{ level: 'act', part: 'A1', scene: 'a' }, { level: 'act', part: 'A2', scene: 'c' }, { level: 'seq', part: 'S1', scene: 'c' }]));
    expect(order(s3)).toBe('a[A1] b c[A2,S1] d e f');
  });
  it('random moves and deletions: marks never double, never lose order, undo always returns to the start', () => {
    let seed = 7;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
    const ids = plan.parts.map((p) => p.id);
    for (let round = 0; round < 300; round++) {
      let s = mk(marked());
      let steps = 0;
      for (let k = 0; k < 4; k++) {
        const n = sceneBlocks(s.doc).length;
        if (n < 2) break;
        if (rnd(3)) {
          const tr = moveScene(s, rnd(n), rnd(n));
          if (!tr) continue;
          s = s.apply(tr.setMeta('addToHistory', true));
        } else s = del(s, rnd(n));
        steps++;
        const seen = docToParagraphs(s.doc).flatMap((p) => [p.story?.act, p.story?.seq]).filter((x): x is string => !!x);
        expect(new Set(seen).size).toBe(seen.length);
        const pos = seen.map((x) => ids.indexOf(x));
        expect(pos).toEqual([...pos].sort((a, b) => a - b));
        const m = mapOf(docToParagraphs(s.doc));
        expect(m.before.length + m.parts.filter((p) => p.part.level === 'act').reduce((t, p) => t + p.length, 0)).toBe(m.total);
      }
      for (let k = 0; k < steps; k++) s = back(s, undo);
      expect(order(s)).toBe(START);
    }
  });
});

describe('Kinotura-only data', () => {
  it('never reaches .fdx or Fountain, and does not mark a revision', () => {
    const script = { title: 't', paragraphs: marked(), structure: plan };
    const plain = { title: 't', paragraphs: paras() };
    expect(serializeFdx(script)).toBe(serializeFdx(plain));
    expect(serializeFountain(script)).toBe(serializeFountain(plain));
    expect(JSON.stringify(paginate(marked()))).toBe(JSON.stringify(paginate(paras())));
    setActiveScript({ revisionMode: { active: true, set: 1 } });
    const s0 = mk(paras());
    const s1 = go(s0, placePart(s0, 'act', 'A1', 'a'));
    expect(docToParagraphs(s1.doc).some((p) => p.revision)).toBe(false);
    setActiveScript({});
  });
});
