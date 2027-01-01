import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { insertScene } from '../src/editor/scenes';
import { paginate } from '../src/layout/paginate';
import { addBeat, beatColumns, beatLength, beatsFromScenes, beatsInOrder, moveBeat, patchBeat, placeByScenes, sceneSlot } from '../src/model/beats';
import { peopleOf, representation, setupProblem, tempoOf } from '../src/model/people';
import { buildStoryMap } from '../src/model/structure';
import { makeParagraph, type Beat, type ElementType, type Paragraph, type StoryStructure } from '../src/model/types';

const P = (t: ElementType, s: string, id?: string, more: Partial<Paragraph> = {}): Paragraph => ({ ...makeParagraph(t, s), ...(id ? { id } : {}), ...more });
const structure: StoryStructure = { parts: [{ id: 'A1', level: 'act', title: 'Act 1' }, { id: 'S1', level: 'seq', title: 'Seq 1' }, { id: 'A2', level: 'act', title: 'Act 2' }] };
const ps: Paragraph[] = [
  P('scene', 'INT. RUMAH - MALAM', 's1', { story: { act: 'A1' } }),
  P('action', 'RATIH duduk. Pak Budi lewat.'),
  P('character', 'RATIH'),
  P('dialogue', 'Jembatan itu. Jembatan. Jembatan siapa?'),
  P('character', 'SARI'),
  P('dialogue', 'Entah.'),
  P('scene', 'EXT. JALAN - PAGI', 's2', { card: { title: 'Kejar', summary: 'Lari.', color: '#3a9d5d' } }),
  P('action', 'Lari.'),
  P('scene', 'EXT. PASAR - SIANG', 's3', { story: { act: 'A2' } }),
  P('action', 'Ramai. Ratih datang.'),
  P('character', 'PAK BUDI (O.S.)'),
  P('dialogue', 'Hei!'),
  P('character', 'BUDI & SARI'),
  P('dialogue', 'Ya.'),
];
const mapOf = (q: Paragraph[], s: StoryStructure | undefined = structure) => buildStoryMap(s, q, paginate(q));
const map = mapOf(ps);

describe('beats', () => {
  const b = (id: string, part?: string, scenes?: string[]): Beat => ({ id, title: id, ...(part ? { part } : {}), ...(scenes ? { scenes } : {}) });
  const list = [b('x'), b('a', 'A1', ['s1']), b('b', 'S1'), b('c', 'A2'), b('d', 'A1'), b('e', 'gone')];

  it('columns: loose ones (and those of a deleted act) first, then acts with their sequences', () => {
    const c = beatColumns(list, structure);
    expect(c.map((x) => [x.id, x.groups.map((g) => [g.id, g.beats.map((y) => y.id).join()])])).toEqual([['', [['', 'x,e']]], ['A1', [['A1', 'a,d'], ['S1', 'b']]], ['A2', [['A2', 'c']]]]);
    expect(beatsInOrder(list, structure).map((y) => y.id)).toEqual(['a', 'd', 'b', 'c', 'x', 'e']);
    expect(beatColumns(list, undefined)).toHaveLength(1);
  });

  it('every move keeps every beat once (all beats, all places)', () => {
    for (const who of list)
      for (const part of ['', 'A1', 'S1', 'A2'])
        for (const before of [null, ...list.filter((x) => x.id !== who.id).map((x) => x.id)]) {
          const out = moveBeat(list, who.id, part, before);
          expect(out.map((x) => x.id).sort()).toEqual(list.map((x) => x.id).sort());
          expect(out.find((x) => x.id === who.id)!.part ?? '').toBe(part);
          if (before) expect(out.findIndex((x) => x.id === who.id)).toBe(out.findIndex((x) => x.id === before) - 1);
        }
  });

  it('emptied fields disappear, a title may be empty', () => {
    expect(patchBeat([{ id: 'a', title: 'x', text: 'y', pages: 3 }], 'a', { title: '', text: '', pages: undefined })).toEqual([{ id: 'a', title: '' }]);
    expect(addBeat([], 'A1').beat).toMatchObject({ title: '', part: 'A1' });
  });

  it('made from scenes: card title, summary, colour and act; covered scenes are skipped', () => {
    const out = beatsFromScenes([list[1]], ps, map);
    expect(out.slice(1)).toMatchObject([{ title: 'Kejar', text: 'Lari.', color: '#3a9d5d', part: 'A1', scenes: ['s2'] }, { title: 'EXT. PASAR - SIANG', text: 'Ramai. Ratih datang.', part: 'A2', scenes: ['s3'] }]);
    expect(beatsFromScenes(out, ps, map)).toEqual(out);
    expect(beatLength(out[0], map).length).toBe(map.scenes[0].length);
  });

  it('long action text is cut between words', () => {
    const q = [P('scene', 'INT. A', 's1'), P('action', `${'kata panjang, '.repeat(20)}akhir`)];
    const t = beatsFromScenes([], q, mapOf(q, undefined))[0].text!;
    expect(t.length).toBeLessThanOrEqual(200);
    expect(t).toMatch(/(kata|panjang)…$/);
  });

  it('beats without a place follow their first scene; placed ones and empty ones stay', () => {
    const all = [b('q', undefined, ['s3', 's2']), b('r', 'gone', ['s3']), b('s', 'S1', ['s3']), b('t')];
    expect(placeByScenes(all, structure, map).map((x) => x.part)).toEqual(['A1', 'A2', 'S1', undefined]);
    expect(placeByScenes(all, { parts: [] }, mapOf(ps, { parts: [] }))).toEqual(all);
  });

  it('a new scene lands inside the act of its beat, after the earlier beat', () => {
    expect(sceneSlot(list[4], list, structure, map)).toBe(1); // after s1, still act 1
    expect(sceneSlot(list[3], list, structure, map)).toBe(3); // act 2 has s3 and no earlier beat there: its end
    expect(sceneSlot(list[0], [list[0]], structure, map)).toBe(3);
    for (const beat of list) {
      const st = EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }) });
      const slot = sceneSlot(beat, list, structure, map);
      const r = insertScene(st, slot, 'BARU', { title: 'BARU' });
      const after = docToParagraphs(r.tr.doc);
      expect(after[r.para]).toMatchObject({ id: r.id, type: 'scene', card: { title: 'BARU' } });
      const m = mapOf(after);
      const s = m.scenes.find((x) => x.id === r.id)!;
      if (beat.part === 'A1') expect(m.parts[s.act].part.id).toBe('A1');
      if (beat.part === 'A2') expect(m.parts[s.act].part.id).toBe('A2');
    }
  });

  it('fills the blank line of an empty script instead of leaving it above', () => {
    const r = insertScene(EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: [] }) }), 0, 'X');
    expect(docToParagraphs(r.tr.doc).map((p) => p.type)).toEqual(['scene', 'action']);
  });
});

