import { ELEMENTS, LINES_PER_PAGE, charsPerLine } from '../model/elements';
import { paragraphText, type ElementType, type Paragraph } from '../model/types';

// Pagination on an integer character grid: a line holds charsPerLine(type) characters (10 per inch)
// and a page holds LINES_PER_PAGE lines (6 per inch). It never measures rendered text, so every
// device computes the same page breaks.
//
// Rules implemented (from Final Draft's public docs; exact tie-breaking is UNVERIFIED):
// - a scene heading is never left alone at the bottom of a page;
// - dialogue splits only at a sentence end, with (MORE) at the bottom and CHARACTER (CONT'D) on top
//   of the next page; a parenthetical stays with the dialogue that follows it;
// - action splits at a sentence end only if at least 2 lines stay on each page, else it moves whole;
// - blank lines before an element are dropped at the top of a page.

export type LineKind = ElementType | 'more';

export interface Line {
  text: string;
  /** Left edge of the text in inches from the paper's left edge. */
  left: number;
  kind: LineKind;
  para: number;
  /** Character offset in the paragraph's text where this line starts; -1 for added text. */
  offset: number;
  synthetic?: boolean;
}

export interface Page {
  /** null is a blank line. */
  lines: (Line | null)[];
}

export interface PageBreak {
  /** 1-based number of the page that starts here. */
  page: number;
  para: number;
  offset: number;
}

export interface Layout {
  pages: Page[];
  breaks: PageBreak[];
}

export const MORE = '(MORE)';
export const CONTD = " (CONT'D)";

interface Wrapped {
  text: string;
  offset: number;
}

export function wrap(text: string, width: number, base = 0): Wrapped[] {
  const out: Wrapped[] = [];
  let segStart = 0;
  for (const seg of text.split('\n')) {
    if (seg.trim().length === 0) {
      out.push({ text: '', offset: base + segStart });
    } else {
      let i = 0;
      while (i < seg.length) {
        while (i > 0 && seg[i] === ' ') i++;
        if (i >= seg.length) break;
        if (seg.length - i <= width) {
          out.push({ text: seg.slice(i).trimEnd(), offset: base + segStart + i });
          break;
        }
        const space = seg.lastIndexOf(' ', i + width);
        const cut = space > i ? space : i + width;
        out.push({ text: seg.slice(i, cut).trimEnd(), offset: base + segStart + i });
        i = space > i ? cut + 1 : cut;
      }
    }
    segStart += seg.length + 1;
  }
  return out.length ? out : [{ text: '', offset: base }];
}

/** Abbreviations that end with a period but do not end a sentence (lowercase, dots removed). */
const ABBREVIATIONS = new Set([
  'dr', 'mr', 'mrs', 'ms', 'st', 'jr', 'sr', 'prof', 'pak', 'bu', 'bpk', 'bp', 'tn', 'ny', 'nn', 'sdr', 'sdri',
  'kol', 'jend', 'ir', 'hj', 'no', 'hal', 'dll', 'dsb', 'dst', 'vs', 'etc', 'eg', 'ie',
  'jl', 'jln', 'gg', 'kab', 'kec', 'kel', 'rt', 'rw', 'tel', 'telp',
]);

/**
 * Offsets where a new sentence starts (after . ! ? … and closing quotes/brackets). Not a sentence
 * start: text continuing in lowercase ("Tunggu... aku"), a single period after a known
 * abbreviation ("Dr. Budi") or after an initial ("A. Rahman").
 */
export function sentenceStarts(text: string): number[] {
  const out: number[] = [];
  const re = /([.!?…]+)["'”’)\]]*\s+/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const at = m.index + m[0].length;
    if (at >= text.length) continue;
    if (/\p{Ll}/u.test(text[at])) continue;
    if (m[1] === '.') {
      const word = /[\p{L}.]+$/u.exec(text.slice(0, m.index))?.[0] ?? '';
      const key = word.replace(/\./g, '').toLowerCase();
      if (ABBREVIATIONS.has(key) || /^\p{L}$/u.test(key)) continue;
    }
    out.push(at);
  }
  return out;
}

