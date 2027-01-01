// PDF protection levels, outline watermark and hidden trace (owner, 11 Dec).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { layoutToPdf } from '../src/pdf/export';
import { codeFromBits, getTraceInfo, newTraceCode, readTraceDots, traceBits } from '../src/pdf/protect';
import { grey4 } from '../src/pdf/rasterize';
import { makeParagraph } from '../src/model/types';

const has = (cmd: string) => {
  try {
    execFileSync(cmd, ['-v'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const poppler = has('pdftotext') && has('pdftoppm');
const cp = (f: string) => new Uint8Array(readFileSync(`node_modules/@fontsource/courier-prime/files/courier-prime-latin-${f}.woff`));
const scriptFonts = { regular: cp('400-normal'), bold: cp('700-normal'), italic: cp('400-italic'), boldItalic: cp('700-italic') };
const markFont = new Uint8Array(readFileSync('node_modules/@fontsource/inter/files/inter-latin-700-normal.woff'));
const watermark = { text: 'KONFIDENSIAL', recipient: 'Budi Santoso', date: '11 Desember 2026', style: 'both' as const, opacity: 0.12 };
const layout = () =>
  paginate([
    makeParagraph('scene', 'INT. DAPUR - PAGI'),
    makeParagraph('action', 'Asap kopi naik pelan. Mira menatap jendela yang berembun.'),
    makeParagraph('character', 'MIRA'),
    makeParagraph('dialogue', 'Hari ini semuanya harus selesai.'),
  ]);
const tmp = (bytes: Uint8Array) => {
  const dir = mkdtempSync(join(tmpdir(), 'kin-'));
  writeFileSync(join(dir, 'a.pdf'), bytes);
  return join(dir, 'a.pdf');
};
const text = (bytes: Uint8Array) => execFileSync('pdftotext', ['-layout', tmp(bytes), '-'], { encoding: 'utf8' });
/** Render page 1 to grey pixels; returns lum(x, y) in PDF points. */
const render = (bytes: Uint8Array, dpi = 150) => {
  const f = tmp(bytes);
  execFileSync('pdftoppm', ['-r', String(dpi), '-gray', '-f', '1', '-l', '1', f, f.replace(/\.pdf$/, '')]);
  const pgm = readFileSync(f.replace(/\.pdf$/, '-1.pgm'));
  const head = pgm.toString('latin1', 0, 40).split(/\s+/);
  const W = Number(head[1]);
  const H = Number(head[2]);
  const start = pgm.length - W * H;
  const s = dpi / 72;
  return {
    pixels: pgm.subarray(start),
    lum: (x: number, y: number) => {
      const px = Math.round(x * s);
      const py = Math.round(H - y * s);
      return px < 0 || py < 0 || px >= W || py >= H ? 255 : pgm[start + py * W + px];
    },
  };
};

describe('trace code', () => {
  it('round-trips through 48 bits and rejects a flipped bit', () => {
    for (let i = 0; i < 50; i++) {
      const code = newTraceCode();
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
      const bits = traceBits(code);
      expect(bits).toHaveLength(48);
      expect(codeFromBits(bits)).toBe(code);
      const bad = [...bits];
      bad[i % 48] ^= 1;
      expect(codeFromBits(bad)).toBeUndefined();
    }
  });
});

describe('PDF protection', () => {
  it('the trace code is stored in the file info', async () => {
    const bytes = await layoutToPdf(layout(), { scriptFonts, trace: 'K7Q2M9XA' });
    expect(getTraceInfo(await PDFDocument.load(bytes))).toBe('K7Q2M9XA');
  });

  it.skipIf(!poppler)('the outline watermark is not text: extraction finds the script but not the watermark', async () => {
    const bytes = await layoutToPdf(layout(), { scriptFonts, markFont, watermark });
    const t = text(bytes);
    expect(t).toContain('Asap kopi naik pelan.');
    expect(t).not.toMatch(/KONFIDENSIAL|Budi|UNTUK/i);
  });

  it.skipIf(!poppler)('the watermark is still visible (outlines are drawn)', async () => {
    const plain = render(await layoutToPdf(layout(), { scriptFonts }), 50).pixels;
    const marked = render(await layoutToPdf(layout(), { scriptFonts, markFont, watermark }), 50).pixels;
    let diff = 0;
    for (let i = 0; i < plain.length; i++) if (Math.abs(plain[i] - marked[i]) > 8) diff++;
    expect(diff).toBeGreaterThan(500);
  });

  it.skipIf(!poppler)('protected: looks identical, but copied text is junk', async () => {
    const basic = await layoutToPdf(layout(), { scriptFonts, markFont, watermark, trace: 'K7Q2M9XA' });
    const prot = await layoutToPdf(layout(), { scriptFonts, markFont, watermark, trace: 'K7Q2M9XA', security: 'protected' });
    const t = text(prot);
    for (const w of ['Asap', 'kopi', 'MIRA', 'DAPUR', 'selesai']) expect(t).not.toContain(w);
    expect(text(basic)).toContain('MIRA');
    const a = render(basic, 60).pixels;
    const b = render(prot, 60).pixels;
    let diff = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    expect(diff).toBe(0);
  });

  it.skipIf(!poppler)('the hidden dots are read back from the rendered page (and nothing without them)', async () => {
    for (const security of ['basic', 'protected'] as const) {
      const bytes = await layoutToPdf(layout(), { scriptFonts, markFont, watermark: { ...watermark, style: 'pattern' }, trace: 'Z3W8R1KD', security });
      expect(readTraceDots(render(bytes, 150).lum)).toBe('Z3W8R1KD');
    }
    expect(readTraceDots(render(await layoutToPdf(layout(), { scriptFonts }), 150).lum)).toBeUndefined();
  });
});

describe('Maksimal: page image packing', () => {
  it('16-level grey, two pixels per byte, odd widths padded with white', () => {
    const px = (v: number) => [v, v, v, 255];
    // 3 x 2 image: black, white, mid grey / white, black, black
    const rgba = new Uint8Array([...px(0), ...px(255), ...px(136), ...px(255), ...px(0), ...px(0)]);
    const out = grey4(rgba, 3, 2);
    expect([...out]).toEqual([0x0f, 0x8f, 0xf0, 0x0f]);
  });
});

// Random numbers go into every PDF: once is no proof (a password bug showed up in 6% of the files only).
describe('many random codes', () => {
  it('every trace code comes back from its bits, also with one dot misread it is never taken for another', () => {
    for (let i = 0; i < 3000; i++) {
      const code = newTraceCode();
      const bits = traceBits(code);
      expect(codeFromBits(bits)).toBe(code);
      const wrong = [...bits];
      wrong[i % bits.length] ^= 1;
      const got = codeFromBits(wrong);
      expect(got === undefined || got === code).toBe(true);
    }
  });
  (poppler ? it : it.skip)('no scrambled PDF gives its text away, whatever the dice say', { timeout: 60_000 }, async () => {
    const script = layout();
    for (let i = 0; i < 40; i++) {
      const code = newTraceCode();
      const bytes = await layoutToPdf(script, { scriptFonts, trace: code, security: 'protected' });
      const t = text(bytes);
      expect(/kopi|Mira|MIRA|DAPUR|selesai/.test(t), t).toBe(false);
      expect(getTraceInfo(await PDFDocument.load(bytes))).toBe(code);
      expect(readTraceDots(render(bytes).lum)).toBe(code);
    }
  });
});
