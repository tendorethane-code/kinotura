// Cast lists under scene headings, and the two-column format.

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EditorState, type Transaction } from 'prosemirror-state';
import { afterEach, describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { castRows, removeCast, writeCast } from '../src/editor/cast';
import { enterCommand } from '../src/editor/commands';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { paginate } from '../src/layout/paginate';
import { specsFor } from '../src/model/elements';
import { makeParagraph, paragraphText, type ElementType, type Paragraph } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';

const P = (type: ElementType, text = '') => makeParagraph(type, text);
const mk = (ps: Paragraph[]) => EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: ps }), schema });
const ps = (s: EditorState) => docToParagraphs(s.doc);
const lists = (s: EditorState) => ps(s).filter((p) => p.type === 'cast').map(paragraphText);

describe('cast list', () => {
  const list = [P('scene', 'INT. A'), P('action', 'Pelayan lewat. SARI melambai dari luar.'), P('character', 'RATIH'), P('dialogue', 'Hai.'), P('character', 'BIMO (V.O.)'), P('dialogue', 'Ya.'), P('scene', 'EXT. B'), P('action', 'Kosong.'), P('scene', 'INT. C'), P('character', 'SARI'), P('dialogue', 'Halo.')];
  it('names everyone who speaks, under each heading; an empty scene gets none', () => {
    const s = mk(list).apply(writeCast(mk(list))!);
    expect(lists(s)).toEqual(['(RATIH, BIMO)', '(SARI)']);
    expect(ps(s)[1].type).toBe('cast');
    expect(writeCast(s)).toBeNull();
    expect(ps(s.apply(removeCast(s)!)).map(paragraphText)).toEqual(list.map(paragraphText));
  });
  it('keeps extras and the order the writer gave, drops who left the scene, adds who came', () => {
    const own = [list[0], P('cast', '(pelayan, bimo, SARI, TONO, RATIH)'), ...list.slice(1), P('scene', 'INT. D'), P('character', 'TONO'), P('dialogue', 'Ya.')];
    const s = mk(own);
    // TONO speaks elsewhere and is not in this scene; SARI is named in the action; PELAYAN never speaks.
    expect(castRows(s.doc)[0].want).toBe('(PELAYAN, BIMO, SARI, RATIH)');
  });
  it('is a Final Draft element, there and back', () => {
    const s = mk(list).apply(writeCast(mk(list))!);
    const xml = serializeFdx({ title: 't', format: 'sitkom', paragraphs: ps(s) });
    expect(xml).toContain('Type="Cast List"');
    expect(parseFdx(xml).script.paragraphs[1]).toMatchObject({ type: 'cast', runs: [{ text: '(RATIH, BIMO)' }] });
  });
});

describe('two columns', () => {
  const script = { format: 'av' as const, print: {} };
  afterEach(() => setActiveScript({ format: 'film' }));
  const long = (n: number, w: string) => Array.from({ length: n }, () => w).join(' ');
  const list = [P('scene', 'PEMBUKA'), P('video', `Jalan pagi. ${long(20, 'kabut')}`), P('audio', 'MUSIK: gitar pelan.'), P('audio', 'VO: Setiap pagi.'), P('video', 'Logo.'), P('audio', `VO: ${long(30, 'suara')}`)];
  it('puts sound beside its picture, row by row', () => {
    const l = paginate(list, { specs: specsFor(script) });
    const rows = l.pages[0].lines;
    const at = (t: string) => rows.findIndex((x) => x?.text.startsWith(t) || x?.right?.text.startsWith(t));
    expect(at('Jalan pagi.')).toBe(at('MUSIK'));
    expect(at('VO: Setiap')).toBe(at('MUSIK') + 2);
    expect(at('Logo.')).toBe(at('VO: suara'));
    expect(at('Logo.')).toBeGreaterThan(at('Jalan pagi.') + 4);
    expect(rows.every((x) => !x || (x.text.length <= 31 && (x.right?.text.length ?? 0) <= 31))).toBe(true);
  });
  it('keeps a row whole at the end of a page, and lets one that is longer than a page run on', () => {
    const many = Array.from({ length: 30 }, (_, i) => [P('video', `Gambar ${i} ${long(12, 'x')}`), P('audio', `VO: ${i} ${long(25, 'suara')}`)]).flat();
    const l = paginate(many, { specs: specsFor(script) });
    for (const p of l.pages) {
      expect(p.lines.length).toBeLessThanOrEqual(54);
      expect(p.lines[0]!.text).toMatch(/^Gambar/);
    }
    const huge = paginate([P('video', 'A'), P('audio', long(500, 'kata'))], { specs: specsFor(script) });
    expect(huge.pages.length).toBeGreaterThan(1);
    expect(huge.pages.flatMap((p) => p.lines.map((x) => x?.right?.text ?? '')).join(' ').split('kata').length).toBe(501);
  });
  it('prints both columns', async () => {
    const f = join(tmpdir(), 'kinotura-av.pdf');
    writeFileSync(f, await layoutToPdf(paginate(list, { specs: specsFor(script) }), {}));
    expect(execFileSync('pdftotext', ['-layout', f, '-']).toString()).toMatch(/Jalan pagi\. .*MUSIK: gitar pelan\./);
  });
  it('Enter goes picture, sound, next picture; on an empty line it changes sides', () => {
    setActiveScript(script);
    let s = mk([P('video')]);
    const press = () => void enterCommand(s, (tr: Transaction) => (s = s.apply(tr)));
    s = s.apply(s.tr.insertText('Logo.'));
    press();
    expect(ps(s).map((p) => p.type)).toEqual(['video', 'audio']);
    press();
    expect(ps(s).map((p) => p.type)).toEqual(['video', 'video']);
    press();
    s = s.apply(s.tr.insertText('VO: Halo'));
    press();
    expect(ps(s).map((p) => p.type)).toEqual(['video', 'audio', 'video']);
  });
  it('comes back from .fdx as two columns', () => {
    const { script: back } = parseFdx(serializeFdx({ title: 't', format: 'av', paragraphs: list }));
    expect(back.format).toBe('av');
    expect(back.paragraphs.map((p) => p.type)).toEqual(list.map((p) => p.type));
  });
});
