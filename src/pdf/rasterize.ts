// Browser only (pdf.js, loaded on demand): "Maksimal" turns every page into an image, and "Cek PDF bocor" reads the
// hidden trace back from a PDF (file info first, then the faint dots on a rendered page).
import { PDFDocument } from 'pdf-lib';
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
 * Every page becomes a JPEG at `dpi` (144 by default), watermark and trace dots included in the pixels. No text
 * remains in the file. The trace code is copied into the new file's info.
 */
export async function rasterizePdf(bytes: Uint8Array, opts: { dpi?: number; quality?: number; onProgress?: (done: number, total: number) => void } = {}): Promise<Uint8Array> {
  const dpi = opts.dpi ?? 144;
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
    const { canvas, wPt, hPt } = await renderPage(doc, n, dpi);
    const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/jpeg', opts.quality ?? 0.85));
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const page = out.addPage([wPt, hPt]);
    page.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
    canvas.width = canvas.height = 0;
    opts.onProgress?.(n, doc.numPages);
  }
  await task.destroy();
  return out.save();
}

/** The trace code of a PDF made by Kinotura: from the file info, else from the dots on the first pages. */
export async function readTracePdf(bytes: Uint8Array): Promise<{ code?: string; how?: 'info' | 'dots' }> {
  try {
    const code = getTraceInfo(await PDFDocument.load(bytes, { ignoreEncryption: true }));
    if (code) return { code, how: 'info' };
  } catch {
    // not readable by pdf-lib: try the pixels
  }
  try {
    const lib = await pdfjs();
    const task = lib.getDocument({ data: bytes.slice() });
    const doc = await task.promise;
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
  } catch {
    // not a PDF we can render
  }
  return {};
}
