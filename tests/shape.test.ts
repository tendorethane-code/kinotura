// Arabic, Devanagari and Thai in the PDF: joined, in the right order, inside the margins.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { makeParagraph } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';
import type { FallbackSource } from '../src/pdf/fallback';
import { prepareShapers, visualPieces } from '../src/pdf/shape';
// @ts-expect-error plain JS build helper
import { fallbackFontEntries } from '../tools/fallback-fonts.mjs';

const entries = fallbackFontEntries() as { family: string; file: string; src: string; ranges: [number, number][] }[];
const source: FallbackSource = { index: async () => entries, bytes: async (f) => new Uint8Array(readFileSync(entries.find((e) => e.file === f)!.src)) };
const order = (t: string) => visualPieces(t).map((p) => (p.kind === 'shaped' ? `<${p.text}>` : p.text)).join('|');

describe('order on the line', () => {
  it('Arabic between Latin words stays one piece', () => {
    expect(order('Dia bilang مرحبا بك lalu pergi')).toBe('Dia bilang |<مرحبا بك>| lalu pergi');
  });
  it('numbers and brackets inside Arabic are turned around, the digits are not', () => {
    expect(order('سنة 1998 (قديم) هنا')).toBe('<هنا>| |(|<قديم>|)| |1998| |<سنة>');
  });
  it('a full stop after the last Arabic word belongs to the sentence around it', () => {
    expect(order('(السلام)')).toBe('(|<السلام>|)');
  });
  it('Thai and Devanagari keep their order', () => {
    expect(order('สวัสดี dan नमस्ते')).toBe('<สวัสดี>| dan |<नमस्ते>');
    expect(order('biasa saja')).toBe('biasa saja');
  });
});

describe('shaping', () => {
  it('letters join: a word is narrower than its letters alone, and not the same shapes', async () => {
    const s = await prepareShapers(['arab', 'deva', 'thai'], source);
    expect([...s.keys()].sort()).toEqual(['arab', 'deva', 'thai']);
    const arab = s.get('arab')!;
    const alone = [...'مرحبا'].reduce((n, c) => n + arab(c).advance, 0);
    expect(arab('مرحبا').advance).toBeLessThan(alone * 0.95);
    // The i-sign of Devanagari is written behind its consonant and drawn in front of it.
    const deva = s.get('deva')!;
    expect(deva('कि').d.length).toBeGreaterThan(deva('क').d.length);
    expect(deva('क्ष').advance).toBeLessThan(deva('क').advance + deva('ष').advance);
    // Thai vowels above take no room of their own.
    const thai = s.get('thai')!;
    expect(thai('กี').advance).toBeCloseTo(thai('ก').advance, 3);
  });
  it('without the fonts the characters are reported, never drawn wrong', async () => {
    const missing: string[] = [];
    await layoutToPdf(paginate([makeParagraph('action', 'مرحبا')]), { fallback: { index: async () => { throw new Error('offline'); }, bytes: async () => { throw new Error('offline'); } }, onMissing: (c) => missing.push(...c) });
    expect(missing).toContain('م');
  });
  it('prints inside the margins, with nothing missing', async () => {
    const missing: string[] = [];
    const ps = [makeParagraph('scene', 'INT. MASJID - SUBUH'), makeParagraph('action', 'Imam membaca بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ dengan pelan, lalu semua diam.'), makeParagraph('character', 'PRIA'), makeParagraph('dialogue', 'السلام عليكم ورحمة الله وبركاته'), makeParagraph('action', 'Tulisan di dinding: यह एक परीक्षण है และ นี่คือการทดสอบภาษาไทย lalu selesai.'), makeParagraph('action', 'नमस्ते दुनिया यह बहुत लंबी पंक्ति है जो हाशिये के भीतर रहनी चाहिए और दूसरी पंक्ति में भी जाती है')];
    const f = join(tmpdir(), 'kinotura-shape.pdf');
    writeFileSync(f, await layoutToPdf(paginate(ps), { fallback: source, onMissing: (c) => missing.push(...c) }));
    expect(missing).toEqual([]);
    const b = execFileSync('pdftoppm', ['-r', '72', '-gray', f]);
    const head = /^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 30).toString('latin1'))!;
    const [w, h] = [Number(head[1]), Number(head[2])];
    const px = b.subarray(head[0].length);
    let right = 0;
    for (let y = 60; y < h - 60; y++) for (let x = w - 1; x > right; x--) if (px[y * w + x] < 160) right = x;
    expect(right).toBeLessThanOrEqual(7.5 * 72 + 2);
  });
});
