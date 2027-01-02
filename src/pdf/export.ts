import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { PAGE, paperOf } from '../model/elements';
import { cellCount, pageName, type Layout, type Span } from '../layout/paginate';
import type { PrintSettings, TitleLine } from '../model/types';
import { bandOn } from '../model/bands';
import type { StructureLine } from '../model/lanes';
import { revisionSet } from '../model/revisions';
import { isInvisible, isWide, prepareFallback, type FallbackGlyph, type FallbackSource } from './fallback';
import { needsShaping, prepareShapers, scriptOf, visualPieces, type ScriptId, type Shaper } from './shape';
import { drawTraceDots, outlineLabel, outlineText, scrambleText, setTraceInfo, type OutlineLabel, type SecurityLevel } from './protect';

export type WatermarkStyle = 'pattern' | 'center' | 'both';

export interface Watermark {
  /** e.g. "KONFIDENSIAL". */
  text: string;
  /** Recipient name printed in the watermark and the footer. */
  recipient?: string;
  /** Date string printed in the footer. */
  date?: string;
  /** 0..1 */
  opacity?: number;
  /** pattern = repeated over the whole page (default), center = one large mark, both. */
  style?: WatermarkStyle;
}

export interface PdfOptions {
  title?: string;
  titlePage?: TitleLine[];
  watermark?: Watermark;
  /** Page size, first-page number, scene number sides, header/footer. */
  print?: PrintSettings;
  /** Date printed for {DATE}. */
  date?: string;
  /** Kinotura notes printed after the script, each from a new page (only when the writer asks). */
  notes?: { title: string; text: string }[];
  /** Fonts for characters Courier cannot draw (CJK, arrows, check marks, emoji…). Without it they print as "?". */
  fallback?: FallbackSource;
  /** Characters that still could not be drawn (no font has them, or the fonts could not be loaded). */
  onMissing?: (chars: string[]) => void;
  /**
   * Kinotura Tinta (regular, bold, italic, bold italic: TTF/WOFF/WOFF2 bytes), embedded so the script looks the same in
   * every viewer. Without it the PDF names the built-in "Courier", which each viewer replaces with its own (owner,
   * 11 Dec: fine in iPad Preview, thin Courier New in OneDrive and on Windows).
   */
  scriptFonts?: { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array; boldItalic: Uint8Array };
  /** Font for the watermark, drawn as outlines (Inter Bold). Without it the watermark is Helvetica text. */
  markFont?: Uint8Array;
  /** 'protected' / 'max': the text layer is scrambled (copy and extraction give junk). 'max' is rasterized later. */
  security?: SecurityLevel;
  /** Speeches printed on a light colour, by paragraph index (rehearsal copy). */
  highlight?: Map<number, string>;
  /** Coloured lines for acts and sequences in the left margin, with their names. */
  structure?: StructureLine[];
  /** Print only these pages (by index); they keep their own numbers. */
  pick?: (page: number) => boolean;
  /** Print only these paragraphs: the rest of each page stays blank (sides). */
  only?: ReadonlySet<number>;
  /** Paper and ink other than white and black (#rrggbb). */
  colors?: { paper: string; ink: string };
  /** Coloured paper for revised pages, or for every page in the colour of `revisionSet`. */
  revisionPaper?: 'changed' | 'all';
  revisionSet?: number;
  /** Date of each revision set, for the header. */
  revisionDates?: Record<string, string>;
  /** Numbered marks beside paragraphs (the comments listed at the back), by paragraph index. */
  markers?: ReadonlyMap<number, string>;
  /** Hidden trace code: in the file's info and as faint dots on every page (src/pdf/protect.ts). */
  trace?: string;
}

/** The watermark's text lines, drawn once as outlines and placed as forms. */
interface Marks {
  pattern: OutlineLabel;
  main: OutlineLabel;
  mainSize: number;
  sub?: OutlineLabel;
  footer: OutlineLabel;
}

