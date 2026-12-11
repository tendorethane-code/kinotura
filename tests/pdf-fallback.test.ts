// PDF: characters the built-in Courier cannot draw (owner 11 Dec: 囍, arrows and check marks printed as "?").
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { layoutToPdf } from '../src/pdf/export';
import type { FallbackSource } from '../src/pdf/fallback';
import { makeParagraph } from '../src/model/types';
// @ts-expect-error plain JS build helper
import { fallbackFontEntries } from '../tools/fallback-fonts.mjs';

const entries = fallbackFontEntries() as { family: string; file: string; src: string; ranges: [number, number][] }[];
const nodeSource: FallbackSource = {
  index: async () => entries.map(({ family, file, ranges }) => ({ family, file, ranges })),
  bytes: async (file) => new Uint8Array(readFileSync(entries.find((e) => e.file === file)!.src)),
};
const offline: FallbackSource = {
  index: async () => {
    throw new Error('offline');
  },
  bytes: async () => {
    throw new Error('offline');
  },
};

const SPECIAL = 'Undangan bertanda 囍 → ← ↑ ↓ ✓ ✔ ★ ♥ • ā ő 한 😀 ❤️';
const script = () => [
  makeParagraph('scene', 'INT. RUMAH - MALAM'),
  makeParagraph('action', SPECIAL),
  makeParagraph('character', 'RANI'),
  makeParagraph('dialogue', 'Semua beres ✓ lanjut → besok.'),
];

