import { history, undo } from 'prosemirror-history';
import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { putBack, takeOut } from '../src/editor/scraps';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { uniqueIdsPlugin } from '../src/editor/view';
import { paginate } from '../src/layout/paginate';
import { lineVersions } from '../src/linehistory';
import { hangingLines, linesOnLastPage } from '../src/model/shorten';
import { makeParagraph, paragraphText, type ElementType, type Paragraph } from '../src/model/types';
import { parseProject, serializeProject } from '../src/project';

const P = (t: ElementType, s: string, id: string): Paragraph => ({ ...makeParagraph(t, s), id });
const ps = [P('scene', 'INT. A - PAGI', 's'), P('action', 'Satu dua tiga.', 'a'), P('character', 'RATIH', 'c'), P('dialogue', 'Halo semua.', 'd'), P('action', 'Habis.', 'z')];
const open = (list = ps) => EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: list }), plugins: [history({ newGroupDelay: -1 }), uniqueIdsPlugin()] });
const at = (s: EditorState, para: number, off: number) => { let p = 0; for (let i = 0; i < para; i++) p += s.doc.child(i).nodeSize; return p + 1 + off; };
const select = (s: EditorState, a: [number, number], b: [number, number]) => s.apply(s.tr.setSelection(TextSelection.create(s.doc, at(s, ...a), at(s, ...b))));
const show = (s: EditorState | Paragraph[]) => (Array.isArray(s) ? s : docToParagraphs(s.doc)).map((p) => `${p.type}:${paragraphText(p)}`);

describe('laci potongan', () => {
  it('whole lines leave the script as lines; a few words leave their line', () => {
    const s = select(open(), [2, 0], [3, 11]);
    const out = takeOut(s, 5)!;
    expect(show(out.scrap.paragraphs)).toEqual(['character:RATIH', 'dialogue:Halo semua.']);
    expect(out.scrap).toMatchObject({ at: 5, scene: 'INT. A - PAGI' });
    expect(show(s.apply(out.tr))).toEqual(['scene:INT. A - PAGI', 'action:Satu dua tiga.', 'action:Habis.']);
    const w = select(open(), [1, 5], [1, 9]);
    const cut = takeOut(w)!;
    expect([show(cut.scrap.paragraphs), show(w.apply(cut.tr))[1]]).toEqual([['action:dua '], 'action:Satu tiga.']);
  });
  it('from the middle of one line to the middle of another', () => {
    const s = select(open(), [1, 5], [3, 4]);
    const out = takeOut(s)!;
    expect(show(out.scrap.paragraphs)).toEqual(['action:dua tiga.', 'character:RATIH', 'dialogue:Halo']);
    expect(show(s.apply(out.tr))).toEqual(['scene:INT. A - PAGI', 'action:Satu  semua.', 'action:Habis.']);
  });
  it('without a selection: this line; an empty line gives nothing; the only line stays as an empty one', () => {
    const s = select(open(), [1, 3], [1, 3]);
    expect(show(s.apply(takeOut(s)!.tr))).toHaveLength(4);
    expect(takeOut(open([P('action', '', 'x')]))).toBeNull();
    const one = open([P('action', 'Cuma ini.', 'x')]);
    expect(show(one.apply(takeOut(one)!.tr))).toEqual(['action:']);
  });
  it('back at the cursor: below a line with words, in place of an empty one; Undo undoes either', () => {
    const s = select(open(), [2, 0], [3, 11]);
    const { tr, scrap } = takeOut(s)!;
    let now = s.apply(tr);
    now = select(now, [1, 2], [1, 2]);
    const back = putBack(now, scrap.paragraphs);
    const full = now.apply(back.tr);
    expect(show(full)).toEqual(show(ps));
    expect(back.para).toBe(2);
    // Twice: the second copy gets ids of its own.
    const twice = full.apply(putBack(full, scrap.paragraphs).tr);
    const ids = docToParagraphs(twice.doc).map((p) => p.id);
    expect([ids.length, new Set(ids).size]).toEqual([7, 7]);
    const blank = select(open([...ps.slice(0, 2), P('action', '', 'e')]), [2, 0], [2, 0]);
    expect(show(blank.apply(putBack(blank, scrap.paragraphs).tr)).slice(2)).toEqual(['character:RATIH', 'dialogue:Halo semua.']);
    let un = full;
    undo(full, (t) => (un = full.apply(t)));
    expect(show(un)).toHaveLength(3);
  });
});

describe('pendekkan naskah', () => {
  it('finds a word alone on the last line, shortest first; single lines and headings are left out', () => {
    const line = (n: number) => 'kata '.repeat(n).trim();
    const list = [P('scene', 'INT. TEMPAT YANG NAMANYA PANJANG SEKALI SAMPAI DUA BARIS DI SINI - MALAM', 's'), P('action', `${line(12)} panjang`, 'a'), P('action', `${line(12)} ya`, 'b'), P('action', 'Pendek.', 'c'), P('action', line(20), 'd')];
    const l = paginate(list);
    const got = hangingLines(list, l);
    expect(got.map((x) => [x.para, x.words, x.lines])).toEqual([[2, 'ya', 2], [1, 'panjang', 2]]);
    expect(linesOnLastPage(l)).toBeGreaterThan(8);
  });
  it('rewriting one of them really takes a line away', () => {
    const text = `${'kata '.repeat(12)}ya`;
    const n = (t: string) => linesOnLastPage(paginate([P('action', t, 'a'), P('action', 'Akhir.', 'z')]));
    expect(n(text) - n(text.replace(' ya', ''))).toBe(1);
  });
});

describe('riwayat satu baris dan versi bernama', () => {
  const snap = (time: number, text: string, name?: string) => ({ at: time, ...(name ? { name } : {}), script: { title: '', paragraphs: [P('action', text, 'a')] } });
  it('each form once, newest first, without the present one and empty ones', () => {
    const v = lineVersions('a', P('action', 'Kini.', 'a'), [snap(1, 'Awal.'), snap(2, 'Tengah.', 'Draf 1'), snap(3, 'Awal.'), snap(4, 'Kini.'), snap(5, ''), { at: 6, script: { title: '', paragraphs: [] } }]);
    expect(v.map((x) => [x.at, x.name, paragraphText(x.para)])).toEqual([[3, undefined, 'Awal.'], [2, 'Draf 1', 'Tengah.']]);
  });
  it('named versions travel in the project file; damaged ones are left out', () => {
    const rec = { id: 'i', title: 'T', updatedAt: 1, script: { title: 'T', paragraphs: ps }, versions: [{ at: 9, name: 'Draf 1', script: { title: 'T', paragraphs: [ps[1]] } }] };
    const [b] = parseProject(serializeProject([rec]));
    expect(b.versions).toEqual(rec.versions);
    const bad = JSON.parse(serializeProject([rec]));
    bad.scripts[0].versions.push({ at: 'x', name: 'y', script: {} }, null);
    expect(parseProject(JSON.stringify(bad))[0].versions).toHaveLength(1);
  });
});
