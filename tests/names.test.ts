import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { LAID_OUT, mentionsOf, namesPlugin, nameWords } from '../src/editor/names';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { makeParagraph } from '../src/model/types';

const ps = [makeParagraph('scene', 'INT. RUMAH RATIH - PAGI'), makeParagraph('action', 'Ratih menatap bunga dari Bunga. Ratihlah pelakunya, bukan Ratihan.'), makeParagraph('character', "PAK BUDI & RATIH (CONT'D)"), makeParagraph('dialogue', "Budi's, kata Pak Budi."), makeParagraph('character', 'BUNGA'), makeParagraph('dialogue', 'Ya.')];

describe('names and the spell checker', () => {
  const words = nameWords(scriptToDoc({ title: '', paragraphs: ps }));
  it('takes the words of every speaking name, without extensions', () => expect(words).toEqual(['BUNGA', 'RATIH', 'BUDI', 'PAK']));
  it('finds them with a capital and a usual ending, never inside another word', () => {
    const got = (t: string) => mentionsOf(t, words).map(([a, b]) => t.slice(a, b));
    expect(got('Ratih menatap bunga dari Bunga. Ratihlah pelakunya, bukan Ratihan.')).toEqual(['Ratih', 'Bunga', 'Ratihlah']);
    expect(got("Budi's, kata Pak Budi.")).toEqual(["Budi's", 'Pak', 'Budi']);
    expect(mentionsOf('Ratih', [])).toEqual([]);
  });
  it('marks them in the editor, follows typing, learns a new name; the document stays as it is', () => {
    const plugin = namesPlugin();
    const view = { composing: false, isDestroyed: false, state: EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }), plugins: [plugin] }), dispatch(tr: EditorState['tr']) { this.state = this.state.apply(tr); } };
    const laidOut = () => view.dispatch(view.state.tr.setMeta(LAID_OUT, true));
    const found = () => plugin.getState(view.state)!.set.find().map((d) => view.state.doc.textBetween(d.from, d.to));
    const before = JSON.stringify(docToParagraphs(view.state.doc));
    expect(found()).toEqual([]);
    laidOut();
    expect(found()).toEqual(['RATIH', 'Ratih', 'Bunga', 'Ratihlah', "Budi's", 'Pak', 'Budi']);
    view.dispatch(view.state.tr.insertText('Nah ', 1));
    expect(found()[0]).toBe('RATIH');
    expect(JSON.stringify(docToParagraphs(view.state.tr.delete(1, 5).doc))).toBe(before);
    const end = view.state.doc.content.size;
    view.dispatch(view.state.tr.insert(end, scriptToDoc({ title: '', paragraphs: [makeParagraph('character', 'JOKO'), makeParagraph('dialogue', 'Aku Joko.')] }).content));
    laidOut();
    expect(found().at(-1)).toBe('Joko');
    view.dispatch(view.state.tr.setMeta(plugin, [1, 3]));
    expect(found()).toEqual(['Ratih', 'Bunga', 'Ratihlah', "Budi's", 'Pak', 'Budi']);
  });
});
