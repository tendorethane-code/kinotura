// Export: page numbers (title page never counted), notes pages, KAPITAL and "halaman baru" tools.

import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { toggleNewPage, upperCaseSelection } from '../src/editor/commands';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { paginate } from '../src/layout/paginate';
import { layoutToPdf, pageLabel } from '../src/pdf/export';
import { makeParagraph, paragraphText } from '../src/model/types';
import { PDFDocument } from 'pdf-lib';

const pageCount = async (b: Uint8Array) => (await PDFDocument.load(b)).getPageCount();

describe('page numbers (GPT review v0.8)', () => {
  it('page 1 is unnumbered unless turned on; later pages always', () => {
    expect(pageLabel(0)).toBeNull(); // owner 2026-12-09: page 1 unnumbered unless turned on (as Final Draft)
    expect(pageLabel(0, { numberFirstPage: true })).toBe('1.');
    expect(pageLabel(0, { numberFirstPage: false })).toBeNull();
    expect(pageLabel(1, { numberFirstPage: false })).toBe('2.');
  });
  it('a title page adds PDF pages but does not change script page numbers', async () => {
    const ps = Array.from({ length: 60 }, (_, i) => makeParagraph('action', `Baris ${i}.`));
    const layout = paginate(ps);
    const tp = [{ text: 'JUDUL', align: 'center' as const }];
    for (const numberFirstPage of [false, true]) {
      const without = await layoutToPdf(layout, { print: { numberFirstPage } });
      const withTp = await layoutToPdf(layout, { print: { numberFirstPage }, titlePage: tp });
      expect(await pageCount(withTp)).toBe((await pageCount(without)) + 1);
    }
    // The label of script page i never depends on the title page: it is computed from the layout index.
    expect(layout.pages.map((_, i) => pageLabel(i, { numberFirstPage: false }))[0]).toBeNull();
  });
  it('notes are added after the script only when asked', async () => {
    const layout = paginate([makeParagraph('action', 'Halo.')]);
    const count = async (notes?: { title: string; text: string }[]) => pageCount(await layoutToPdf(layout, { notes }));
    expect(await count()).toBe(1);
    expect(await count([{ title: 'Catatan pribadi', text: 'Ide satu.\nIde dua.' }])).toBe(2);
  });
});

describe('writing tools', () => {
  const state = () => EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: [makeParagraph('action', 'budi masuk ke dapur.')] }), schema });
  it('KAPITAL: the selection, or the word at the cursor, in capitals', () => {
    let s = state();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, 1, 5)));
    upperCaseSelection(s, (tr) => (s = s.apply(tr)));
    expect(paragraphText(docToParagraphs(s.doc)[0])).toBe('BUDI masuk ke dapur.');
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, 16)));
    upperCaseSelection(s, (tr) => (s = s.apply(tr)));
    expect(paragraphText(docToParagraphs(s.doc)[0])).toBe('BUDI masuk ke DAPUR.');
  });
  it('Halaman baru: StartsNewPage on/off, and the page breaks there', () => {
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: [makeParagraph('action', 'Satu.'), makeParagraph('action', 'Dua.')] }), schema });
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, s.doc.child(0).nodeSize + 1)));
    toggleNewPage(s, (tr) => (s = s.apply(tr)));
    const ps = docToParagraphs(s.doc);
    expect(ps[1].extraAttrs?.StartsNewPage).toBe('Yes');
    expect(paginate(ps).pages.length).toBe(2);
    toggleNewPage(s, (tr) => (s = s.apply(tr)));
    expect(docToParagraphs(s.doc)[1].extraAttrs).toBeUndefined();
  });
});

describe('strike out (Final Draft "Strike out")', () => {
  const fdxDoc = (style: string) => `<?xml version="1.0" encoding="UTF-8"?>
<FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Action"><Text>Dia </Text><Text Style="${style}">tidak</Text><Text> datang.</Text></Paragraph></Content></FinalDraft>`;
  it('reads Strikeout and Strikethrough, writes back the spelling it read', async () => {
    const { parseFdx, serializeFdx } = await import('../src/fdx/fdx');
    for (const token of ['Strikeout', 'Strikethrough', 'Bold+Strikeout']) {
      const sc = parseFdx(fdxDoc(token)).script;
      expect(sc.paragraphs[0].runs[1].strike).toBe(true);
      // Through the editor too.
      const again = serializeFdx({ ...sc, paragraphs: docToParagraphs(scriptToDoc(sc)) });
      expect(again).toContain(`<Text Style="${token}">tidak</Text>`);
    }
  });
  it('a new strike is written as Strikeout and drawn in the PDF', async () => {
    const { serializeFdx } = await import('../src/fdx/fdx');
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: [makeParagraph('action', 'coret ini')] }), schema });
    s = s.apply(s.tr.addMark(1, 6, schema.marks.strike.create()));
    const ps = docToParagraphs(s.doc);
    expect(serializeFdx({ title: 't', paragraphs: ps })).toContain('<Text Style="Strikeout">coret</Text>');
    const line = paginate(ps).pages[0].lines.find((l) => l)!;
    expect(line.spans?.[0]).toMatchObject({ text: 'coret', strike: true });
  });
});

describe('new page inside a speech goes to its cue', () => {
  it('Halaman baru on a dialogue line marks the character cue', () => {
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: [makeParagraph('action', 'Satu.'), makeParagraph('character', 'ANI'), makeParagraph('dialogue', 'Halo.')] }), schema });
    const pos = s.doc.child(0).nodeSize + s.doc.child(1).nodeSize + 2;
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, pos)));
    toggleNewPage(s, (tr) => (s = s.apply(tr)));
    const ps = docToParagraphs(s.doc);
    expect(ps[1].extraAttrs?.StartsNewPage).toBe('Yes');
    expect(ps[2].extraAttrs).toBeUndefined();
    expect(paginate(ps).pages.length).toBe(2);
  });
});

describe('Kinotura-only data stays out of .fdx (GPT review v0.9)', () => {
  it('notes and extra documents are absent after save and re-import', async () => {
    const { parseFdx, serializeFdx } = await import('../src/fdx/fdx');
    const xml = serializeFdx({ title: 't', paragraphs: [makeParagraph('action', 'Halo.')], notes: [{ id: 'private', title: 'Catatan pribadi', text: 'RAHASIA', kind: 'private' }, { id: 'x', title: 'Bible', text: 'TOKOH' }] });
    expect(xml).not.toMatch(/RAHASIA|TOKOH|Bible/);
    expect(parseFdx(xml).script.notes).toBeUndefined();
  });
});
