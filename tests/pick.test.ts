// Part of a script in a PDF: pages by their printed number, scenes, one character; coloured paper and its trace.

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paginate, type Layout } from '../src/layout/paginate';
import { parasOfScenes, pickPages, scenesOf } from '../src/model/pick';
import { makeParagraph, type Paragraph } from '../src/model/types';
import { layoutToPdf, type PdfOptions } from '../src/pdf/export';
import { grey4, rampFor } from '../src/pdf/rasterize';

const scene = (id: string, who: string, lines = 30): Paragraph[] => [{ ...makeParagraph('scene', `INT. ${id}`), id }, makeParagraph('character', who), makeParagraph('dialogue', `Kata ${who}.`), ...Array.from({ length: lines }, (_, i) => makeParagraph('action', `Aksi ${id} ${i}.`))];
const ps = [...scene('a', 'RATIH'), ...scene('b', 'BIMO'), ...scene('c', 'RATIH (V.O.)'), ...scene('d', 'SARI'), makeParagraph('action', 'Ratih lewat di kejauhan.')];
const l = paginate(ps);
const labelled: Layout = { ...l, pages: l.pages.map((p, i) => ({ ...p, label: ['1', '2', '2A', '2B', '3', '4', '5'][i] })) };
const pdf = async (o: PdfOptions, name: string, layout = l) => {
  const f = join(tmpdir(), `kinotura-pick-${name}.pdf`);
  writeFileSync(f, await layoutToPdf(layout, o));
  return { f, text: execFileSync('pdftotext', ['-layout', f, '-']).toString().split('\f').slice(0, -1) };
};

describe('pages', () => {
  const pick = (t: string) => {
    const r = pickPages(t, labelled);
    return 'wrong' in r ? `salah: ${r.wrong}` : [...r.pages].join(' ');
  };
  it('reads what people type, with A pages', () => {
    expect(pick('1, 3')).toBe('0 4');
    expect(pick('2-3')).toBe('1 2 3 4');
    expect(pick('2a – 2B;3')).toBe('2 3 4');
    expect(pick('1 3')).toBe('0 4');
  });
  it('names the piece that is not there', () => {
    expect(pick('1, 9')).toBe('salah: 9');
    expect(pick('4-2')).toBe('salah: 4-2');
    expect(pick('abc')).toBe('salah: ABC');
  });
  it('prints only those, each with its own number', async () => {
    const { text } = await pdf({ pick: (i) => i === 2 || i === 4 }, 'pages', labelled);
    expect(text).toHaveLength(2);
    expect(text[0]).toMatch(/ 2A\.\n/);
    expect(text[1]).toMatch(/ 3\.\n/);
  });
});

describe('scenes', () => {
  it('a character: where they speak and where they are named', () => {
    expect(scenesOf(ps, 'RATIH')).toEqual(['a', 'c', 'd']);
    expect(scenesOf(ps, 'SARI')).toEqual(['d']);
    expect(scenesOf(ps, 'RAT')).toEqual([]);
  });
  it('only their lines are printed, on the pages they are on', async () => {
    const only = parasOfScenes(ps, new Set(['b']));
    const { text } = await pdf({ only }, 'scenes');
    const all = text.join('');
    expect(all).toContain('Kata BIMO.');
    expect(all).toContain('Aksi b 29.');
    expect(all).not.toMatch(/Aksi [acd]|RATIH|SARI/);
    const full = (await pdf({}, 'full')).text.findIndex((t) => t.includes('INT. B'));
    expect(text[0]).toContain(full ? ` ${full + 1}.` : 'INT. B');
  });
});

describe('coloured paper', () => {
  const ppm = (f: string) => {
    const b = execFileSync('pdftoppm', ['-r', '40', '-f', '1', '-l', '1', f], { maxBuffer: 1e8 });
    const head = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 40).toString('latin1'))!;
    return { w: Number(head[1]), px: b.subarray(head[0].length) };
  };
  it('fills the sheet and keeps every word', async () => {
    const plain = await pdf({}, 'white');
    const dark = await pdf({ colors: { paper: '#17171d', ink: '#e6e3dc' } }, 'dark');
    expect(dark.text).toEqual(plain.text);
    const p = ppm(dark.f);
    expect([...p.px.subarray(0, 3)]).toEqual([0x17, 0x17, 0x1d]);
    expect(p.px.reduce((a, b) => Math.max(a, b), 0)).toBeGreaterThan(150);
  });
  it('revised pages take the colour of their set, the others stay white', async () => {
    const list = ps.map((x, i) => (i === ps.length - 2 ? { ...x, revision: 1 } : x));
    const layout = paginate(list);
    const { f, text } = await pdf({ revisionPaper: 'changed', revisionSet: 1, revisionDates: { 1: '2 Maret' } }, 'rev', layout);
    expect([...ppm(f).px.subarray(0, 3)]).toEqual([255, 255, 255]);
    expect(text[text.length - 1]).toContain('Revisi Biru 2 Maret');
    const all = await pdf({ revisionPaper: 'all', revisionSet: 2 }, 'revall', layout);
    expect([...ppm(all.f).px.subarray(0, 3)]).toEqual([0xfa, 0xdb, 0xe7]);
  });
  it('as images: grey levels run between the two colours of the page; white paper is left alone', () => {
    const W = 20;
    const page = (r: number, g: number, b: number) => new Uint8Array(W * 20 * 4).map((_, i) => [r, g, b, 255][i % 4]);
    expect(rampFor(page(255, 255, 255), W)).toBeUndefined();
    const at = (rgba: Uint8Array) => {
      const level = grey4(rgba, W, 20)[W * 3] & 15;
      const ramp = rampFor(rgba, W)!;
      return [0, 2, 4].map((k) => parseInt(ramp.slice(level * 6 + k, level * 6 + k + 2), 16));
    };
    for (const c of [[251, 245, 233], [23, 23, 29], [214, 228, 247]] as [number, number, number][]) at(page(...c)).forEach((v, k) => expect(Math.abs(v - c[k])).toBeLessThan(12));
  });
});