async function prepareMarks(pdf: PDFDocument, bytes: Uint8Array | undefined, wm: Watermark | undefined, w: number): Promise<Marks | undefined> {
  if (!bytes || !wm?.text) return undefined;
  try {
    const mod = await import('@pdf-lib/fontkit');
    const fk = (mod.default ?? mod).create(bytes) as unknown as Parameters<typeof outlineText>[0];
    const gray = 0.45;
    const main = wm.text.toUpperCase();
    const mainSize = Math.min(72, (w * 1.05) / Math.max(1, outlineText(fk, main, 1).width));
    return {
      pattern: await outlineLabel(pdf, fk, [main, wm.recipient?.toUpperCase()].filter(Boolean).join('  ·  '), 15, gray),
      main: await outlineLabel(pdf, fk, main, mainSize, gray),
      mainSize,
      sub: wm.recipient ? await outlineLabel(pdf, fk, `UNTUK: ${wm.recipient.toUpperCase()}`, mainSize * 0.4, gray) : undefined,
      footer: await outlineLabel(pdf, fk, [wm.text, wm.recipient ? `Untuk: ${wm.recipient}` : '', wm.date ?? ''].filter(Boolean).join('  ·  '), 8, gray),
    };
  } catch {
    return undefined;
  }
}

/** Place an outline label so its baseline starts at (x, y), rotated by `angle` degrees around that point. */
function placeLabel(p: PDFPage, l: OutlineLabel, x: number, y: number, angle: number, opacity: number): void {
  const rad = (angle * Math.PI) / 180;
  p.drawPage(l.page, { x: x + Math.sin(rad) * l.base, y: y - Math.cos(rad) * l.base, rotate: degrees(angle), opacity });
}

/** The page number printed on script page idx (0-based), or null. Page 1 is unnumbered unless turned on (Final Draft's way; owner decision 2026-12-09). */
export function pageLabel(idx: number, print: PrintSettings = {}, name = String(idx + 1)): string | null {
  return idx > 0 || print.numberFirstPage === true ? `${name}.` : null;
}

const PT = 72;
const LINE = PT / PAGE.linesPerInch;
const SIZE = 12;
const CHAR = PT / PAGE.charsPerInch;

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
  mark: PDFFont;
  /** Character → fallback glyph (embedded font or outline), for characters outside Courier's WinAnsi set. */
  fallback: Map<string, FallbackGlyph>;
  /** Arabic, Devanagari, Thai. */
  shapers?: Map<ScriptId, Shaper>;
  /** Colour of lines and drawn glyphs; text takes the page's own. */
  ink?: ReturnType<typeof rgb>;
}

const hexRgb = (c: string) => rgb(parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255);

const encodeCache = new WeakMap<PDFFont, Map<string, boolean>>();
/** Characters an embedded font has (an embedded font does not throw for missing glyphs, it draws an empty box). */
const coverage = new WeakMap<PDFFont, Set<number>>();

/** Can this font draw the character? (Built-in: WinAnsi encodable; embedded: has a glyph.) */
function canEncode(font: PDFFont, ch: string): boolean {
  const cov = coverage.get(font);
  if (cov) return cov.has(ch.codePointAt(0)!);
  let cache = encodeCache.get(font);
  if (!cache) encodeCache.set(font, (cache = new Map()));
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
  return ok;
}

/** Replace characters a built-in PDF font cannot encode (WinAnsi) with '?'. */
function encodable(font: PDFFont, text: string): string {
  let out = '';
  for (const ch of text) out += canEncode(font, ch) ? ch : '?';
  return out;
}

/**
 * Draw text in Courier, with characters Courier lacks taken from the fallback fonts. Returns the width used.
 * Narrow symbols are centred in their Courier cell (or scaled to fit it), so the grid holds; wide characters (CJK,
 * emoji) keep their own width. Text without such characters takes the old single drawText path.
 */
