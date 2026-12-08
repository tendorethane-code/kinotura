// Revision mode: which edits mark a paragraph, and RevisionID / <Revisions> through .fdx.
// Covers GPT's v0.4 review (element change, bold, mixed RevisionIDs, <Revisions> of an imported file)
// and Gemini's guesses (selection across paragraphs, undo/redo, split/merge, replace all).

import { toggleMark } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { EditorState, TextSelection, type Command, type Transaction } from 'prosemirror-state';
import { beforeEach, describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { applyType, enterCommand } from '../src/editor/commands';
import { replaceAll } from '../src/editor/find';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { flushRevisionMarks, pendingChanged, revisionPlugin, uniqueIdsPlugin } from '../src/editor/view';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { clearRevision } from '../src/model/revisions';
import { makeParagraph, paragraphText, type ElementType } from '../src/model/types';

const P = (t: ElementType, s: string) => makeParagraph(t, s);
const base = () => [
  P('scene', 'INT. DAPUR — MALAM'),
  P('action', 'Rani menyalakan kompor.'),
  P('character', 'RANI'),
  P('dialogue', 'Siapa di sana?'),
  P('action', 'Tidak ada jawaban.'),
];

function editor() {
  const doc = scriptToDoc({ title: 't', paragraphs: base() });
  return EditorState.create({ doc, schema, plugins: [history(), uniqueIdsPlugin(), revisionPlugin()] });
}
/** Position just inside paragraph i, plus an offset into its text. */
function at(s: EditorState, i: number, offset = 0): number {
  let pos = 0;
  for (let k = 0; k < i; k++) pos += s.doc.child(k).nodeSize;
  return pos + 1 + offset;
}
function run(s: EditorState, cmd: Command): EditorState {
  let out = s;
  cmd(s, (tr: Transaction) => (out = s.apply(tr)));
  return out;
}
const revs = (s: EditorState) => docToParagraphs(s.doc).map((p) => p.revision ?? 0);
const texts = (s: EditorState) => docToParagraphs(s.doc).map(paragraphText);

describe('revision mode in the editor', () => {
  beforeEach(() => setActiveScript({ revisionMode: { active: true, set: 2 } }));

  it('marks an element change (Action → Scene Heading)', () => {
    const s = editor();
    const s2 = s.apply(applyType(s.tr, at(s, 1) - 1, 'scene'));
    expect(revs(s2)).toEqual([0, 2, 0, 0, 0]);
  });

  it('marks bold on and bold off', () => {
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, at(s, 3), at(s, 3, 5))));
    s = run(s, toggleMark(schema.marks.strong));
    expect(revs(s)).toEqual([0, 0, 0, 2, 0]);
    // Off again, on a paragraph not yet marked: bold first without revision mode, then remove it.
    setActiveScript({ revisionMode: { active: false, set: 2 } });
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, at(s, 4), at(s, 4, 5))));
    s = run(s, toggleMark(schema.marks.strong));
    expect(revs(s)).toEqual([0, 0, 0, 2, 0]);
    setActiveScript({ revisionMode: { active: true, set: 3 } });
    s = run(s, toggleMark(schema.marks.strong));
    expect(revs(s)).toEqual([0, 0, 0, 2, 3]);
  });

  it('Enter at the end of a line does not mark it; the new line is marked once it has text', () => {
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, at(s, 1, 'Rani menyalakan kompor.'.length))));
    s = run(s, enterCommand);
    expect(revs(s)).toEqual([0, 0, 0, 0, 0, 0]);
    s = s.apply(s.tr.insertText('Api menyala.'));
    expect(texts(s)[2]).toBe('Api menyala.');
    expect(revs(s)).toEqual([0, 0, 2, 0, 0, 0]);
  });

  it('splitting a line marks both halves; merging marks the result', () => {
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, at(s, 1, 4))));
    s = run(s, enterCommand);
    expect(texts(s).slice(1, 3)).toEqual(['Rani', ' menyalakan kompor.']);
    expect(revs(s)).toEqual([0, 2, 2, 0, 0, 0]);
    setActiveScript({ revisionMode: { active: true, set: 4 } });
    // Delete from the middle of the dialogue to the middle of the next action (selection across lines).
    s = s.apply(s.tr.delete(at(s, 4, 5), at(s, 5, 6)));
    expect(texts(s)[4]).toBe('Siapaada jawaban.');
    expect(revs(s)).toEqual([0, 2, 2, 0, 4]);
  });

  it('deleting a whole paragraph marks the line where it was (Final Draft user guide 13)', () => {
    let s = editor();
    s = s.apply(s.tr.delete(at(s, 1) - 1, at(s, 2) - 1)); // remove "Rani menyalakan kompor." entirely
    expect(texts(s)).toEqual(['INT. DAPUR — MALAM', 'RANI', 'Siapa di sana?', 'Tidak ada jawaban.']);
    expect(revs(s)).toEqual([0, 2, 0, 0]);
    // The last paragraph: the one before it is marked.
    s = editor();
    s = s.apply(s.tr.delete(at(s, 4) - 1, s.doc.content.size));
    expect(revs(s)).toEqual([0, 0, 0, 2]);
  });

  it('Backspace at the start of a line joins it to the line before: only that one is marked', () => {
    let s = editor();
    s = s.apply(s.tr.join(at(s, 4) - 1));
    expect(texts(s)[3]).toBe('Siapa di sana?Tidak ada jawaban.');
    expect(revs(s)).toEqual([0, 0, 0, 2]);
  });

  it('undo removes the mark with the text, redo brings both back', () => {
    let s = editor();
    s = s.apply(s.tr.insertText('!', at(s, 3, 'Siapa di sana?'.length)));
    expect(revs(s)).toEqual([0, 0, 0, 2, 0]);
    s = run(s, undo);
    expect(texts(s)[3]).toBe('Siapa di sana?');
    expect(revs(s)).toEqual([0, 0, 0, 0, 0]);
    s = run(s, redo);
    expect(texts(s)[3]).toBe('Siapa di sana?!');
    expect(revs(s)).toEqual([0, 0, 0, 2, 0]);
  });

  it('does not touch a paragraph while an IME composes; marks it when the word is done, in the same undo step', () => {
    let composing = true;
    const plugin = revisionPlugin({ composing: () => composing });
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: base() }), schema, plugins: [history(), uniqueIdsPlugin(), plugin] });
    s = s.apply(s.tr.insertText('ka', at(s, 3, 'Siapa di sana?'.length)));
    expect(revs(s)).toEqual([0, 0, 0, 0, 0]);
    composing = false; // compositionend: what the plugin view does
    const tr = flushRevisionMarks(s, pendingChanged(s.doc, plugin.spec.pending))!;
    s = s.apply(tr.setMeta('appendedTransaction', tr));
    expect(revs(s)).toEqual([0, 0, 0, 2, 0]);
    s = run(s, undo);
    expect(texts(s)[3]).toBe('Siapa di sana?');
    expect(revs(s)).toEqual([0, 0, 0, 0, 0]);
  });

  it('a cancelled composition (text back as it was) leaves no mark (GPT review v0.6)', () => {
    let composing = true;
    const plugin = revisionPlugin({ composing: () => composing });
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: base() }), schema, plugins: [history(), uniqueIdsPlugin(), plugin] });
    const end = at(s, 3, 'Siapa di sana?'.length);
    s = s.apply(s.tr.insertText('ka', end)); // intermediate composition text
    s = s.apply(s.tr.delete(end, end + 2)); // Escape: composition cancelled
    expect(plugin.spec.pending.size).toBe(1);
    composing = false;
    expect(flushRevisionMarks(s, pendingChanged(s.doc, plugin.spec.pending))).toBeNull();
    expect(revs(s)).toEqual([0, 0, 0, 0, 0]);
    expect(plugin.spec.pending.size).toBe(0);
  });

  it('split and merge during a composition mark the right paragraphs at compositionend (GPT review v0.6)', () => {
    let composing = true;
    const plugin = revisionPlugin({ composing: () => composing });
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: base() }), schema, plugins: [history(), uniqueIdsPlugin(), plugin] });
    // Split "Rani menyalakan kompor." after "Rani" (new id for the second half), then join lines 3 and 4.
    s = s.apply(s.tr.split(at(s, 1, 4)));
    expect(texts(s).slice(1, 3)).toEqual(['Rani', ' menyalakan kompor.']);
    s = s.apply(s.tr.join(at(s, 5) - 1));
    expect(texts(s)[4]).toBe('Siapa di sana?Tidak ada jawaban.');
    expect(revs(s)).toEqual([0, 0, 0, 0, 0]); // nothing touched mid-composition
    composing = false;
    const tr = flushRevisionMarks(s, pendingChanged(s.doc, plugin.spec.pending));
    s = s.apply(tr!);
    // Both halves of the split and the merged line; untouched lines stay unmarked.
    expect(texts(s)).toEqual(['INT. DAPUR — MALAM', 'Rani', ' menyalakan kompor.', 'RANI', 'Siapa di sana?Tidak ada jawaban.']);
    expect(revs(s)).toEqual([0, 2, 2, 0, 2]);
  });

  it('replace all marks only the paragraphs that had a match', () => {
    const s = editor();
    const { tr, count } = replaceAll(s, 'Rani', 'Sekar', true);
    expect(count).toBe(1);
    expect(revs(s.apply(tr))).toEqual([0, 2, 0, 0, 0]);
  });

  it('marks nothing while revision mode is off', () => {
    setActiveScript({ revisionMode: { active: false, set: 2 } });
    const s = editor();
    const s2 = s.apply(applyType(s.tr.insertText('x', at(s, 1)), at(s, 1) - 1, 'scene'));
    expect(revs(s2)).toEqual([0, 0, 0, 0, 0]);
  });
});

