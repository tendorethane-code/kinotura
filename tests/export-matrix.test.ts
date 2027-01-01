// GPT review of 04eaaaf: forced page breaks on speech parts, KAPITAL with revision mode, and every
// combination of the PDF content checkboxes.

import { history, redo, undo } from 'prosemirror-history';
import { EditorState, TextSelection } from 'prosemirror-state';
import { PDFDocument } from 'pdf-lib';
import { beforeEach, describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { upperCaseSelection } from '../src/editor/commands';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { revisionPlugin, uniqueIdsPlugin } from '../src/editor/view';
import { serializeFountain } from '../src/fountain/fountain';
import { paginate } from '../src/layout/paginate';
import { pdfParts } from '../src/pdf/compose';
import { layoutToPdf } from '../src/pdf/export';
import { makeParagraph, paragraphText, type ElementType, type Paragraph, type Script } from '../src/model/types';

const P = (t: ElementType, s: string, attrs?: Record<string, string>): Paragraph => ({ ...makeParagraph(t, s), ...(attrs ? { extraAttrs: attrs } : {}) });
const NEW = { StartsNewPage: 'Yes' };

describe('forced page break on a speech part (imported StartsNewPage)', () => {
  const speech = (cueAttrs?: Record<string, string>, partAttrs?: Record<string, string>): Script => ({
    title: 't',
    paragraphs: [P('action', 'Rani menunggu.'), P('character', 'RANI', cueAttrs), P('parenthetical', '(pelan)'), P('dialogue', 'Siapa di sana?', partAttrs)],
  });

  it('Fountain writes === once, before the cue, and never between the cue and its lines', () => {
    for (const s of [speech(undefined, NEW), speech(NEW, NEW), speech(NEW)]) {
      const out = serializeFountain(s);
      expect(out.match(/===/g)?.length).toBe(1);
      expect(out).toContain('===\n\nRANI\n(pelan)\nSiapa di sana?');
    }
    expect(serializeFountain(speech())).not.toContain('===');
  });

  it('serializing does not change the script', () => {
    const s = speech(undefined, NEW);
    const before = JSON.stringify(s);
    serializeFountain(s);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('pagination moves the whole speech to a new page', () => {
    const pages = paginate(speech(undefined, NEW).paragraphs).pages;
    expect(pages.length).toBe(2);
    const first = pages[1].lines.find((l) => l && !l.synthetic && l.text.trim());
    expect(first?.text.trim()).toBe('RANI');
  });
});

describe('KAPITAL with revision mode', () => {
  const editor = (text = 'budi masuk ke dapur.') =>
    EditorState.create({
      doc: scriptToDoc({ title: 't', paragraphs: [P('action', 'Pembuka.'), P('action', text)] }),
      schema,
      plugins: [history(), uniqueIdsPlugin(), revisionPlugin()],
    });
  const p2 = (s: EditorState) => s.doc.child(0).nodeSize + 1;
  const kapital = (s: EditorState) => {
    let out = s;
    upperCaseSelection(s, (tr) => (out = s.apply(tr)));
    return out;
  };
  const revs = (s: EditorState) => docToParagraphs(s.doc).map((p) => p.revision ?? 0);
  beforeEach(() => setActiveScript({ revisionMode: { active: true, set: 2 } }));

  it('a selection in capitals marks the paragraph', () => {
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, p2(s), p2(s) + 4)));
    s = kapital(s);
    expect(paragraphText(docToParagraphs(s.doc)[1])).toBe('BUDI masuk ke dapur.');
    expect(revs(s)).toEqual([0, 2]);
  });

  it('the word at the cursor in capitals marks the paragraph', () => {
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, p2(s) + 15)));
    s = kapital(s);
    expect(paragraphText(docToParagraphs(s.doc)[1])).toBe('budi masuk ke DAPUR.');
    expect(revs(s)).toEqual([0, 2]);
  });

  it('with revision mode off nothing is marked', () => {
    setActiveScript({ revisionMode: { active: false, set: 2 } });
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, p2(s), p2(s) + 4)));
    s = kapital(s);
    expect(revs(s)).toEqual([0, 0]);
  });

  it('bold and italic survive', () => {
    let s = editor();
    s = s.apply(s.tr.addMark(p2(s), p2(s) + 4, schema.marks.strong.create()).addMark(p2(s) + 5, p2(s) + 10, schema.marks.em.create()));
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, p2(s), p2(s) + 10)));
    s = kapital(s);
    const runs = docToParagraphs(s.doc)[1].runs;
    expect(runs.find((r) => r.text === 'BUDI')?.bold).toBe(true);
    expect(runs.find((r) => r.text === 'MASUK')?.italic).toBe(true);
  });

  it('undo brings back the casing and removes the mark', () => {
    let s = editor();
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, p2(s), p2(s) + 4)));
    s = kapital(s);
    undo(s, (tr) => (s = s.apply(tr)));
    expect(paragraphText(docToParagraphs(s.doc)[1])).toBe('budi masuk ke dapur.');
    expect(revs(s)).toEqual([0, 0]);
  });

  it('a letter that grows in capitals (ß → SS) is left as it is, so positions stay valid', () => {
    let s = editor('straße lama.');
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, p2(s), p2(s) + 12)));
    s = kapital(s);
    expect(paragraphText(docToParagraphs(s.doc)[1])).toBe('STRAßE LAMA.');
    expect(revs(s)).toEqual([0, 2]);
  });
});