function drawMixed(page: PDFPage | null, fonts: Fonts, font: PDFFont, text: string, x0: number, y: number): number {
  if (fonts.shapers?.size && needsShaping(text)) {
    let x = x0;
    const pieces = visualPieces(text).map((p) => ({ text: p.text, script: p.kind === 'shaped' ? p.script : undefined, s: p.kind === 'shaped' ? fonts.shapers!.get(p.script)?.(p.text) : undefined }));
    // Wider than the room these characters have on the grid: made smaller, so the line stays inside its margins. One
    // size for all words of a script on the line.
    const sizes = new Map<string, number>();
    for (const id of new Set(pieces.map((p) => p.script))) {
      const mine = pieces.filter((p) => p.script === id && p.s);
      const room = mine.reduce((n, p) => n + cellCount(p.text) * CHAR, 0);
      if (id) sizes.set(id, Math.min(SIZE * 1.08, Math.max(SIZE * 0.7, room / Math.max(0.01, mine.reduce((n, p) => n + p.s!.advance, 0)))));
    }
    for (const piece of pieces) {
      const { s } = piece;
      if (!s) {
        x += drawPlain(page, fonts, font, piece.text, x, y);
        continue;
      }
      const size = sizes.get(piece.script!)!;
      if (page && s.d) page.drawSvgPath(s.d, { x, y, scale: size, color: fonts.ink ?? rgb(0, 0, 0), borderWidth: 0 });
      x += s.advance * size;
    }
    return x - x0;
  }
  return drawPlain(page, fonts, font, text, x0, y);
}

function drawPlain(page: PDFPage | null, fonts: Fonts, font: PDFFont, text: string, x0: number, y: number): number {
  if (!fonts.fallback.size || [...text].every((ch) => canEncode(font, ch))) {
    if (page) page.drawText(encodable(font, text), { x: x0, y, size: SIZE, font });
    return cellCount(text) * CHAR;
  }
  let x = x0;
  let run = '';
  const flush = () => {
    if (!run) return;
    if (page) page.drawText(run, { x, y, size: SIZE, font });
    x += cellCount(run) * CHAR;
    run = '';
  };
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (canEncode(font, ch)) {
      run += ch;
      continue;
    }
    if (isInvisible(cp)) continue;
    flush();
    const fb = fonts.fallback.get(ch);
    if (!fb) {
      if (page) page.drawText('?', { x, y, size: SIZE, font });
      x += CHAR;
      continue;
    }
    const w = 'font' in fb ? fb.font.widthOfTextAtSize(ch, SIZE) : fb.advance * SIZE;
    const draw = (gx: number, gy: number, size: number) => {
      if (!page) return;
      if ('font' in fb) page.drawText(ch, { x: gx, y: gy, size, font: fb.font });
      else page.drawSvgPath(fb.d, { x: gx, y: gy, scale: size, color: fonts.ink ?? rgb(0, 0, 0), borderWidth: 0 });
    };
    if (!isWide(cp) && w <= CHAR * 1.05) {
      draw(x + (CHAR - w) / 2, y, SIZE);
      x += CHAR;
    } else if (!isWide(cp) && w <= CHAR * 1.9) {
      const size = (SIZE * CHAR) / w;
      draw(x, y + (SIZE - size) * 0.3, size);
      x += CHAR;
    } else {
      draw(x, y, SIZE);
      x += Math.max(CHAR, w);
    }
  }
  flush();
  return x - x0;
}

function fontFor(f: Fonts, s: { bold?: boolean; italic?: boolean }): PDFFont {
  if (s.bold && s.italic) return f.boldItalic;
  if (s.bold) return f.bold;
  if (s.italic) return f.italic;
  return f.regular;
}

/** Draw text on the grid starting at `left` inches, line `i` of the page body. */
function drawSpans(page: PDFPage, fonts: Fonts, spans: Span[], left: number, y: number): void {
  let x = left * PT;
  for (const span of spans) {
    if (!span.text) continue;
    const font = fontFor(fonts, span);
    const w = drawMixed(page, fonts, font, span.text, x, y);
    if (span.underline) {
      page.drawLine({ start: { x, y: y - 1.6 }, end: { x: x + w, y: y - 1.6 }, thickness: 0.6, ...(fonts.ink ? { color: fonts.ink } : {}) });
    }
    if (span.strike) {
      page.drawLine({ start: { x, y: y + 3.4 }, end: { x: x + w, y: y + 3.4 }, thickness: 0.7, ...(fonts.ink ? { color: fonts.ink } : {}) });
    }
    x += w;
  }
}

