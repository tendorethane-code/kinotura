import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { setHeading } from '../src/editor/scenes';
import { paginate } from '../src/layout/paginate';
import { NO_FILTER, csvCell, filterScenes, sceneCsv, sceneTable } from '../src/model/navigator';
import { buildStoryMap } from '../src/model/structure';
import { makeParagraph, type ElementType, type Paragraph } from '../src/model/types';

const P = (t: ElementType, s: string, id: string, more: Partial<Paragraph> = {}): Paragraph => ({ ...makeParagraph(t, s), id, ...more });
const ps = [P('action', 'FADE IN', 'x'), P('scene', 'int. rumah - malam', 's1', { card: { summary: 'Dia pulang, lalu "diam"' }, story: { act: 'A' } }), P('character', 'RATIH (V.O.)', 'c1'), P('dialogue', 'Halo.', 'd1'), P('scene', 'EXT. JALAN RAYA - PAGI', 's2'), P('character', 'BUDI & RATIH', 'c2'), P('dialogue', 'Ya.', 'd2')];
const rows = sceneTable(ps, buildStoryMap({ parts: [{ id: 'A', level: 'act', title: 'Act 1' }] }, ps, paginate(ps)), [{ id: 'k', para: 'd1', text: 'x', at: 1 }, { id: 'l', para: 'd2', text: 'y', at: 1, done: true }]);

describe('scene table', () => {
  it('knows each scene', () => {
    expect(rows).toMatchObject([{ id: 's1', number: '1', characters: ['RATIH'], setting: 'INT', location: 'RUMAH', time: 'MALAM', act: 'Act 1', comments: 1, page: '1' }, { id: 's2', number: '2', characters: ['BUDI', 'RATIH'], setting: 'EXT', location: 'JALAN RAYA', time: 'PAGI', comments: 0 }]);
  });
  it('filters together', () => {
    const f = (x: object) => filterScenes(rows, { ...NO_FILTER, ...x }).map((r) => r.id);
    expect(f({})).toEqual(['s1', 's2']);
    expect(f({ who: 'BUDI' })).toEqual(['s2']);
    expect(f({ who: 'RATIH', time: 'MALAM' })).toEqual(['s1']);
    expect(f({ q: 'diam' })).toEqual(['s1']);
    expect(f({ q: 'diam', setting: 'EXT' })).toEqual([]);
  });
  it('CSV: shown columns only, quotes safe, no formulas', () => {
    expect(sceneCsv(rows, ['heading', 'summary', 'characters'])).toBe('No.,Scene heading,Ringkasan,Tokoh\n1,INT. RUMAH - MALAM,"Dia pulang, lalu ""diam""",RATIH\n2,EXT. JALAN RAYA - PAGI,,"BUDI, RATIH"\n');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  });
  it('a new heading keeps the paragraph and everything on it', () => {
    const st = EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }) });
    const after = docToParagraphs(setHeading(st, 's1', 'INT. DAPUR - PAGI')!.doc);
    expect(after[1]).toMatchObject({ id: 's1', card: ps[1].card, story: { act: 'A' }, runs: [{ text: 'INT. DAPUR - PAGI' }] });
    expect(after.filter((_, i) => i !== 1)).toEqual(docToParagraphs(st.doc).filter((_, i) => i !== 1));
    expect(setHeading(st, 's1', 'int. rumah - malam')).toBeNull();
    expect(docToParagraphs(setHeading(st, 's1', '')!.doc)[1].runs).toEqual([]);
  });
});