describe('PDF content matrix (Export dialog)', () => {
  const full: Script = {
    title: 't',
    paragraphs: [P('scene', 'INT. DAPUR - MALAM'), P('action', 'Rani masuk.')],
    titlePage: { fields: { title: 'JAM DINDING', author: 'Penulis Uji' }, edited: true },
    notes: [
      { id: 'a', title: 'Catatan pribadi', text: 'Ide satu.', kind: 'private' },
      { id: 'b', title: 'Kosong', text: '   ' },
    ],
  };
  const pages = async (s: Script, o: { title: boolean; script: boolean; notes: boolean }) => {
    const parts = pdfParts(s, o);
    if (!parts) return 0;
    const layout = parts.script ? paginate(s.paragraphs) : { pages: [], breaks: [] };
    const bytes = await layoutToPdf(layout, { titlePage: parts.titlePage, notes: parts.notes });
    return (await PDFDocument.load(bytes)).getPageCount();
  };

  it('every combination prints exactly the ticked parts (title 1 page, script 1 page, one non-empty note 1 page)', async () => {
    for (const title of [false, true])
      for (const script of [false, true])
        for (const notes of [false, true]) {
          const expected = Number(title) + Number(script) + Number(notes);
          expect(await pages(full, { title, script, notes }), JSON.stringify({ title, script, notes })).toBe(expected);
        }
  });

  it('nothing ticked, or only empty parts, prints nothing', () => {
    const bare: Script = { title: 't', paragraphs: full.paragraphs, notes: [{ id: 'b', title: 'Kosong', text: ' ' }] };
    expect(pdfParts(full, { title: false, script: false, notes: false })).toBeNull();
    expect(pdfParts(bare, { title: true, script: false, notes: false })).toBeNull();
    expect(pdfParts(bare, { title: true, script: false, notes: true })).toBeNull();
    expect(pdfParts(bare, { title: true, script: true, notes: true })).toEqual({ script: true, titlePage: undefined, notes: undefined });
  });

  it('long notes run over several pages', async () => {
    const long: Script = { ...full, notes: [{ id: 'a', title: 'Riset', text: Array.from({ length: 150 }, (_, i) => `Baris riset ${i}.`).join('\n') }] };
    expect(await pages(long, { title: false, script: false, notes: true })).toBeGreaterThan(1);
  });
});