function baseline(i: number, h: number): number {
  // Baseline sits ~0.8 of the line height below the top of the line box.
  return h - PAGE.topIn * PT - i * LINE - LINE * 0.8;
}

function drawTitlePages(sheet: () => PDFPage, fonts: Fonts, lines: TitleLine[], w: number, h: number, maxLines: number, wm?: Watermark, marks?: Marks): void {
  const left = 1.0;
  const right = 7.5;
  const width = Math.round((right - left) * PAGE.charsPerInch);
  let page = sheet();
  if (wm?.text) drawWatermark(page, fonts.mark, wm, w, h, marks);
  let i = 0;
  for (const line of lines) {
    if ((line.newPage && i > 0) || i >= maxLines) {
      page = sheet();
      if (wm?.text) drawWatermark(page, fonts.mark, wm, w, h, marks);
      i = 0;
    }
    // Wrap long title lines on the grid.
    const parts: string[] = [];
    let rest = line.text;
    while (rest.length > width) {
      const cut = rest.lastIndexOf(' ', width);
      parts.push(rest.slice(0, cut > 0 ? cut : width));
      rest = rest.slice(cut > 0 ? cut + 1 : width);
    }
    parts.push(rest);
    for (const text of parts) {
      if (text) {
        const len = cellCount(text) / PAGE.charsPerInch;
        const x = line.align === 'center' ? (left + right) / 2 - len / 2 : line.align === 'right' ? right - len : left;
        drawSpans(page, fonts, [{ text, bold: line.bold, italic: line.italic, underline: line.underline }], x, baseline(i, h));
      }
      i += 1;
    }
  }
}

/** Embed Kinotura Tinta (subset to the glyphs used). Undefined when not given or unreadable: built-in Courier then. */
async function embedScriptFonts(pdf: PDFDocument, f: PdfOptions['scriptFonts']): Promise<Fonts | undefined> {
  if (!f) return undefined;
  try {
    const mod = await import('@pdf-lib/fontkit');
    const fontkit = (mod.default ?? mod) as unknown as { create(b: Uint8Array): { characterSet: number[] } };
    pdf.registerFontkit(fontkit as never);
    const embed = async (b: Uint8Array) => {
      const font = await pdf.embedFont(b, { subset: true });
      coverage.set(font, new Set(fontkit.create(b).characterSet));
      return font;
    };
    return {
      regular: await embed(f.regular),
      bold: await embed(f.bold),
      italic: await embed(f.italic),
      boldItalic: await embed(f.boldItalic),
      mark: await pdf.embedFont(StandardFonts.HelveticaBold),
      fallback: new Map(),
    };
  } catch {
    return undefined;
  }
}

