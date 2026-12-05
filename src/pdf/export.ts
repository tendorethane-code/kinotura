import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont } from 'pdf-lib';
import { PAGE } from '../model/elements';
import type { Layout } from '../layout/paginate';

export interface Watermark {
  /** Big diagonal text, e.g. "KONFIDENSIAL". */
  text: string;
  /** Recipient name printed in the watermark and the footer. */
  recipient?: string;
  /** Date string printed in the footer. */
  date?: string;
  /** 0..1 */
  opacity?: number;
}

export interface PdfOptions {
  title?: string;
  watermark?: Watermark;
}

const PT = 72;
const LINE = PT / PAGE.linesPerInch;

/** Replace characters the built-in Courier font cannot encode (WinAnsi) with '?'. */
function encodable(font: PDFFont, text: string, cache: Map<string, boolean>): string {
  let out = '';
  for (const ch of text) {
    let ok = cache.get(ch);
    if (ok === undefined) {
      try {
        font.encodeText(ch);
        ok = true;
      } catch {
        ok = false;
      }
      cache.set(ch, ok);
    }
    out += ok ? ch : '?';
  }
  return out;
}

export async function layoutToPdf(layout: Layout, opts: PdfOptions = {}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.title ?? 'Naskah');
  pdf.setCreator('Kinotura');
  pdf.setProducer('Kinotura');

  // Courier is one of the 14 standard PDF fonts: monospaced, 0.6em advance, no embedding needed.
  const courier = await pdf.embedFont(StandardFonts.Courier);
  const markFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const cache = new Map<string, boolean>();
  const w = PAGE.widthIn * PT;
  const h = PAGE.heightIn * PT;
  const size = 12;
  const wm = opts.watermark;
  const wmCache = new Map<string, boolean>();

  layout.pages.forEach((page, idx) => {
    const p = pdf.addPage([w, h]);

    if (wm?.text) drawWatermark(p, markFont, wm, w, h, wmCache);

    if (idx > 0) {
      const label = `${idx + 1}.`;
      p.drawText(label, {
        x: PAGE.numberRightIn * PT - courier.widthOfTextAtSize(label, size),
        y: h - PAGE.numberTopIn * PT - size,
        size,
        font: courier,
      });
    }

    page.lines.forEach((line, i) => {
      if (!line || !line.text) return;
      p.drawText(encodable(courier, line.text, cache), {
        x: line.left * PT,
        // Baseline sits ~0.8 of the line height below the top of the line box.
        y: h - PAGE.topIn * PT - i * LINE - LINE * 0.8,
        size,
        font: courier,
      });
    });
  });

  return pdf.save();
}

function drawWatermark(
  p: ReturnType<PDFDocument['addPage']>,
  font: PDFFont,
  wm: Watermark,
  w: number,
  h: number,
  cache: Map<string, boolean>,
): void {
  const opacity = wm.opacity ?? 0.12;
  const color = rgb(0.45, 0.45, 0.45);
  const main = encodable(font, wm.text.toUpperCase(), cache);
  const size = Math.min(72, (w * 1.05) / Math.max(1, font.widthOfTextAtSize(main, 1)));
  const angle = 45;
  const rad = (angle * Math.PI) / 180;
  const textW = font.widthOfTextAtSize(main, size);
  // Center the rotated text on the page.
  const x = w / 2 - (Math.cos(rad) * textW) / 2 + (Math.sin(rad) * size) / 3;
  const y = h / 2 - (Math.sin(rad) * textW) / 2 - (Math.cos(rad) * size) / 3;
  p.drawText(main, { x, y, size, font, color, opacity, rotate: degrees(angle) });

  if (wm.recipient) {
    const sub = encodable(font, `UNTUK: ${wm.recipient.toUpperCase()}`, cache);
    const subSize = size * 0.4;
    const subW = font.widthOfTextAtSize(sub, subSize);
    const off = size * 0.9;
    p.drawText(sub, {
      x: w / 2 - (Math.cos(rad) * subW) / 2 + Math.sin(rad) * off,
      y: h / 2 - (Math.sin(rad) * subW) / 2 - Math.cos(rad) * off,
      size: subSize,
      font,
      color,
      opacity,
      rotate: degrees(angle),
    });
  }

  const footer = [wm.text, wm.recipient ? `Untuk: ${wm.recipient}` : '', wm.date ?? ''].filter(Boolean).join('  ·  ');
  const footerText = encodable(font, footer, cache);
  const fSize = 8;
  p.drawText(footerText, {
    x: w / 2 - font.widthOfTextAtSize(footerText, fSize) / 2,
    y: 0.45 * PT,
    size: fSize,
    font,
    color,
    opacity: Math.min(1, opacity * 4),
  });
}
