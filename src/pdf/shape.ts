// Arabic, Devanagari and Thai in the PDF. Their letters join, stack and (Arabic) run from right to left, so they cannot
// be drawn one by one: each stretch is shaped by fontkit with its own Noto font and drawn as an outline. It looks right
// everywhere; it cannot be copied out of the PDF as text.

import type { FallbackEntry, FallbackSource } from './fallback';

const ARABIC = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFC';
const DEVANAGARI = '\\u0900-\\u097F\\uA8E0-\\uA8FF';
const THAI = '\\u0E00-\\u0E7F';

export type ScriptId = 'arab' | 'deva' | 'thai';
const SCRIPTS: { id: ScriptId; family: string; one: RegExp }[] = [
  { id: 'arab', family: 'noto-naskh-arabic', one: new RegExp(`[${ARABIC}]`) },
  { id: 'deva', family: 'noto-sans-devanagari', one: new RegExp(`[${DEVANAGARI}]`) },
  { id: 'thai', family: 'noto-sans-thai', one: new RegExp(`[${THAI}]`) },
];
/** Fonts that are only used through here. */
export const SHAPED_FAMILIES = new Set(SCRIPTS.map((s) => s.family));

export const scriptOf = (ch: string): ScriptId | undefined => SCRIPTS.find((s) => s.one.test(ch))?.id;
/** Is there anything in this text that has to be shaped? */
export const needsShaping = (t: string): boolean => SCRIPTS.some((s) => s.one.test(t));

export interface Shaped {
  /** SVG path at 1 pt, y pointing down. */
  d: string;
  advance: number;
}
export type Shaper = (text: string) => Shaped;

export type Piece = { kind: 'plain'; text: string } | { kind: 'shaped'; script: ScriptId; text: string };

const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«' };

/**
 * A line in the order it is drawn, from left to right. Text stays left to right; a stretch of Arabic, with the
 * punctuation and numbers inside it, is turned around (numbers themselves are not).
 */
export function visualPieces(line: string): Piece[] {
  const out: Piece[] = [];
  const plain = (t: string) => {
    const last = out[out.length - 1];
    if (!t) return;
    if (last?.kind === 'plain') last.text += t;
    else out.push({ kind: 'plain', text: t });
  };
  const zone = new RegExp(`[${ARABIC}](?:[^\\p{L}]*[${ARABIC}]|[${ARABIC}])*`, 'gu');
  let at = 0;
  for (const m of line.matchAll(zone)) {
    other(line.slice(at, m.index));
    // Inside: words, numbers and single signs, last one first.
    const bits = m[0].match(new RegExp(`[${ARABIC}]+(?: +[${ARABIC}]+)*|\\d+(?:[.,:]\\d+)*|[^]`, 'gu')) ?? [];
    for (const b of bits.reverse()) {
      if (scriptOf(b) === 'arab') out.push({ kind: 'shaped', script: 'arab', text: b });
      else out.push({ kind: 'plain', text: MIRROR[b] ?? b });
    }
    at = m.index + m[0].length;
  }
  other(line.slice(at));
  return out;

  function other(t: string): void {
    let run = '';
    let script: ScriptId | undefined;
    const flush = () => {
      if (run && script) out.push({ kind: 'shaped', script, text: run });
      else plain(run);
      run = '';
    };
    for (const ch of t) {
      // Joiners belong to what they join.
      const s = /[\u200c\u200d]/.test(ch) ? script : scriptOf(ch);
      if (s !== script) {
        flush();
        script = s;
      }
      run += ch;
    }
    flush();
  }
}

interface Glyph {
  path: { scale(x: number, y: number): { translate(x: number, y: number): { toSVG(): string } } };
}
interface FkFont {
  unitsPerEm: number;
  layout(text: string, features?: unknown, script?: string, language?: string, direction?: string): { glyphs: Glyph[]; positions: { xAdvance: number; xOffset: number; yOffset: number }[] };
}

/** Load a shaper for each of these scripts. Those whose font cannot be loaded are left out. */
export async function prepareShapers(scripts: Iterable<ScriptId>, source: FallbackSource): Promise<Map<ScriptId, Shaper>> {
  const out = new Map<ScriptId, Shaper>();
  const want = [...new Set(scripts)];
  if (!want.length) return out;
  let index: FallbackEntry[];
  let fontkit: { create(b: Uint8Array): FkFont };
  try {
    index = await source.index();
    // This build of fontkit was compiled for a global it does not bring along; Indic shaping needs it.
    await import('regenerator-runtime/runtime.js');
    const mod = await import('@pdf-lib/fontkit');
    fontkit = (mod.default ?? mod) as unknown as typeof fontkit;
  } catch {
    return out;
  }
  for (const id of want) {
    const s = SCRIPTS.find((x) => x.id === id)!;
    const probe = { arab: 0x0645, deva: 0x0915, thai: 0x0e01 }[id];
    const entry = index.find((e) => e.family === s.family && e.ranges.some(([a, b]) => probe >= a && probe <= b));
    if (!entry) continue;
    try {
      const font = fontkit.create(await source.bytes(entry.file));
      const u = 1 / font.unitsPerEm;
      out.set(id, (text) => {
        const run = font.layout(text, undefined, id === 'deva' ? 'dev2' : id, undefined, id === 'arab' ? 'rtl' : 'ltr');
        let x = 0;
        let d = '';
        run.glyphs.forEach((g, i) => {
          const p = run.positions[i];
          d += g.path.scale(u, -u).translate((x + p.xOffset) * u, -p.yOffset * u).toSVG();
          x += p.xAdvance;
        });
        return { d, advance: x * u };
      });
    } catch {
      // no font, no shaper: the characters are reported as missing
    }
  }
  return out;
}