export async function layoutToPdf(layout: Layout, opts: PdfOptions = {}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.title ?? 'Naskah');
  pdf.setCreator('Kinotura');
  pdf.setProducer('Kinotura');

  // Script faces: Kinotura Tinta embedded when given (same look everywhere; 0.5996em ≈ Courier's 0.6em, and every
  // span is placed on the grid, so nothing drifts), else the built-in Courier faces (exactly 0.6em).
  const fonts: Fonts = (await embedScriptFonts(pdf, opts.scriptFonts)) ?? {
    regular: await pdf.embedFont(StandardFonts.Courier),
    bold: await pdf.embedFont(StandardFonts.CourierBold),
    italic: await pdf.embedFont(StandardFonts.CourierOblique),
    boldItalic: await pdf.embedFont(StandardFonts.CourierBoldOblique),
    mark: await pdf.embedFont(StandardFonts.HelveticaBold),
    fallback: new Map(),
  };
  const print = opts.print ?? {};
  const paper = paperOf(print);
  const w = paper.widthIn * PT;
  const h = paper.heightIn * PT;
  const wm = opts.watermark;
  const sides = print.sceneNumberSides ?? 'both';
  const band = (kind: 'header' | 'footer', idx: number) => bandOn(print, kind, idx, { title: opts.title, date: opts.date, page: pageName(layout, idx) });
  const ink = opts.colors && /^#[0-9a-f]{6}$/i.test(opts.colors.ink) ? hexRgb(opts.colors.ink) : undefined;
  /** A sheet with its colour, and the ink every text on it gets. */
  const sheet = (paper?: string): PDFPage => {
    const p = pdf.addPage([w, h]);
    const bg = paper ?? opts.colors?.paper;
    if (bg && /^#[0-9a-f]{6}$/i.test(bg) && bg.toLowerCase() !== '#ffffff') p.drawRectangle({ x: 0, y: 0, width: w, height: h, color: hexRgb(bg) });
    if (ink) p.setFontColor(ink);
    return p;
  };
  fonts.ink = ink;
  // Characters Courier cannot draw, anywhere in the PDF text (script, title page, header/footer, notes).
  const strange = new Set<string>();
  const scan = (t: string | undefined) => {
    if (t) for (const ch of t) if (!canEncode(fonts.regular, ch) && !isInvisible(ch.codePointAt(0)!)) strange.add(ch);
  };
  for (const page of layout.pages)
    for (const line of page.lines) {
      scan(line?.text);
      scan(line?.right?.text);
    }
  opts.titlePage?.forEach((l) => scan(l.text));
  opts.notes?.forEach((n) => (scan(n.title), scan(n.text)));
  for (const kind of ['header', 'footer'] as const) Object.values(band(kind, 1) ?? {}).forEach((t) => scan(t as string));
  if (opts.fallback) {
    const scripts = [...strange].map(scriptOf).filter((x): x is ScriptId => !!x);
    fonts.shapers = await prepareShapers(scripts, opts.fallback);
    for (const ch of strange) if (fonts.shapers.has(scriptOf(ch)!)) strange.delete(ch);
  }
  if (strange.size) {
    if (opts.fallback) {
      const fb = await prepareFallback(pdf, strange, opts.fallback);
      fonts.fallback = fb.fonts;
      if (fb.missing.length) opts.onMissing?.(fb.missing);
    } else opts.onMissing?.([...strange]);
  }
  const marks = await prepareMarks(pdf, opts.markFont, wm, w);
  /** Header or footer: left at the text margin, centred on the paper, right up to `right` (before the page number). */
  const drawBand = (p: PDFPage, b: ReturnType<typeof band>, y: number, right: number) => {
    if (!b) return;
    const width = (t: string) => drawMixed(null, fonts, fonts.regular, t, 0, y);
    if (b.left) drawMixed(p, fonts, fonts.regular, b.left, 1.5 * PT, y);
    if (b.center) drawMixed(p, fonts, fonts.regular, b.center, w / 2 - width(b.center) / 2, y);
    if (b.right) drawMixed(p, fonts, fonts.regular, b.right, right - width(b.right), y);
  };

  if (opts.titlePage?.some((l) => l.text.trim())) drawTitlePages(sheet, fonts, opts.titlePage, w, h, paper.lines, wm, marks);

  layout.pages.forEach((full, idx) => {
    if (opts.pick && !opts.pick(idx)) return;
    const keep = opts.only;
    const page = keep ? { ...full, lines: full.lines.map((l) => (l && !keep.has(l.para) ? null : l)) } : full;
    if (keep && !page.lines.some(Boolean)) return;
    const changed = Math.max(0, ...page.lines.map((l) => (l?.text && l.revision) || (l?.right?.text && l.right.revision) || 0));
    const set = opts.revisionPaper === 'all' ? opts.revisionSet : opts.revisionPaper ? changed : 0;
    const p = sheet(revisionSet(set || undefined)?.paper);
    if (wm?.text) drawWatermark(p, fonts.mark, wm, w, h, marks);
    const label = pageLabel(idx, print, pageName(layout, idx));
    const top = band('header', idx);
    drawBand(p, top, h - PAGE.numberTopIn * PT - SIZE, PAGE.numberRightIn * PT - (label ? (label.length + 2) * CHAR : 0));
    drawBand(p, band('footer', idx), 0.62 * PT, PAGE.numberRightIn * PT);
    if (label) {
      p.drawText(label, {
        x: PAGE.numberRightIn * PT - fonts.regular.widthOfTextAtSize(label, SIZE),
        y: h - PAGE.numberTopIn * PT - SIZE,
        size: SIZE,
        font: fonts.regular,
      });
    }

    // Revised lines: an asterisk in the right margin (Final Draft puts it at 7.75in), and the
    // revision named in the header of the page.
    const revs = new Set<number>();
    page.lines.forEach((line, i) => {
      const rev = (line?.text && line.revision) || (line?.right?.text && line.right.revision);
      if (!line || !rev) return;
      revs.add(rev);
      p.drawText('*', { x: Math.min(7.75, paper.widthIn - 0.4) * PT, y: baseline(i, h), size: SIZE, font: fonts.regular });
    });
    if (revs.size) {
      const label = encodable(fonts.regular, `Revisi ${revisionSet(Math.max(...revs))?.label ?? ''} ${opts.revisionDates?.[Math.max(...revs)] ?? opts.date ?? ''}`.trim());
      p.drawText(label, { x: 1.5 * PT + (top?.left ? (cellCount(top.left) + 2) * CHAR : 0), y: h - PAGE.numberTopIn * PT - SIZE, size: 10, font: fonts.regular });
    }

    if (opts.structure?.length) drawStructure(p, fonts, page.lines, opts.structure, h);

    // Colours first, text over them.
    if (opts.highlight?.size)
      page.lines.forEach((line, i) => {
        for (const l of [line, line?.right]) {
          const c = l?.text && opts.highlight!.get(l.para);
          if (!c) continue;
          const tint = (k: number) => 1 - (1 - parseInt(c.slice(k, k + 2), 16) / 255) * 0.38;
          p.drawRectangle({ x: l.left * PT - 3, y: baseline(i, h) - LINE * 0.2, width: cellCount(l.text) * CHAR + 6, height: LINE, color: rgb(tint(1), tint(3), tint(5)) });
        }
      });

    // A marker stands beside the first line of its paragraph on this page.
    const marked = new Set<number>();
    page.lines.forEach((line, i) => {
      const m = line && !line.synthetic && opts.markers?.get(line.para);
      if (!m || marked.has(line.para)) return;
      marked.add(line.para);
      p.drawText(m, { x: 7.72 * PT, y: baseline(i, h) + 1, size: 8, font: fonts.bold, color: rgb(0.72, 0.32, 0.1) });
    });

    page.lines.forEach((line, i) => {
      if (!line) return;
      const y = baseline(i, h);
      // Dual dialogue: the right column's line on the same row.
      if (line.right?.text) drawSpans(p, fonts, line.right.spans ?? [{ text: line.right.text }], line.right.left, y);
      if (!line.text) return;
      drawSpans(p, fonts, line.spans ?? [{ text: line.text }], line.left, y);
      if (line.sceneNumber) {
        const n = encodable(fonts.regular, line.sceneNumber);
        if (sides !== 'right') p.drawText(n, { x: PAGE.sceneNumberLeftIn * PT, y, size: SIZE, font: fonts.regular });
        const afterText = (line.left + cellCount(line.text) / PAGE.charsPerInch) * PT + CHAR * 2;
        if (sides !== 'left') p.drawText(n, { x: Math.max(PAGE.sceneNumberRightIn * PT, afterText), y, size: SIZE, font: fonts.regular });
      }
    });
  });

  if (opts.notes?.length) drawNotes(sheet, fonts, opts.notes, w, h, paper.lines, wm, marks);

  // Hidden trace on every page + in the file info; scrambled text layer for the protected levels.
  if (opts.trace) {
    const bg = opts.colors?.paper;
    const dark = !!bg && parseInt(bg.slice(3, 5), 16) < 128;
    for (const p of pdf.getPages()) drawTraceDots(p, opts.trace, dark);
    setTraceInfo(pdf, opts.trace);
  }
  if (opts.security === 'protected' || opts.security === 'max') {
    const embedded = [fonts.regular, fonts.bold, fonts.italic, fonts.boldItalic].filter((f) => coverage.has(f));
    for (const g of fonts.fallback.values()) if ('font' in g) embedded.push(g.font);
    await scrambleText(pdf, embedded);
  }
  return pdf.save();
}