describe('characters', () => {
  const stats = peopleOf(ps, map);
  const by = Object.fromEntries(stats.map((s) => [s.name, s]));

  it('counts speaking and appearing separately; joined cues count for both; PAK BUDI is not BUDI', () => {
    expect(Object.keys(by).sort()).toEqual(['BUDI', 'PAK BUDI', 'RATIH', 'SARI']);
    expect(by.RATIH).toMatchObject({ speeches: 1, words: 5, speaks: [0], appears: [0, 2] });
    expect(by['PAK BUDI']).toMatchObject({ speaks: [2], appears: [0, 2] });
    expect(by.BUDI).toMatchObject({ speaks: [2], appears: [2] });
    expect(by.SARI).toMatchObject({ speeches: 2, appears: [0, 2] });
  });

  it('knows who shares scenes, the longest absence, and words of their own', () => {
    expect(by.RATIH.with).toEqual([{ name: 'PAK BUDI', scenes: 2 }, { name: 'SARI', scenes: 2 }, { name: 'BUDI', scenes: 1 }]);
    expect(by.RATIH.gap).toMatchObject({ from: 0, to: 2, length: map.scenes[1].length });
    expect(by.RATIH.ownWords).toEqual(['jembatan']);
    expect(by.RATIH.questions).toBe(1);
  });

  it('two women talking to each other, only once both are marked', () => {
    expect(representation(ps, map, stats, {}).womenTalk).toBeUndefined();
    const r = representation(ps, map, stats, { RATIH: { gender: 'f' }, SARI: { gender: 'f' }, BUDI: { gender: 'm' } });
    expect(r).toMatchObject({ unknown: 1, womenTalk: [0] });
    expect(r.by.map((x) => [x.gender, x.people])).toEqual([['f', 2], ['m', 1]]);
  });

  it('tempo: inside/outside, day/night, dialogue share between 0 and 1', () => {
    const t = tempoOf(ps, map);
    expect(t).toMatchObject({ interior: 1, exterior: 2, night: 1, day: 2 });
    for (const b of t.talk) expect(b.share >= 0 && b.share <= 1).toBe(true);
    expect(tempoOf([], mapOf([])).average).toBe(0);
  });

  it('setup and payoff', () => {
    const p = (setup?: string, payoff?: string) => setupProblem({ id: '1', title: '', setup, payoff }, map);
    expect(p('s1', 's3')).toBeUndefined();
    expect(p('s3', 's1')).toMatch(/sebelum/);
    expect(p('s1')).toMatch(/Payoff/);
    expect(p('gone', 'gone')).toMatch(/Belum/);
  });
});
