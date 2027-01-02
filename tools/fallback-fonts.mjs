// Fallback fonts for the PDF: characters the built-in Courier cannot draw (CJK such as 囍, arrows, check marks,
// symbols, emoji, Latin letters outside WinAnsi). Built from @fontsource packages (Noto, SIL OFL): their per-range
// subset files are copied to public/fonts/fb/ with an index (file → unicode ranges), so the app downloads only the
// small file that holds a character, and only when a PDF needs it. Used by the Vite build and by the tests.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Priority order: monospaced first (keeps the Courier grid), then symbols, then CJK, then emoji. */
export const FALLBACK_PACKAGES = [
  // The script face's own Latin Extended file (ā, ő, ł…), so those letters match. Made by tools/tinta.py.
  'tinta',
  // DejaVu Mono: one file holds the whole font (arrows, check marks, stars, box drawing, Greek, Cyrillic…), 0.6em wide
  // like Courier; its CSS only lists the Latin range, so it is offered for every character and checked per glyph.
  'dejavu-mono',
  'noto-sans-mono',
  'noto-sans-symbols-2',
  'noto-sans-math',
  'noto-sans-symbols',
  'noto-sans-sc',
  'noto-sans-kr',
  'noto-emoji',
  // Shaped, not drawn letter by letter (src/pdf/shape.ts).
  'noto-naskh-arabic',
  'noto-sans-devanagari',
  'noto-sans-thai',
];

function parseRanges(s) {
  return s.split(',').map((r) => {
    const m = r.trim().replace(/^U\+/i, '').split('-');
    const lo = parseInt(m[0].replace(/\?/g, '0'), 16);
    const hi = m[1] ? parseInt(m[1], 16) : m[0].includes('?') ? parseInt(m[0].replace(/\?/g, 'F'), 16) : lo;
    return [lo, hi];
  });
}

/** Entries in priority order: { family, file, src (absolute path), ranges: [[lo, hi], ...] }. */
export function fallbackFontEntries() {
  const out = [];
  for (const pkg of FALLBACK_PACKAGES) {
    const dir = join(ROOT, 'node_modules', '@fontsource', pkg);
    if (pkg === 'dejavu-mono') {
      const file = 'dejavu-mono-latin-400-normal.woff';
      out.push({ family: pkg, file, src: join(dir, 'files', file), ranges: [[0x80, 0x10ffff]] });
      continue;
    }
    if (pkg === 'tinta') {
      const range = /-latin-ext-400-normal \*\/[^}]*unicode-range:\s*([^;]+);/.exec(readFileSync(join(ROOT, 'src/fonts/tinta.css'), 'utf8'));
      const file = 'tinta-latin-ext-400-normal.woff';
      out.push({ family: pkg, file, src: join(ROOT, 'src/fonts', file), ranges: parseRanges(range[1]) });
      continue;
    }
    const css = readFileSync(join(dir, '400.css'), 'utf8');
    for (const block of css.split('@font-face').slice(1)) {
      const woff = /url\(\.\/files\/([^)]+?-400-normal\.woff)\)/.exec(block);
      const range = /unicode-range:\s*([^;]+);/.exec(block);
      if (!woff || !range) continue;
      out.push({ family: pkg, file: woff[1], src: join(dir, 'files', woff[1]), ranges: parseRanges(range[1]) });
    }
  }
  return out;
}

/** Copy the subset files and write index.json into outDir (default public/fonts/fb). Skips files already there. */
export function writeFallbackFonts(outDir = join(ROOT, 'public', 'fonts', 'fb')) {
  mkdirSync(outDir, { recursive: true });
  const entries = fallbackFontEntries();
  for (const e of entries) {
    const dst = join(outDir, e.file);
    if (!existsSync(dst)) copyFileSync(e.src, dst);
  }
  // An open older version of the app still asks for this one (its list is cached on the device).
  const old = 'courier-prime-latin-ext-400-normal.woff';
  copyFileSync(join(ROOT, 'node_modules/@fontsource/courier-prime/files', old), join(outDir, old));
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(entries.map(({ family, file, ranges }) => ({ family, file, ranges }))));
  // The font licences (SIL OFL; Bitstream Vera for DejaVu) travel with the fonts.
  for (const pkg of FALLBACK_PACKAGES) {
    const lic = pkg === 'tinta' ? join(ROOT, 'src/fonts/OFL.txt') : join(ROOT, 'node_modules', '@fontsource', pkg, 'LICENSE');
    if (existsSync(lic)) copyFileSync(lic, join(outDir, `LICENSE-${pkg}.txt`));
  }
  return entries.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`fallback fonts: ${writeFallbackFonts()} files`);
}