/** One line per act (left) and sequence (beside it) over the lines of this page that belong to it, its name along it. */
function drawStructure(p: PDFPage, fonts: Fonts, lines: Layout['pages'][number]['lines'], parts: StructureLine[], h: number): void {
  const at = lines.map((l) => l?.para ?? -1);
  for (const s of parts) {
    const inside = (k: number) => k >= s.from && k < s.to;
    const first = at.findIndex(inside);
    if (first < 0) continue;
    let last = at.length - 1;
    while (!inside(at[last])) last--;
    const act = s.level === 'act';
    const x = (act ? 0.34 : 0.52) * PT;
    const top = baseline(first, h) + LINE * 0.8;
    const bottom = baseline(last, h) - LINE * 0.2;
    const c = (k: number) => parseInt(s.color.slice(k, k + 2), 16) / 255;
    const color = rgb(c(1), c(3), c(5));
    p.drawRectangle({ x, y: bottom, width: act ? 3 : 1.5, height: top - bottom, color, opacity: act ? 1 : 0.7 });
    // The name reads upwards beside the line, as far as it fits.
    const size = 6.5;
    const name = encodable(fonts.regular, s.title).slice(0, Math.floor((top - bottom) / (size * 0.6)));
    if (name.length < 3) continue;
    const tw = fonts.regular.widthOfTextAtSize(name, size);
    p.drawText(name, { x: x + (act ? 9.5 : 8), y: top - tw, size, font: fonts.regular, rotate: degrees(90), color: rgb(0.35, 0.35, 0.35) });
  }
}