interface Piece {
  para: number;
  type: ElementType;
  text: string;
}

function displayText(p: Paragraph): string {
  const t = paragraphText(p);
  return ELEMENTS[p.type].uppercase && !p.rawType ? t.toUpperCase() : t;
}

function toLines(piece: Piece, text = piece.text, base = 0): Line[] {
  const spec = ELEMENTS[piece.type];
  return wrap(text, charsPerLine(piece.type), base).map((w) => ({
    text: w.text,
    left: spec.align === 'right' ? spec.right - w.text.length / 10 : spec.left,
    kind: piece.type,
    para: piece.para,
    offset: w.offset,
  }));
}

/** The two halves of a paragraph split at a sentence start. */
function splitAt(piece: Piece, at: number): [Line[], Line[]] {
  return [toLines(piece, piece.text.slice(0, at).trimEnd()), toLines(piece, piece.text.slice(at), at)];
}

type Unit =
  | { kind: 'heading'; piece: Piece }
  | { kind: 'speech'; character: Piece; parts: Piece[] }
  | { kind: 'other'; piece: Piece };

function buildUnits(paragraphs: Paragraph[]): Unit[] {
  const pieces: Piece[] = paragraphs.map((p, i) => ({ para: i, type: p.type, text: displayText(p) }));
  const units: Unit[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    if (piece.type === 'character') {
      const parts: Piece[] = [];
      while (i + 1 < pieces.length && (pieces[i + 1].type === 'dialogue' || pieces[i + 1].type === 'parenthetical')) {
        parts.push(pieces[++i]);
      }
      units.push({ kind: 'speech', character: piece, parts });
    } else if (piece.type === 'scene' || piece.type === 'shot') {
      units.push({ kind: 'heading', piece });
    } else {
      units.push({ kind: 'other', piece });
    }
  }
  return units;
}

function firstType(u: Unit): ElementType {
  return u.kind === 'speech' ? 'character' : u.piece.type;
}

/** Fewest lines of a unit that must follow a scene heading on the same page. */
function minLines(u: Unit): number {
  if (u.kind === 'heading') return toLines(u.piece).length;
  if (u.kind === 'other') return Math.min(2, toLines(u.piece).length);
  let n = toLines(u.character).length;
  for (const part of u.parts) {
    const len = toLines(part).length;
    if (part.type === 'parenthetical') n += len;
    else return n + Math.min(2, len);
  }
  return n;
}

class Pager {
  pages: Page[] = [{ lines: [] }];

  get cur(): Page {
    return this.pages[this.pages.length - 1];
  }
  get remaining(): number {
    return LINES_PER_PAGE - this.cur.lines.length;
  }
  get empty(): boolean {
    return this.cur.lines.length === 0;
  }
  spaceBefore(type: ElementType): number {
    return this.empty ? 0 : ELEMENTS[type].spaceBefore;
  }
  newPage(): void {
    if (!this.empty) this.pages.push({ lines: [] });
  }
  blank(n: number): void {
    for (let i = 0; i < n && !this.empty && this.remaining > 0; i++) this.cur.lines.push(null);
  }
  push(lines: Line[]): void {
    for (const l of lines) {
      if (this.remaining <= 0) this.pages.push({ lines: [] });
      this.cur.lines.push(l);
    }
  }
}

function placeHeading(pager: Pager, piece: Piece, next: Unit | undefined): void {
  const lines = toLines(piece);
  const s = pager.spaceBefore(piece.type);
  const after = next ? ELEMENTS[firstType(next)].spaceBefore + minLines(next) : 0;
  if (!pager.empty && s + lines.length + after > pager.remaining) pager.newPage();
  pager.blank(pager.spaceBefore(piece.type));
  pager.push(lines);
}

