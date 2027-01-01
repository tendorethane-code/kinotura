// The structure strip: rows from the plan, the beats and the scenes, and the lines in the margin.

import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { laneRows, structureLines } from '../src/model/lanes';
import { buildStoryMap } from '../src/model/structure';
import { makeParagraph, type Beat, type Paragraph, type StoryStructure } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';

const scene = (id: string, lines: number, story?: Paragraph['story']): Paragraph[] => [{ ...makeParagraph('scene', `INT. ${id}`), id, ...(story ? { story } : {}) }, ...Array.from({ length: lines }, () => makeParagraph('action', 'Aksi.'))];
const ps = [...scene('a', 26, { act: 'A1', seq: 'S1' }), ...scene('b', 26, { seq: 'S2' }), ...scene('c', 26, { act: 'A2' }), ...scene('d', 26)];
const plan: StoryStructure = { parts: [{ id: 'A1', level: 'act', title: 'Act 1', color: '#112233' }, { id: 'S1', level: 'seq', title: 'Seq 1', target: 1 }, { id: 'S2', level: 'seq', title: 'Seq 2', target: 1 }, { id: 'A2', level: 'act', title: 'Act 2', target: 2, color: '#445566' }, { id: 'A3', level: 'act', title: 'Act 3', target: 3 }] };
const map = (p = ps, s = plan) => buildStoryMap(s, p, paginate(p));

describe('structure strip', () => {
  it('shows what is written and, after it, what is planned', () => {
    const m = map();
    const { rows, span } = laneRows(m, plan);
    const act = rows.find((r) => r.kind === 'act')!.blocks;
    expect(act.map((b) => [b.title, b.plan])).toEqual([['Act 1', false], ['Act 2', false], ['Act 3', true]]);
    expect(act[2].start).toBeGreaterThanOrEqual(m.total);
    expect(act[2].length).toBe(24);
    expect(span).toBe(act[2].start + 24);
    // Sequences wear the colour of their act; the scenes cover the whole script without gaps.
    expect(rows.find((r) => r.kind === 'seq')!.blocks.map((b) => b.color)).toEqual(['#112233', '#112233']);
    const scenes = rows.at(-1)!.blocks;
    expect(scenes.reduce((n, b) => n + b.length, 0)).toBe(m.total);
    expect(scenes.every((b, i) => !i || b.start === scenes[i - 1].start + scenes[i - 1].length)).toBe(true);
  });

  it('a row per plot line; planned beats never cover a written one or each other', () => {
    const beats: Beat[] = [
      { id: '1', title: 'satu', part: 'S1', scenes: ['a'], plot: 'x' },
      { id: '2', title: 'dua', part: 'S1', pages: 9, plot: 'x' },
      { id: '3', title: 'tiga', part: 'A2', scenes: ['c'], plot: 'x' },
      { id: '4', title: 'empat', part: 'A3', pages: 2, plot: 'x' },
      { id: '5', title: '', text: 'lepas' },
      { id: '6', title: 'yatim', plot: 'sudah dihapus' },
    ];
    const { rows } = laneRows(map(), plan, beats, [{ id: 'x', name: 'Cinta', color: '#abcdef' }, { id: 'y', name: 'Kosong' }]);
    const beatRows = rows.filter((r) => r.kind === 'beat');
    expect(beatRows.map((r) => [r.label, r.blocks.length])).toEqual([['Cinta', 4], ['Beats', 2]]);
    const b = beatRows[0].blocks;
    for (let i = 1; i < b.length; i++) expect(b[i].start).toBeGreaterThanOrEqual(b[i - 1].start + b[i - 1].length);
    expect(b.map((x) => x.plan)).toEqual([false, true, false, true]);
    expect(b.every((x) => x.color === '#abcdef' && x.length > 0)).toBe(true);
  });

  it('a script without plan, beats or scenes still gives one row', () => {
    const empty = [makeParagraph('action', 'x')];
    expect(laneRows(buildStoryMap(undefined, empty, paginate(empty)), undefined)).toEqual({ span: 8, rows: [{ kind: 'scene', id: 'scene', label: 'Scene', blocks: [] }] });
  });
});

describe('lines in the margin', () => {
  it('cover exactly the paragraphs of each part, and print without touching the text', async () => {
    const at = (id: string) => ps.findIndex((p) => p.id === id);
    const lines = structureLines(map(), ps.length);
    expect(lines.map((l) => [l.title, l.from, l.to, l.color])).toEqual([['Act 1', 0, at('c'), '#112233'], ['Seq 1', 0, at('b'), '#112233'], ['Seq 2', at('b'), at('c'), '#112233'], ['Act 2', at('c'), ps.length, '#445566']]);
    const plain = await layoutToPdf(paginate(ps), {});
    const lined = await layoutToPdf(paginate(ps), { structure: lines });
    expect(lined.length).toBeGreaterThan(plain.length);
  });
});