/** Notes after the script: title in bold, text wrapped at 60 characters (the action width). */
function drawNotes(sheet: () => PDFPage, fonts: Fonts, notes: { title: string; text: string }[], w: number, h: number, maxLines: number, wm?: Watermark, marks?: Marks): void {
  const width = 60;
  for (const note of notes) {
    const lines: { text: string; bold?: boolean }[] = [{ text: note.title.toUpperCase(), bold: true }, { text: '' }];
    for (const para of note.text.split('\n')) {
      if (!para.trim()) {
        lines.push({ text: '' });
        continue;
      }
      let rest = para;
      while (rest.length > width) {
        let cut = rest.lastIndexOf(' ', width);
        if (cut <= 0) cut = width;
        lines.push({ text: rest.slice(0, cut) });
        rest = rest.slice(cut).trimStart();
      }
      lines.push({ text: rest });
    }
    let page: PDFPage | undefined;
    let i = 0;
    for (const l of lines) {
      if (!page || i >= maxLines) {
        page = sheet();
        if (wm?.text) drawWatermark(page, fonts.mark, wm, w, h, marks);
        i = 0;
      }
      if (l.text) drawSpans(page, fonts, [{ text: l.text, bold: l.bold }], 1.5, baseline(i, h));
      i += 1;
    }
  }
}

