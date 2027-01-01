// Browser only (pdf.js, loaded on demand): "Maksimal" turns every page into an image, and "Cek PDF bocor" reads the
// hidden trace back from a PDF (file info first, then the faint dots on a rendered page).
import { PDFDocument, PDFHexString, concatTransformationMatrix, drawObject, popGraphicsState, pushGraphicsState } from 'pdf-lib';
import { getTraceInfo, readTraceDots, setTraceInfo } from './protect';

type PdfJs = typeof import('pdfjs-dist');
let pdfjsP: Promise<PdfJs> | undefined;
function pdfjs(): Promise<PdfJs> {
  return (pdfjsP ??= (async () => {
    const lib = await import('pdfjs-dist');
    lib.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    return lib;
  })());
}

async function renderPage(doc: Awaited<ReturnType<PdfJs['getDocument']>['promise']>, n: number, dpi: number) {
  const page = await doc.getPage(n);
  const vp = page.getViewport({ scale: dpi / 72 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width);
  canvas.height = Math.ceil(vp.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, canvas } as never).promise;
  const [, , wPt, hPt] = page.view;
  page.cleanup();
  return { canvas, ctx, wPt, hPt };
}

/**
 * Every page becomes an image at `dpi` (300 by default: print quality), watermark and trace dots included in the
 * pixels. No text remains in the file. Stored as 16-level grey (4 bits per pixel, Flate): sharp text edges without
 * JPEG specks (owner: the first 144 dpi JPEG version was not sharp), and a dense page stays around 250 KB. pdf-lib's
 * own PNG embedding would expand it to RGB + alpha, so the image object is written directly.
 */
export async function rasterizePdf(bytes: Uint8Array, opts: { dpi?: number; onProgress?: (done: number, total: number) => void } = {}): Promise<Uint8Array> {
  const dpi = opts.dpi ?? 300;
  const lib = await pdfjs();
  const task = lib.getDocument({ data: bytes.slice() });
  const doc = await task.promise;
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  out.setTitle(src.getTitle() ?? 'Naskah');
  out.setCreator('Kinotura');
  out.setProducer('Kinotura');
  const trace = getTraceInfo(src);
  if (trace) setTraceInfo(out, trace);
  for (let n = 1; n <= doc.numPages; n++) {
    const { canvas, ctx, wPt, hPt } = await renderPage(doc, n, dpi);
    const W = canvas.width;
    const H = canvas.height;
    const rgba = ctx.getImageData(0, 0, W, H).data;
    canvas.width = canvas.height = 0;
    const packed = grey4(rgba, W, H);
    const ramp = rampFor(rgba, W);
    const image = out.context.flateStream(packed, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: W,
      Height: H,
      ColorSpace: ramp ? out.context.obj(['Indexed', 'DeviceRGB', 15, PDFHexString.of(ramp)]) : 'DeviceGray',
      BitsPerComponent: 4,
    });
    const ref = out.context.register(image);
    const page = out.addPage([wPt, hPt]);
    const name = page.node.newXObject('Im', ref);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(wPt, 0, 0, hPt, 0, 0), drawObject(name), popGraphicsState());
    opts.onProgress?.(n, doc.numPages);
    await new Promise((r) => setTimeout(r, 0)); // let the progress message paint
  }
  await task.destroy();
  return out.save();
}

/**
 * Coloured paper: the sixteen levels of `grey4` run from the page's dark to its light colour instead of black to white.
 * The paper's colour is read near the corner. Undefined for white paper (plain grey, as always).
 */
export function rampFor(rgba: Uint8ClampedArray | Uint8Array, W: number): string | undefined {
  const at = (W * 6 + 6) * 4;
  const paper = [rgba[at], rgba[at + 1], rgba[at + 2]];
  if (paper.every((v) => v > 250)) return undefined;
  const lum = (c: number[]) => (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000;
  const light = lum(paper) > 127;
  const other = light ? [0, 0, 0] : [233, 230, 223];
  const [lo, hi] = light ? [other, paper] : [paper, other];
  const [a, b] = [lum(lo), lum(hi)];
  let out = '';
  for (let g = 0; g < 16; g++) {
    const t = Math.min(1, Math.max(0, (g * 17 - a) / (b - a)));
    for (let k = 0; k < 3; k++) out += Math.round(lo[k] + (hi[k] - lo[k]) * t).toString(16).padStart(2, '0');
  }
  return out;
}

/** RGBA → 16-level grey, two pixels per byte, rows padded to whole bytes (PDF image layout). */
export function grey4(rgba: Uint8ClampedArray | Uint8Array, W: number, H: number): Uint8Array {
  const row = Math.ceil(W / 2);
  const out = new Uint8Array(row * H);
  for (let y = 0; y < H; y++) {
    let i = y * W * 4;
    let o = y * row;
    for (let x = 0; x < W; x += 2) {
      const a = Math.round((rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 17000);
      i += 4;
      let b = 15;
      if (x + 1 < W) {
        b = Math.round((rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 17000);
        i += 4;
      }
      out[o++] = (a << 4) | b;
    }
  }
  return out;
}

/** The trace code of a PDF made by Kinotura: from the file info, else from the dots on the first pages. */
export async function readTracePdf(bytes: Uint8Array, password?: string): Promise<{ code?: string; how?: 'info' | 'dots'; locked?: boolean }> {
  try {
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const code = src.isEncrypted ? undefined : getTraceInfo(src);
    if (code) return { code, how: 'info' };
  } catch {
    // not readable by pdf-lib: try the pixels
  }
  try {
    const lib = await pdfjs();
    const task = lib.getDocument({ data: bytes.slice(), ...(password ? { password } : {}) });
    const doc = await task.promise;
    const own = ((await doc.getMetadata()).info as { Custom?: Record<string, unknown> }).Custom?.KinoturaTrace;
    if (typeof own === 'string') {
      await task.destroy();
      return { code: own, how: 'info' };
    }
    for (let n = 1; n <= Math.min(doc.numPages, 4); n++) {
      const dpi = 150;
      const { canvas, ctx, hPt } = await renderPage(doc, n, dpi);
      const s = dpi / 72;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const lum = (x: number, y: number) => {
        const px = Math.round(x * s);
        const py = Math.round((hPt - y) * s);
        if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return 255;
        const i = (py * canvas.width + px) * 4;
        return (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      };
      const code = readTraceDots(lum);
      canvas.width = canvas.height = 0;
      if (code) {
        await task.destroy();
        return { code, how: 'dots' };
      }
    }
    await task.destroy();
  } catch (e) {
    // A password, or not a PDF we can render.
    if ((e as Error).name === 'PasswordException') return { locked: true };
  }
  return {};
}

/** Lines of a PDF someone else made, to turn into a script. `password` is asked for when the file needs one. */
export async function readScriptPdf(bytes: Uint8Array, o: { password(again: boolean): Promise<string | null>; onPage?(n: number, of: number): void }): Promise<Awaited<ReturnType<typeof import('../convert/pdftext').readPdfLines>> | null> {
  const lib = await pdfjs();
  const { readPdfLines } = await import('../convert/pdftext');
  let password: string | undefined;
  for (;;) {
    // The names of the fonts tell bold and italic.
    const task = lib.getDocument({ data: bytes.slice(), fontExtraProperties: true, ...(password ? { password } : {}) });
    try {
      const doc = await task.promise;
      return await readPdfLines(doc as never, o.onPage);
    } catch (e) {
      if ((e as Error).name !== 'PasswordException') throw e;
      const pw = await o.password(password !== undefined);
      if (!pw) return null;
      password = pw;
    } finally {
      await task.destroy();
    }
  }
}