describe('scene numbers carried by an imported file', () => {
  it('"Nomori ulang" drops fixed numbers so "Mulai dari" applies to every scene', async () => {
    const { clearSceneNumbers, fixedSceneNumbers } = await import('../src/editor/commands');
    const ps = [P('scene', 'INT. A - MALAM', { Number: '1', Foo: 'x' }), P('action', 'Satu.'), P('scene', 'EXT. B - PAGI', { Number: '2' })];
    let s = EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: ps }), schema });
    expect(fixedSceneNumbers(s.doc)).toBe(2);
    const numbers = (pp: Paragraph[]) =>
      paginate(pp, { print: { sceneNumbers: true, sceneNumberStart: 10 } }).pages.flatMap((pg) => pg.lines.filter((l) => l?.sceneNumber).map((l) => l!.sceneNumber));
    expect(numbers(docToParagraphs(s.doc))).toEqual(['1', '2']);
    clearSceneNumbers(s, (tr) => (s = s.apply(tr)));
    expect(fixedSceneNumbers(s.doc)).toBe(0);
    expect(docToParagraphs(s.doc)[0].extraAttrs).toEqual({ Foo: 'x' });
    expect(numbers(docToParagraphs(s.doc))).toEqual(['10', '11']);
  });

  it('undo brings the numbers and other attributes back, redo renumbers, and .fdx never carries an old number', async () => {
    const { clearSceneNumbers } = await import('../src/editor/commands');
    const { serializeFdx, parseFdx } = await import('../src/fdx/fdx');
    const xml0 = serializeFdx({ title: 't', paragraphs: [P('scene', 'INT. A - MALAM', { Number: '41', Foo: 'x' }), P('action', 'Satu.'), P('scene', 'EXT. B - PAGI', { Number: '42A' })] });
    let s = EditorState.create({ doc: scriptToDoc(parseFdx(xml0).script), plugins: [history()] });
    const apply = (tr: typeof s.tr) => (s = s.apply(tr));
    const xml = () => serializeFdx({ title: 't', paragraphs: docToParagraphs(s.doc) });
    const attrs = () => docToParagraphs(s.doc).filter((p) => p.type === 'scene').map((p) => p.extraAttrs ?? {});
    const before = attrs();
    expect(before.map((a) => a.Number)).toEqual(['41', '42A']);
    clearSceneNumbers(s, apply);
    expect(xml()).not.toMatch(/Number="4/);
    expect(xml()).toContain('Foo="x"');
    undo(s, apply);
    expect(attrs()).toEqual(before);
    expect(xml()).toContain('Number="42A"');
    redo(s, apply);
    expect(attrs().some((a) => a.Number)).toBe(false);
    expect(xml()).not.toMatch(/Number="4/);
  });

  it('pages, reports and "Lanjut nulis" show the same scene number', async () => {
    const { buildReport } = await import('../src/reports');
    const { resolveResume } = await import('../src/position');
    const ps = [P('scene', 'INT. A - MALAM'), P('action', 'Satu.'), P('scene', 'EXT. B - PAGI', { Number: '12A' }), P('scene', 'INT. C - PAGI'), P('action', 'Dua.')];
    for (const [print, want] of [[{ sceneNumbers: true, sceneNumberStart: 10 }, ['10', '12A', '12']], [{ sceneNumbers: true }, ['1', '12A', '3']], [{}, ['1', '2', '3']]] as const) {
      const layout = paginate(ps, { print });
      expect(buildReport(ps, layout, print).scenes.map((x) => x.number)).toEqual(want);
      expect(resolveResume({ pid: ps[4].id, index: 4 }, ps, new Map(), print)!.scene!.number).toBe(want[2]);
      if ('sceneNumbers' in print) expect(layout.pages.flatMap((pg) => pg.lines.filter((l) => l?.sceneNumber).map((l) => l!.sceneNumber))).toEqual(want);
    }
  });
});