function placeOther(pager: Pager, piece: Piece): void {
  const lines = toLines(piece);
  const s = pager.spaceBefore(piece.type);
  if (s + lines.length <= pager.remaining) {
    pager.blank(s);
    pager.push(lines);
    return;
  }
  if (!pager.empty && (piece.type === 'action' || piece.type === 'general')) {
    const avail = pager.remaining - s;
    let best: [Line[], Line[]] | undefined;
    for (const at of sentenceStarts(piece.text)) {
      const [top, bottom] = splitAt(piece, at);
      if (top.length >= 2 && bottom.length >= 2 && top.length <= avail && (!best || top.length > best[0].length)) {
        best = [top, bottom];
      }
    }
    if (best) {
      pager.blank(s);
      pager.push(best[0]);
      pager.newPage();
      pager.push(best[1]);
      return;
    }
  }
  pager.newPage();
  pager.push(lines);
}

function contdLines(character: Piece): Line[] {
  const already = /\(CONT['’]?D\)/i.test(character.text);
  return toLines(character, already ? character.text : character.text + CONTD).map((l) => ({ ...l, synthetic: true }));
}

function placeSpeech(pager: Pager, character: Piece, parts: Piece[]): void {
  const charLines = toLines(character);
  const partLines = parts.map((p) => toLines(p));
  const s = pager.spaceBefore('character');
  const total = s + charLines.length + partLines.reduce((n, l) => n + l.length, 0);

  if (total <= pager.remaining) {
    pager.blank(s);
    pager.push(charLines);
    partLines.forEach((l) => pager.push(l));
    return;
  }

  if (!pager.empty) {
    // Room for the top half: cue + parts + the (MORE) line.
    const avail = pager.remaining - s - 1;
    let best: { top: Line[]; bottom: Line[] } | undefined;
    let acc = 0;
    let dialogueAbove = false;
    for (let k = 0; k < parts.length; k++) {
      const above = partLines.slice(0, k).flat();
      // Break between parts, never right after a parenthetical.
      if (k > 0 && dialogueAbove && parts[k - 1].type === 'dialogue' && charLines.length + acc <= avail) {
        const cand = { top: above, bottom: partLines.slice(k).flat() };
        if (!best || cand.top.length > best.top.length) best = cand;
      }
      // Break inside a dialogue paragraph at a sentence start.
      if (parts[k].type === 'dialogue') {
        for (const at of sentenceStarts(parts[k].text)) {
          const [pre, post] = splitAt(parts[k], at);
          if (charLines.length + acc + pre.length <= avail) {
            const cand = { top: [...above, ...pre], bottom: [...post, ...partLines.slice(k + 1).flat()] };
            if (!best || cand.top.length > best.top.length) best = cand;
          }
        }
        dialogueAbove = true;
      }
      acc += partLines[k].length;
    }
    if (best && best.bottom.length > 0) {
      const more: Line = { text: MORE, left: ELEMENTS.character.left, kind: 'more', para: character.para, offset: -1, synthetic: true };
      pager.blank(s);
      pager.push(charLines);
      pager.push(best.top);
      pager.push([more]);
      pager.newPage();
      pager.push(contdLines(character));
      pager.push(best.bottom);
      return;
    }
  }

  pager.newPage();
  pager.push(charLines);
  partLines.forEach((l) => pager.push(l));
}

export function paginate(paragraphs: Paragraph[]): Layout {
  const units = buildUnits(paragraphs);
  const pager = new Pager();
  units.forEach((u, k) => {
    if (u.kind === 'heading') placeHeading(pager, u.piece, units[k + 1]);
    else if (u.kind === 'speech') placeSpeech(pager, u.character, u.parts);
    else placeOther(pager, u.piece);
  });

  const breaks: PageBreak[] = [];
  pager.pages.forEach((page, i) => {
    if (i === 0) return;
    const first = page.lines.find((l): l is Line => l !== null && !l.synthetic);
    if (first) breaks.push({ page: i + 1, para: first.para, offset: first.offset });
  });
  return { pages: pager.pages, breaks };
}
