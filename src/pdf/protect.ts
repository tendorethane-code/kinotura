// PDF protection (owner, 11 Dec: another tool removed the watermark by keeping only the Courier text). Three levels:
//   basic     – text can be copied and searched; the watermark is drawn as outlines (no text to filter out)
//   protected – as basic, plus the script's text layer is scrambled: it looks normal, but copy / extraction gives junk
//   max       – every page becomes an image with the watermark in its pixels (done in the app: rasterize.ts)
// Every export also carries a hidden trace code (in the file's data and as a row of faint dots in the bottom margin),
// recorded in the script's share history, so a leaked PDF can be traced to its recipient. Nothing here is unbreakable
// (anything readable can be photographed and retyped); it makes clean copying slow and leaks traceable.
import { PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFString, decodePDFRawStream, rgb, type PDFEmbeddedPage, type PDFFont, type PDFPage } from 'pdf-lib';

export type { SecurityLevel } from './tracecode';

export { codeFromBits, newTraceCode, traceBits } from './tracecode';
import { codeFromBits, traceBits } from './tracecode';

/** Where the dots are, in PDF points (origin bottom left): a sync dot, 48 bits, a sync dot. */
export const DOTS = { x0: 108, y: 15.5, step: 6, r: 0.8, gray: 0.62 };
export function dotPositions(): { x: number; y: number }[] {
  return Array.from({ length: 50 }, (_, i) => ({ x: DOTS.x0 + i * DOTS.step, y: DOTS.y }));
}

/** The trace as faint dots in the bottom margin: present = 1, absent = 0, framed by two sync dots. */
export function drawTraceDots(page: PDFPage, code: string, onDark = false): void {
  const bits = [1, ...traceBits(code), 1];
  const g = onDark ? 0.36 : DOTS.gray;
  const color = rgb(g, g, g);
  dotPositions().forEach((p, i) => {
    if (bits[i]) page.drawCircle({ x: p.x, y: p.y, size: DOTS.r, color, borderWidth: 0 });
  });
}

/**
 * Read the dots back from a rendered page. `lum(x, y)` returns 0–255 lightness at PDF point (x, y) (origin bottom
 * left) for a page rendered at any resolution; the caller maps points to pixels.
 */
export function readTraceDots(lum: (x: number, y: number) => number): string | undefined {
  const dark = (x: number, y: number) => {
    // Against the paper just above it, which may be coloured or dark.
    const paper = lum(x, y + 4);
    let m = 0;
    for (const dx of [-0.5, -0.25, 0, 0.25, 0.5]) for (const dy of [-0.5, -0.25, 0, 0.25, 0.5]) m = Math.max(m, Math.abs(lum(x + dx, y + dy) - paper));
    return m > 30;
  };
  const pos = dotPositions();
  if (!dark(pos[0].x, pos[0].y) || !dark(pos[49].x, pos[49].y)) return undefined;
  return codeFromBits(pos.slice(1, 49).map((p) => (dark(p.x, p.y) ? 1 : 0)));
}

const TRACE_KEY = 'KinoturaTrace';

/** The trace code in the document's info (survives forwarding and most re-saves). */
export function setTraceInfo(pdf: PDFDocument, code: string): void {
  (pdf as unknown as { getInfoDict(): PDFDict }).getInfoDict().set(PDFName.of(TRACE_KEY), PDFString.of(code));
}

export function getTraceInfo(pdf: PDFDocument): string | undefined {
  const v = (pdf as unknown as { getInfoDict(): PDFDict }).getInfoDict().get(PDFName.of(TRACE_KEY));
  return v instanceof PDFString ? v.decodeText() : undefined;
}

/**
 * Scramble the text layer: each embedded font's ToUnicode map points its glyphs at random private-use code points.
 * The page looks exactly the same, but copied or extracted text is junk. Call after everything is drawn.
 */
export async function scrambleText(pdf: PDFDocument, fonts: PDFFont[], rand: () => number = Math.random): Promise<void> {
  const ctx = pdf.context;
  for (const font of new Set(fonts)) {
    await font.embed();
    const dict = ctx.lookup(font.ref, PDFDict);
    const tuRef = dict.get(PDFName.of('ToUnicode'));
    if (!(tuRef instanceof PDFRef)) continue;
    const stream = ctx.lookup(tuRef);
    if (!(stream instanceof PDFRawStream)) continue;
    const cmap = new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode());
    const used = new Set<number>();
    const pua = () => {
      let v: number;
      do v = 0xe000 + Math.floor(rand() * 0x1800);
      while (used.has(v));
      used.add(v);
      return v.toString(16).toUpperCase().padStart(4, '0');
    };
    const scrambled = cmap
      .replace(/(<[0-9A-Fa-f]{4}>)\s+<[0-9A-Fa-f]+>/g, (_m, cid: string) => `${cid} <${pua()}>`)
      .replace(/(<[0-9A-Fa-f]{4}>)\s+(<[0-9A-Fa-f]{4}>)\s+\[[^\]]*\]/g, (_m, a: string, b: string) => `${a} ${b} <${pua()}>`);
    ctx.assign(tuRef, ctx.flateStream(scrambled));
  }
}

/** Glyph outlines of a text line (fontkit), as an SVG path in points (y down, baseline at 0), plus its width. */
type FkFont = { layout(t: string): { glyphs: { path: FkPath; advanceWidth: number }[] }; unitsPerEm: number };
type FkPath = { scale(x: number, y: number): FkPath; translate(x: number, y: number): FkPath; toSVG(): string };
export function outlineText(fk: FkFont, text: string, size: number): { d: string; width: number } {
  const s = size / fk.unitsPerEm;
  let x = 0;
  let d = '';
  for (const g of fk.layout(text).glyphs) {
    d += g.path.scale(s, -s).translate(x, 0).toSVG();
    x += g.advanceWidth * s;
  }
  return { d, width: x };
}

/** A text line drawn once as outlines into a reusable form (XObject); placed many times it costs a few bytes each. */
export interface OutlineLabel {
  page: PDFEmbeddedPage;
  width: number;
  /** Baseline height above the form's bottom edge. */
  base: number;
}
export async function outlineLabel(pdf: PDFDocument, fk: FkFont, text: string, size: number, gray: number): Promise<OutlineLabel> {
  const { d, width } = outlineText(fk, text, size);
  const tmp = await PDFDocument.create();
  const base = size * 0.3;
  const p = tmp.addPage([Math.max(1, width), size * 1.35]);
  if (d) p.drawSvgPath(d, { x: 0, y: base, color: rgb(gray, gray, gray), borderWidth: 0 });
  return { page: await pdf.embedPage(p), width, base };
}