describe('title page bottom blocks', () => {
  it('draft/date at the bottom right, contact at the bottom left and last', async () => {
    const { titleLinesFromFields } = await import('../src/model/titlepage');
    const lines = titleLinesFromFields({ title: 'JUDUL', draftDate: 'Draf 1\n13 Januari', contact: 'nama@contoh.id' });
    const filled = lines.filter((l) => l.text.trim());
    expect(filled.at(-1)).toEqual({ text: 'nama@contoh.id', align: 'left' });
    expect(filled.filter((l) => l.align === 'right').map((l) => l.text)).toEqual(['Draf 1', '13 Januari']);
  });

  it('side by side: both blocks end on the last lines, each at its own margin; stacked when they do not fit', async () => {
    const { titleLines, titleLinesFromFields } = await import('../src/model/titlepage');
    const f = { title: 'JUDUL', draftDate: 'Draf 1\n13 Januari', contact: 'Rumah Contoh\n© 2027\nnama@contoh.id' };
    const lines = titleLines({ fields: f, edited: true });
    expect(lines).toHaveLength(54);
    expect(lines.slice(-3).map((l) => l.text)).toEqual(['Rumah Contoh', '© 2027'.padEnd(59) + 'Draf 1', 'nama@contoh.id'.padEnd(55) + '13 Januari']);
    expect(titleLines({ fields: f, edited: true, stacked: true })).toEqual(titleLinesFromFields(f));
    const long = { ...f, contact: 'x'.repeat(60) };
    expect(titleLines({ fields: long, edited: true })).toEqual(titleLinesFromFields(long));
    expect(titleLines({ fields: { title: 'A', contact: 'K' }, edited: true })).toEqual(titleLinesFromFields({ title: 'A', contact: 'K' }));
  });

  it('in the PDF: draft ends at the right margin, contact starts at the left margin, title is centred', async () => {
    const { titleLinesFromFields } = await import('../src/model/titlepage');
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const lines = titleLinesFromFields({ title: 'JUDUL', draftDate: 'Draf 1', contact: 'Rumah Contoh' });
    const bytes = await layoutToPdf({ pages: [], breaks: [] }, { title: 'JUDUL', titlePage: lines });
    const page = await (await getDocument({ data: bytes, verbosity: 0 }).promise).getPage(1);
    const [, , w] = page.view;
    const content = await page.getTextContent();
    // One printed line = the text runs sharing a baseline.
    const rows = new Map<number, { text: string; left: number; right: number; y: number }>();
    for (const t of content.items as { str: string; transform: number[]; width: number }[]) {
      if (!t.str.trim()) continue;
      const [x, y] = [t.transform[4], Math.round(t.transform[5])];
      const r = rows.get(y) ?? { text: '', left: Infinity, right: -Infinity, y };
      rows.set(y, { text: `${r.text} ${t.str}`.trim(), left: Math.min(r.left, x), right: Math.max(r.right, x + t.width), y });
    }
    expect([...rows.values()].map((r) => r.text).sort()).toEqual(['Draf 1', 'JUDUL', 'Rumah Contoh']);
    const at = (t: string) => [...rows.values()].find((r) => r.text === t)!;
    const title = at('JUDUL'), draft = at('Draf 1'), contact = at('Rumah Contoh');
    expect(contact.left).toBeCloseTo(72, 0);
    expect(draft.right).toBeCloseTo(w - 72, 0);
    expect((title.left + title.right) / 2).toBeCloseTo(w / 2, 0); // centred on the sheet
    expect(title.y).toBeGreaterThan(draft.y);
    expect(draft.y).toBeGreaterThan(contact.y);
  });

  it('the contact block sits on the last line of the sheet, on Letter and on A4', () => {
    for (const pageSize of ['letter', 'a4'] as const) {
      const s: Script = { title: 't', paragraphs: [P('action', 'x')], print: { pageSize }, titlePage: { fields: { title: 'J', contact: 'K' }, edited: true } };
      const lines = pdfParts(s, { title: true, script: false, notes: false })!.titlePage!;
      expect(lines.length).toBe(pageSize === 'a4' ? 58 : 54);
      expect(lines.at(-1)!.text).toBe('K');
    }
  });
});

describe('title page alignment through .fdx', () => {
  it('an edited title page writes Alignment Right/Left and reads them back', async () => {
    const { serializeFdx, parseFdx } = await import('../src/fdx/fdx');
    const xml = serializeFdx({ title: 't', paragraphs: [P('action', 'Halo.')], titlePage: { fields: { title: 'JUDUL', draftDate: 'Draf 1', contact: 'nama@contoh.id' }, edited: true } });
    const tp = xml.slice(xml.indexOf('<TitlePage>'), xml.indexOf('</TitlePage>'));
    expect(tp).toMatch(/Alignment="Right"[^>]*>\s*<Text[^>]*>Draf 1</);
    expect(tp).toMatch(/Alignment="Left"[^>]*>\s*<Text[^>]*>nama@contoh\.id</);
    const back = parseFdx(xml).script.titlePage?.lines?.filter((l) => l.text.trim()) ?? [];
    expect(back.find((l) => l.text === 'Draf 1')?.align).toBe('right');
    expect(back.find((l) => l.text === 'nama@contoh.id')?.align).toBe('left');
  });
});
