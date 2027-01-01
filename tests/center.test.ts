import { EditorState, TextSelection, type Command } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { autoDetect, enterCommand, isCentered, toggleCenter } from '../src/editor/commands';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { parseFountain, serializeFountain } from '../src/fountain/fountain';
import { paginate } from '../src/layout/paginate';
import { specsFor } from '../src/model/elements';
import { makeParagraph, paragraphText, type Paragraph, type Script } from '../src/model/types';

const script = (...ps: Paragraph[]): Script => ({ title: 'Uji', format: 'film', paragraphs: ps });
function open(s: Script, para: number, at = 0): EditorState {
  setActiveScript(s);
  const doc = scriptToDoc(s);
  let pos = 1;
  for (let i = 0; i < para; i++) pos += doc.child(i).nodeSize;
  return EditorState.create({ doc, selection: TextSelection.create(doc, pos + at) });
}
const run = (st: EditorState, c: Command): EditorState => {
  let out = st;
  c(st, (tr) => (out = st.apply(tr)));
  return out;
};
const scene = makeParagraph('scene', 'INT. RUMAH - MALAM');

describe('writing in the middle of the page', () => {
  it('an empty line is centred, typed and left: the next line is a normal Action', () => {
    let st = run(open(script(scene, makeParagraph('action', '')), 1), toggleCenter);
    st = st.apply(st.tr.insertText('THE END'));
    st = run(st, enterCommand);
    const ps = docToParagraphs(st.doc);
    expect(ps.map((p) => p.type)).toEqual(['scene', 'action', 'action']);
    expect(ps[1].extraAttrs).toEqual({ Alignment: 'Center' });
    expect(ps[2].extraAttrs).toBeUndefined();
  });

  it('THE END and its Indonesian forms never become a character cue; names still do', () => {
    for (const t of ['THE END', 'TAMAT', 'SELESAI', 'BERSAMBUNG', 'TO BE CONTINUED']) {
      const s = script(scene, makeParagraph('action', t));
      expect(docToParagraphs(run(open(s, 1, t.length), enterCommand).doc)[1].type, t).toBe('action');
    }
    expect(docToParagraphs(run(open(script(scene, makeParagraph('action', 'TAMARA')), 1, 6), enterCommand).doc)[1].type).toBe('character');
  });

  it('a centred line is not turned into something else while typing or on Enter', () => {
    const p = { ...makeParagraph('action', 'JAKARTA 1998'), extraAttrs: { Alignment: 'Center' } };
    expect(docToParagraphs(run(open(script(scene, p), 1, 12), enterCommand).doc)[1].type).toBe('action');
    const q = { ...makeParagraph('action', 'INT. '), extraAttrs: { Alignment: 'Center' } };
    expect(autoDetect(open(script(scene, q), 1, 5))).toBeUndefined();
  });

  it('pressing it twice gives back exactly what was there, other .fdx attributes included', () => {
    const p = { ...makeParagraph('action', 'Judul'), extraAttrs: { SpaceBefore: '24', StartsNewPage: 'Yes' } };
    const before = open(script(scene, p), 1);
    const on = run(before, toggleCenter);
    expect(docToParagraphs(on.doc)[1].extraAttrs).toEqual({ SpaceBefore: '24', StartsNewPage: 'Yes', Alignment: 'Center' });
    expect(run(on, toggleCenter).doc.eq(before.doc)).toBe(true);
  });

  it('a New Act is centred by its element: the button reads as on, and turns it left', () => {
    const st = open(script(makeParagraph('act', 'ACT ONE')), 0);
    expect(isCentered('act', null)).toBe(true);
    const off = docToParagraphs(run(st, toggleCenter).doc)[0];
    expect(off.extraAttrs).toEqual({ Alignment: 'Left' });
    expect(off.type).toBe('act');
  });

  it('a stray cue becomes Action, a real cue with dialogue and a scene heading keep their element', () => {
    const s = script(scene, makeParagraph('character', 'THE END'), makeParagraph('action', 'x'), makeParagraph('character', 'RATIH'), makeParagraph('dialogue', 'Ya.'));
    expect(docToParagraphs(run(open(s, 1), toggleCenter).doc)[1].type).toBe('action');
    expect(docToParagraphs(run(open(s, 3), toggleCenter).doc)[3].type).toBe('character');
    expect(docToParagraphs(run(open(s, 0), toggleCenter).doc)[0].type).toBe('scene');
  });

  it('several selected lines are centred together', () => {
    const s = script(scene, makeParagraph('action', 'Satu'), makeParagraph('action', 'Dua'), makeParagraph('action', 'Tiga'));
    let st = open(s, 1);
    st = st.apply(st.tr.setSelection(TextSelection.create(st.doc, st.selection.from, st.doc.content.size - 7)));
    const ps = docToParagraphs(run(st, toggleCenter).doc);
    expect(ps.map((p) => p.extraAttrs?.Alignment)).toEqual([undefined, 'Center', 'Center', undefined]);
  });

  it('prints in the middle of the text area and survives .fdx and Fountain', () => {
    const s = script(scene, { ...makeParagraph('action', 'THE END'), extraAttrs: { Alignment: 'Center' } });
    const line = paginate(s.paragraphs, { specs: specsFor(s) }).pages[0].lines.find((l) => l?.text === 'THE END')!;
    expect(line.left + 0.35).toBeCloseTo(4.5, 5); // the text area runs from 1.5in to 7.5in
    const fdx = parseFdx(serializeFdx(s), 'x').script.paragraphs;
    expect(fdx.find((p) => paragraphText(p) === 'THE END')).toMatchObject({ type: 'action', extraAttrs: { Alignment: 'Center' } });
    const text = serializeFountain(s);
    expect(text).toContain('>THE END<');
    expect(parseFountain(text, 'x').script.paragraphs.find((p) => paragraphText(p) === 'THE END')).toMatchObject({ type: 'action', extraAttrs: { Alignment: 'Center' } });
  });
});