function drawWatermark(p: PDFPage, font: PDFFont, wm: Watermark, w: number, h: number, marks?: Marks): void {
  const opacity = wm.opacity ?? 0.12;
  const color = rgb(0.45, 0.45, 0.45);
  const style = wm.style ?? 'pattern';
  const angle = 35;
  const rad = (angle * Math.PI) / 180;

  // Outlines (no text a tool could filter out by font: owner, 11 Dec).
  if (marks) {
    if (style === 'pattern' || style === 'both') {
      const tw = marks.pattern.width;
      const stepX = tw + 70;
      const stepY = 92;
      const reach = Math.hypot(w, h);
      let row = 0;
      for (let y = -reach / 2; y < reach; y += stepY, row++) {
        for (let x = -reach / 2 + (row % 2) * (stepX / 2); x < reach; x += stepX) {
          const cx = w / 2 + (x - w / 2) * Math.cos(rad) - (y - h / 2) * Math.sin(rad);
          const cy = h / 2 + (x - w / 2) * Math.sin(rad) + (y - h / 2) * Math.cos(rad);
          if (cx < -tw || cx > w + tw || cy < -tw || cy > h + tw) continue;
          placeLabel(p, marks.pattern, cx, cy, angle, opacity * 0.75);
        }
      }
    }
    if (style === 'center' || style === 'both') {
      const size = marks.mainSize;
      const textW = marks.main.width;
      placeLabel(p, marks.main, w / 2 - (Math.cos(rad) * textW) / 2 + (Math.sin(rad) * size) / 3, h / 2 - (Math.sin(rad) * textW) / 2 - (Math.cos(rad) * size) / 3, angle, opacity);
      if (marks.sub) {
        const off = size * 0.9;
        const subW = marks.sub.width;
        placeLabel(p, marks.sub, w / 2 - (Math.cos(rad) * subW) / 2 + Math.sin(rad) * off, h / 2 - (Math.sin(rad) * subW) / 2 - Math.cos(rad) * off, angle, opacity);
      }
    }
    placeLabel(p, marks.footer, w / 2 - marks.footer.width / 2, 0.32 * PT, 0, Math.min(1, opacity * 4));
    return;
  }

  if (style === 'pattern' || style === 'both') {
    // Repeat "KONFIDENSIAL · BUDI" over the whole page in a staggered grid, so cropping or
    // covering one spot does not remove it.
    const label = encodable(font, [wm.text.toUpperCase(), wm.recipient?.toUpperCase()].filter(Boolean).join('  ·  '));
    const size = 15;
    const tw = font.widthOfTextAtSize(label, size);
    const stepX = tw + 70;
    const stepY = 92;
    const reach = Math.hypot(w, h);
    let row = 0;
    for (let y = -reach / 2; y < reach; y += stepY, row++) {
      for (let x = -reach / 2 + (row % 2) * (stepX / 2); x < reach; x += stepX) {
        // Rotate the grid around the page centre.
        const cx = w / 2 + (x - w / 2) * Math.cos(rad) - (y - h / 2) * Math.sin(rad);
        const cy = h / 2 + (x - w / 2) * Math.sin(rad) + (y - h / 2) * Math.cos(rad);
        if (cx < -tw || cx > w + tw || cy < -tw || cy > h + tw) continue;
        p.drawText(label, { x: cx, y: cy, size, font, color, opacity: opacity * 0.75, rotate: degrees(angle) });
      }
    }
  }

  if (style === 'center' || style === 'both') {
    const main = encodable(font, wm.text.toUpperCase());
    const size = Math.min(72, (w * 1.05) / Math.max(1, font.widthOfTextAtSize(main, 1)));
    const textW = font.widthOfTextAtSize(main, size);
    const x = w / 2 - (Math.cos(rad) * textW) / 2 + (Math.sin(rad) * size) / 3;
    const y = h / 2 - (Math.sin(rad) * textW) / 2 - (Math.cos(rad) * size) / 3;
    p.drawText(main, { x, y, size, font, color, opacity, rotate: degrees(angle) });
    if (wm.recipient) {
      const sub = encodable(font, `UNTUK: ${wm.recipient.toUpperCase()}`);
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
  }

  const footer = encodable(font, [wm.text, wm.recipient ? `Untuk: ${wm.recipient}` : '', wm.date ?? ''].filter(Boolean).join('  ·  '));
  const fSize = 8;
  p.drawText(footer, {
    x: w / 2 - font.widthOfTextAtSize(footer, fSize) / 2,
    y: 0.32 * PT,
    size: fSize,
    font,
    color,
    opacity: Math.min(1, opacity * 4),
  });
}