const has = (cmd: string) => {
  try {
    execFileSync(cmd, ['-v'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const hasPdftotext = has('pdftotext');
const hasPdftoppm = has('pdftoppm');
const hasPdffonts = has('pdffonts');
const cp = (f: string) => new Uint8Array(readFileSync(`node_modules/@fontsource/courier-prime/files/courier-prime-latin-${f}.woff`));
const scriptFonts = { regular: cp('400-normal'), bold: cp('700-normal'), italic: cp('400-italic'), boldItalic: cp('700-italic') };
const text = (bytes: Uint8Array) => {
  const dir = mkdtempSync(join(tmpdir(), 'kin-'));
  writeFileSync(join(dir, 'a.pdf'), bytes);
  return execFileSync('pdftotext', ['-layout', join(dir, 'a.pdf'), '-'], { encoding: 'utf8' });
};

describe('PDF fallback fonts', () => {
  it('every special character finds a font; nothing is reported missing', async () => {
    const missing: string[] = [];
    const bytes = await layoutToPdf(paginate(script()), { fallback: nodeSource, onMissing: (c) => missing.push(...c), titlePage: [{ text: 'JUDUL 囍', align: 'center' }], print: { header: '{TITLE} ✓' }, title: 'Uji' });
    expect(missing).toEqual([]);
    // Subset fonts: a few KB per font, not the whole files (CJK alone is megabytes).
    expect(bytes.length).toBeLessThan(120_000);
  });

  it.skipIf(!hasPdftotext)('the characters are really in the PDF text (not "?")', async () => {
    const bytes = await layoutToPdf(paginate(script()), { fallback: nodeSource });
    const t = text(bytes);
    for (const ch of ['囍', '→', '←', '✓', '✔', '★', '♥', 'ā', 'ő', '한']) expect(t).toContain(ch);
    expect(t).not.toMatch(/bertanda \?/);
    expect(t).toContain('Semua beres ✓ lanjut → besok.');
  });

  // Emoji are drawn as vector outlines (PDF readers reject the embedded Noto Emoji font), so check the pixels.
  it.skipIf(!hasPdftoppm)('an emoji is visibly drawn', async () => {
    const dark = async (t: string) => {
      const bytes = await layoutToPdf(paginate([makeParagraph('action', t)]), { fallback: nodeSource });
      const dir = mkdtempSync(join(tmpdir(), 'kin-'));
      writeFileSync(join(dir, 'a.pdf'), bytes);
      execFileSync('pdftoppm', ['-r', '100', '-gray', '-f', '1', '-l', '1', join(dir, 'a.pdf'), join(dir, 'p')]);
      const pgm = readFileSync(join(dir, 'p-1.pgm'));
      const head = pgm.toString('latin1', 0, 40).split(/\s+/);
      const start = pgm.length - Number(head[1]) * Number(head[2]);
      let n = 0;
      for (let i = start; i < pgm.length; i++) if (pgm[i] < 128) n++;
      return n;
    };
    expect(await dark('😀')).toBeGreaterThan(8);
    expect(await dark(' ')).toBe(0);
  });

  it('a script without special characters embeds no extra font and keeps its page count', async () => {
    const ps = Array.from({ length: 120 }, (_, i) => makeParagraph('action', `Baris biasa nomor ${i}, tanpa simbol khusus.`));
    const layout = paginate(ps);
    let asked = false;
    const spy: FallbackSource = { index: async () => ((asked = true), nodeSource.index()), bytes: nodeSource.bytes };
    const a = await layoutToPdf(layout, { fallback: spy });
    const b = await layoutToPdf(layout);
    expect(asked).toBe(false);
    expect(Math.abs(a.length - b.length)).toBeLessThan(64); // same PDF apart from the creation date
    const pages = (x: Uint8Array) => (Buffer.from(x).toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
    expect(pages(a)).toBe(pages(b));
  });

  it('offline: the PDF is still made, the missing characters are reported (printed as "?")', async () => {
    const missing: string[] = [];
    const bytes = await layoutToPdf(paginate(script()), { fallback: offline, onMissing: (c) => missing.push(...c) });
    expect(bytes.length).toBeGreaterThan(1000);
    expect(missing).toContain('囍');
    expect(missing).toContain('→');
  });

  it('pagination is not changed by the special characters (Courier grid, one cell each)', () => {
    const plain = paginate(script().map((p, i) => (i === 1 ? makeParagraph('action', SPECIAL.replace(/[^\x20-\x7e]/gu, 'x')) : p)));
    const special = paginate(script());
    expect(special.pages.length).toBe(plain.pages.length);
  });

  // Owner 11 Dec: built-in Courier is swapped for thin Courier New in OneDrive / on Windows. Courier Prime is embedded.
  it.skipIf(!hasPdffonts)('with Courier Prime every font in the PDF is embedded (no viewer substitution)', async () => {
    const bytes = await layoutToPdf(paginate(script()), { scriptFonts, fallback: nodeSource, titlePage: [{ text: 'JUDUL', align: 'center', bold: true }], watermark: undefined });
    const dir = mkdtempSync(join(tmpdir(), 'kin-'));
    writeFileSync(join(dir, 'a.pdf'), bytes);
    const out = execFileSync('pdffonts', [join(dir, 'a.pdf')], { encoding: 'utf8' });
    const lines = out.trim().split('\n');
    const emb = lines[0].indexOf('emb');
    const rows = lines.slice(2);
    expect(rows.some((r) => /CourierPrime-Regular/.test(r))).toBe(true);
    expect(rows.some((r) => /CourierPrime-Bold/.test(r))).toBe(true);
    for (const r of rows) expect(r.slice(emb, emb + 3)).toBe('yes'); // nothing left for the viewer to substitute
  });

  it('Courier Prime keeps the text and the page count of the built-in Courier', async () => {
    const ps = Array.from({ length: 150 }, (_, i) => makeParagraph(i % 7 === 0 ? 'scene' : 'action', `Baris nomor ${i}: kalimat uji yang cukup panjang supaya terbungkus ke baris kedua di halaman.`));
    const layout = paginate(ps);
    const a = await layoutToPdf(layout);
    const b = await layoutToPdf(layout, { scriptFonts });
    const pages = async (x: Uint8Array) => (await import('pdf-lib')).PDFDocument.load(x).then((d) => d.getPageCount());
    expect(await pages(b)).toBe(await pages(a));
    if (hasPdftotext) expect(text(b).replace(/\s+/g, ' ')).toBe(text(a).replace(/\s+/g, ' '));
  });
});