const fdx = (body: string, extra = '') => `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="5">
  <Content>
${body}
  </Content>${extra}
</FinalDraft>`;

describe('RevisionID and <Revisions> through .fdx', () => {
  const mixed = fdx(
    '    <Paragraph Type="Action"><Text RevisionID="1">Pintu terbuka. </Text><Text RevisionID="2">Angin masuk.</Text><Text> Lilin padam.</Text></Paragraph>\n' +
      '    <Paragraph Type="Action"><Text RevisionID="1">Gelap.</Text></Paragraph>',
  );

  it('keeps different RevisionIDs inside one paragraph exactly as they were', () => {
    const { script } = parseFdx(mixed);
    expect(script.paragraphs.map((p) => p.revision)).toEqual([2, 1]);
    const xml = serializeFdx(script);
    expect(xml).toContain('<Text RevisionID="1">Pintu terbuka. </Text><Text RevisionID="2">Angin masuk.</Text><Text> Lilin padam.</Text>');
    expect(xml).toContain('<Text RevisionID="1">Gelap.</Text>');
    // And through the editor (the IDs ride on the text, like other unknown attributes).
    const again = serializeFdx({ ...script, paragraphs: docToParagraphs(scriptToDoc(script)) });
    expect(again).toBe(xml);
  });

  it('a mixed paragraph edited in revision mode becomes one revision; clearing removes all IDs', () => {
    setActiveScript({ revisionMode: { active: true, set: 3 } });
    const { script } = parseFdx(mixed);
    let s = EditorState.create({ doc: scriptToDoc(script), schema, plugins: [history(), uniqueIdsPlugin(), revisionPlugin()] });
    s = s.apply(s.tr.insertText('Brak. ', 1));
    const paras = docToParagraphs(s.doc);
    expect(paras.map((p) => p.revision)).toEqual([3, 1]);
    const xml = serializeFdx({ ...script, paragraphs: paras });
    expect(xml).toContain('<Text RevisionID="3">Brak. Pintu terbuka. Angin masuk. Lilin padam.</Text>');
    const cleared = serializeFdx({ ...script, paragraphs: parseFdx(mixed).script.paragraphs.map(clearRevision) });
    expect(cleared).not.toContain('RevisionID');
  });

  it('reads <Revisions> into revision mode and updates it in place, keeping what it does not know', () => {
    const file = fdx(
      '    <Paragraph Type="Action"><Text RevisionID="1">Gelap.</Text></Paragraph>',
      '\n  <Revisions ActiveSet="1" Location="7.75" RevisionMode="Yes" ShowAllMarks="No" Custom="x">\n' +
        '    <Revision Color="#000000000000" ID="1" Mark="*" Name="Revision 1" Style=""/>\n' +
        '    <Unknown/>\n  </Revisions>',
    );
    const { script } = parseFdx(file);
    expect(script.revisionMode).toEqual({ active: true, set: 1 });
    // Unchanged: written back as it was.
    expect(serializeFdx(script)).toContain('<Revisions ActiveSet="1" Location="7.75" RevisionMode="Yes" ShowAllMarks="No" Custom="x">');
    // Owner switches to set 2 and turns the mode off.
    const out = serializeFdx({ ...script, revisionMode: { active: false, set: 2 }, paragraphs: [{ ...script.paragraphs[0], revision: 2 }] });
    expect(out).toContain('<Revisions ActiveSet="2" Location="7.75" RevisionMode="No" ShowAllMarks="No" Custom="x">');
    expect(out).toContain('<Revision Color="#000000000000" ID="1" Mark="*" Name="Revision 1" Style=""/>');
    expect(out).toContain('<Unknown/>');
    expect(out).toMatch(/<Revision ID="2" Mark="\*" Name="Pink"\/>/);
    expect(out.match(/<Revisions /g)).toHaveLength(1);
  });

  it('adds <Revisions> to an imported file that had none once it has revisions', () => {
    const { script } = parseFdx(fdx('    <Paragraph Type="Action"><Text>Gelap.</Text></Paragraph>', '\n  <PageLayout TopMargin="72"/>'));
    expect(script.revisionMode).toBeUndefined();
    expect(serializeFdx(script)).not.toContain('<Revisions');
    const out = serializeFdx({ ...script, revisionMode: { active: true, set: 1 }, paragraphs: [{ ...script.paragraphs[0], revision: 1 }] });
    expect(out).toMatch(/<Revisions ActiveSet="1" Location="7.75" RevisionMode="Yes"><Revision ID="1" Mark="\*" Name="Blue"\/><\/Revisions>\s*<PageLayout/);
    expect(parseFdx(out).script.revisionMode).toEqual({ active: true, set: 1 });
  });
});
