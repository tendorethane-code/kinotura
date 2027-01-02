// Characters the built-in PDF Courier cannot draw (outside WinAnsi: 囍, →, ✓, ★, emoji, ā, Korean…) used to print as
// "?" (owner, 11 Dec). They are now drawn from embedded fallback fonts (DejaVu Mono for symbols, at Courier's width;
// Noto for CJK and emoji), subset to the glyphs used. Ordinary text stays in Courier, so pages and line breaks do not
// change, and a script without such characters produces the same PDF as before.
import type { PDFDocument, PDFFont } from 'pdf-lib';

export interface FallbackEntry {
  family: string;
  file: string;
  ranges: [number, number][];
}

/** Where the font index and files come from: the app fetches them, tests read them from node_modules. */
export interface FallbackSource {
  index(): Promise<FallbackEntry[]>;
  bytes(file: string): Promise<Uint8Array>;
}

/** The app: files copied to <base>/fonts/fb/ at build time (tools/fallback-fonts.mjs), fetched only when needed. */
export function webFallbackSource(base: string): FallbackSource {
  let idx: Promise<FallbackEntry[]> | undefined;
  return {
    index: () =>
      // The list is kept for offline use (cache first): change ?v when it changes, or a device keeps the old one.
      (idx ??= fetch(`${base}fonts/fb/index.json?v=2`).then((r) => {
        if (!r.ok) throw new Error(`index ${r.status}`);
        return r.json() as Promise<FallbackEntry[]>;
      })),
    bytes: async (file) => {
      const r = await fetch(`${base}fonts/fb/${file}`);
      if (!r.ok) throw new Error(`${file} ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    },
  };
}

/** Zero-width code points that are never drawn on their own (emoji variation selectors, joiners). */
export function isInvisible(cp: number): boolean {
  return cp === 0xfe0e || cp === 0xfe0f || cp === 0x200d || cp === 0x200c || cp === 0x200b;
}

/** East Asian wide characters and emoji: drawn at their own width instead of squeezed into one Courier cell. */
export function isWide(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0xa4cf) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe30 && cp <= 0xfe4f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x3fffd)
  );
}

/**
 * How a character is drawn: from an embedded font, or (Noto Emoji, whose embedded font file PDF readers reject)
 * as a vector outline. `d` is an SVG path for a 1 pt font size, y pointing down; `advance` is per 1 pt.
 */
export type FallbackGlyph = { font: PDFFont } | { d: string; advance: number };

export interface PreparedFallback {
  /** Character → how to draw it. */
  fonts: Map<string, FallbackGlyph>;
  /** Characters no fallback font could provide (or the fonts could not be loaded, e.g. offline). */
  missing: string[];
}

/** Embed fallback fonts for the given characters (each a single code point). */
export async function prepareFallback(pdf: PDFDocument, chars: Iterable<string>, source: FallbackSource): Promise<PreparedFallback> {
  const fonts = new Map<string, FallbackGlyph>();
  const missing: string[] = [];
  const want = [...new Set(chars)];
  if (!want.length) return { fonts, missing };
  let entries: FallbackEntry[];
  type Path = { scale(x: number, y: number): Path; toSVG(): string };
  type FkFont = { unitsPerEm: number; hasGlyphForCodePoint(cp: number): boolean; glyphForCodePoint(cp: number): { path: Path; advanceWidth: number } };
  let fontkit: { create(b: Uint8Array): FkFont };
  try {
    entries = await source.index();
    const mod = await import('@pdf-lib/fontkit');
    fontkit = (mod.default ?? mod) as unknown as typeof fontkit;
    pdf.registerFontkit(fontkit as never);
  } catch {
    return { fonts, missing: want };
  }
  type Loaded = { has(cp: number): boolean; glyph(cp: number): Promise<FallbackGlyph> };
  const loaded = new Map<string, Promise<Loaded | undefined>>();
  const load = (file: string, outline: boolean) => {
    let p = loaded.get(file);
    if (!p) {
      p = source
        .bytes(file)
        .then((b) => {
          const parsed = fontkit.create(b);
          let embedded: Promise<PDFFont> | undefined;
          const glyph = async (cp: number): Promise<FallbackGlyph> => {
            if (!outline) return { font: await (embedded ??= pdf.embedFont(b, { subset: true })) };
            const g = parsed.glyphForCodePoint(cp);
            const u = 1 / parsed.unitsPerEm;
            return { d: g.path.scale(u, -u).toSVG(), advance: g.advanceWidth * u };
          };
          return { has: (cp: number) => parsed.hasGlyphForCodePoint(cp), glyph };
        })
        .catch(() => undefined);
      loaded.set(file, p);
    }
    return p;
  };
  for (const ch of want) {
    const cp = ch.codePointAt(0)!;
    let found: FallbackGlyph | undefined;
    for (const e of entries) {
      if (!e.ranges.some(([lo, hi]) => cp >= lo && cp <= hi)) continue;
      const f = await load(e.file, e.family === 'noto-emoji');
      if (f?.has(cp)) {
        found = await f.glyph(cp);
        break;
      }
    }
    if (found) fonts.set(ch, found);
    else missing.push(ch);
  }
  return { fonts, missing };
}
