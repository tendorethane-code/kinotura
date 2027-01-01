import { EditorState } from 'prosemirror-state';
import type { DecorationSet } from 'prosemirror-view';
import { describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { marksPlugin, setMarks, type MarksConfig } from '../src/editor/marks';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { serializeFdx } from '../src/fdx/fdx';
import { serializeFountain } from '../src/fountain/fountain';
import { paginate } from '../src/layout/paginate';
import { inOrder, orNone, plain, quoteRange, speechColors, toggleBookmark } from '../src/model/marks';
import { makeParagraph, type ElementType, type Paragraph } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';
import { parseProject } from '../src/project';

const P = (t: ElementType, s: string, id: string): Paragraph => ({ ...makeParagraph(t, s), id });
const ps = [P('scene', 'INT. A', 's'), P('action', 'Ratih masuk. Ratih duduk.', 'a'), P('character', 'RATIH (V.O.)', 'c1'), P('parenthetical', '(pelan)', 'k'), P('dialogue', 'Halo semua.', 'd1'), P('action', 'Diam.', 'a2'), P('character', 'BUDI & RATIH', 'c2'), P('dialogue', 'Ya.', 'd2'), P('character', 'BUDI', 'c3'), P('dialogue', 'Tidak.', 'd3')];
const people = { RATIH: { color: '#3f6fd8' }, BUDI: { color: 'red' } };

/** The plugin without a browser: a stand-in view that only keeps the state. */
function editor() {
  setActiveScript({ format: 'film' });
  const plugin = marksPlugin();
  const view = { composing: false, state: EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }), plugins: [plugin] }), dispatch(tr: EditorState['tr']) { this.state = this.state.apply(tr); } };
  const set = (c: MarksConfig) => setMarks(view as never, c);
  const found = () => (plugin.getState(view.state)!.set as DecorationSet).find().map((d) => [d.from, d.to, view.state.doc.textBetween(d.from, d.to)] as const);
  return { view, set, found };
}

describe('comments, bookmarks, character colours', () => {
  it('colours a speech from its cue to the end; a bad colour and a character without one stay plain', () => {
    expect([...speechColors(plain(ps), people)]).toEqual([2, 3, 4, 6, 7].map((i) => [i, '#3f6fd8']));
    expect(speechColors(plain(ps), { BUDI: {} }).size).toBe(0);
  });

  it('lists in script order, those without a paragraph last', () => {
    const c = [{ para: 'd3', at: 1 }, { para: 'gone', at: 0 }, { para: 'a', at: 9 }, { para: 'a', at: 2 }];
    expect(inOrder(c, ps).map((x) => [x.item.para, x.para, x.item.at])).toEqual([['a', 1, 2], ['a', 1, 9], ['d3', 9, 1], ['gone', -1, 0]]);
  });

  it('finds the quoted words, or nothing once they changed', () => {
    expect(quoteRange('Halo semua.', 'semua')).toEqual([5, 10]);
    expect(quoteRange('Halo.', 'semua')).toBeNull();
    expect(quoteRange('Halo.', undefined)).toBeNull();
  });

  it('a bookmark goes on and off; an empty list is no list', () => {
    const on = toggleBookmark([], 'a', 'm');
    expect(on).toEqual({ list: [{ id: 'm', para: 'a' }], added: true });
    expect(orNone(toggleBookmark(on.list, 'a', 'x').list)).toBeUndefined();
  });

  it('highlights follow the words while typing, and the document is never changed', () => {
    const { view, set, found } = editor();
    const before = JSON.stringify(docToParagraphs(view.state.doc));
    set({ comments: [{ id: 'k1', para: 'd1', quote: 'semua', text: 'x', at: 1 }, { id: 'k2', para: 'a', text: 'y', at: 1, done: true }], bookmarks: [{ id: 'm', para: 'a2' }] });
    expect(found().filter((d) => d[2]).map((d) => d[2])).toEqual(['semua']);
    expect(JSON.stringify(docToParagraphs(view.state.doc))).toBe(before);
    view.dispatch(view.state.tr.insertText('XX ', 1));
    expect(found().filter((d) => d[2]).map((d) => d[2])).toEqual(['semua']);
    set({ comments: [], bookmarks: [] });
    expect(found()).toEqual([]);
  });

  it('while a word is being composed nothing is dispatched', () => {
    const { view, set } = editor();
    view.composing = true;
    const s = view.state;
    set({ comments: [], bookmarks: [{ id: 'm', para: 'a' }] });
    expect(view.state).toBe(s);
  });

  it('never reaches .fdx or Fountain', () => {
    const script = { title: 'T', paragraphs: ps };
    const more = { ...script, comments: [{ id: 'c', para: 'a', text: 'RAHASIA', at: 1 }], bookmarks: [{ id: 'm', para: 'a', label: 'RAHASIA' }], highlight: true, people: { RATIH: { color: '#3f6fd8', notes: 'RAHASIA' } } };
    expect(serializeFdx(more)).toBe(serializeFdx(script));
    expect(serializeFountain(more)).toBe(serializeFountain(script));
  });

  it('a damaged comment in a project file does not break the panel', () => {
    const [r] = parseProject(JSON.stringify({ kinotura: 1, scripts: [{ id: 'r', title: 'T', script: { title: 'T', paragraphs: ps, highlight: 'ya', comments: [{ id: 'c', at: 'x', replies: [null, { id: 'r', text: 'ok' }, { id: 5 }] }, 7], bookmarks: [{ id: 'm' }, 'x'] } }] }));
    expect(r.script.comments).toEqual([{ id: 'c', para: '', text: '', at: 0, replies: [{ id: 'r', text: 'ok' }] }]);
    expect(r.script.bookmarks).toEqual([{ id: 'm', para: '' }]);
    expect(r.script.highlight).toBeUndefined();
  });

  it('the rehearsal PDF has the same pages, with colour behind the chosen speeches only', async () => {
    const l = paginate(ps);
    const plainPdf = await layoutToPdf(l, { title: 'T' });
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await layoutToPdf(l, { title: 'T', highlight: speechColors(plain(ps), people) });
    const count = async (b: Uint8Array) => (await PDFDocument.load(b)).getPageCount();
    expect(await count(pdf)).toBe(await count(plainPdf));
    expect(pdf.length).toBeGreaterThan(plainPdf.length);
    expect((await layoutToPdf(l, { title: 'T', highlight: new Map() })).length).toBe(plainPdf.length);
  });
});
