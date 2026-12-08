import { BASE, characterName, charsBetween, paperOf, paragraphSpec, type ElementSpec, type Specs } from '../model/elements';
import type { ElementType, Paragraph, PrintSettings } from '../model/types';

// Pagination on an integer character grid: a line holds the characters that fit between an
// element's margins at 10 per inch, a page holds LINES_PER_PAGE lines (6 per inch). It never
// measures rendered text, so every device computes the same page breaks.
//
// Rules (from Final Draft's public docs and the owner's reference PDFs; exact tie-breaking is
// UNVERIFIED against Final Draft itself):
// - a scene heading is never left alone at the bottom of a page;
// - dialogue splits only at a sentence end, with (MORE) at the bottom and the cue repeated with
//   (CONT'D) on the next page (both texts come from the file's settings, either can be off);
//   a parenthetical stays with the dialogue that follows it;
// - action splits at a sentence end only if at least 2 lines stay on each page, else it moves whole;
// - blank lines before an element are dropped at the top of a page;
// - an element (or paragraph) marked "starts new page" begins a new page.

export type LineKind = ElementType | 'more';

export interface Span {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

export interface Line {
  text: string;
  /** Left edge of the text in inches from the paper's left edge. */
  left: number;
  kind: LineKind;
  para: number;
  /** Character offset in the paragraph's text where this line starts; -1 for added text. */
  offset: number;
  synthetic?: boolean;
  /** The text split by style, for the PDF. */
  spans?: Span[];
  /** Scene number printed in the margins of a scene heading's first line. */
  sceneNumber?: string;
  /** Revision set of the paragraph (printed as * in the right margin). */
  revision?: number;
  /** Dual dialogue: the right column's line printed on the same row. */
  right?: Line;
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

export interface LayoutOptions {
  specs?: Specs;
  print?: PrintSettings;
  /**
   * Extra characters allowed per line. 0 = strict 10 characters per inch (standard Courier 12pt).
   * WriterDuet's PDFs fit one more (its glyphs print ~3% narrower); used to calibrate against them.
   */
  charSlack?: number;
}

let slack = 0;
/** Final Draft "Break Dialogue and Action at Sentences" (default on); off = any line may end a page. */
let atSentences = true;

export const MORE = '(MORE)';
export const CONTD = " (CONT'D)";

interface Wrapped {
  text: string;
  offset: number;
}

// Characters vs cells: one grid cell is one user-perceived character (grapheme), so an emoji,
// a letter with a combining accent or a ZWJ sequence is never cut in half. Offsets stay in UTF-16
// units, which is what the editor uses for positions.
// Fast path only where it is provably safe: below U+0300 there are no combining marks, surrogates
// or joiners, so each UTF-16 unit is one grapheme. Anything else goes through Intl.Segmenter
// (Chrome 87+, Safari 14.1+, Firefox 125+: every browser Kinotura targets).
const SIMPLE = /^[\u0000-\u02FF]*$/;
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : undefined;
// Fallback approximation without Intl.Segmenter: a code point plus any combining marks, variation
// selectors, emoji modifiers and ZWJ-joined code points that follow it.
const EXTEND = /^(\p{M}|[\uFE00-\uFE0F]|\p{Emoji_Modifier})$/u;

/** Cell starts without Intl.Segmenter (approximation, see EXTEND). Exported for tests. */
export function fallbackCellStarts(s: string): number[] {
  const out: number[] = [];
  const cps = [...s];
  let i = 0;
  for (let k = 0; k < cps.length; k++) {
    const joined = k > 0 && (EXTEND.test(cps[k]) || cps[k] === '\u200D' || cps[k - 1] === '\u200D');
    if (!joined) out.push(i);
    i += cps[k].length;
  }
  out.push(s.length);
  return out;
}

/** UTF-16 index where each cell starts, plus the string length at the end; undefined = 1 unit per cell. */
function cellStarts(s: string): number[] | undefined {
  if (SIMPLE.test(s)) return undefined;
  if (!segmenter) return fallbackCellStarts(s);
  const out: number[] = [];
  for (const g of segmenter.segment(s)) out.push(g.index);
  out.push(s.length);
  return out;
}

/** Number of grid cells a text occupies. */
export function cellCount(s: string): number {
  const c = cellStarts(s);
  return c ? c.length - 1 : s.length;
}

/** Uppercase without changing length ("ß" stays "ß"), so offsets into the original text hold. */
export function upperKeepLength(s: string): string {
  const u = s.toUpperCase();
  if (u.length === s.length) return u;
  let out = '';
  for (const ch of s) {
    const c = ch.toUpperCase();
    out += c.length === ch.length ? c : ch;
  }
  return out;
}

/** Word-wrap on the grid. The first line may have its own width (hanging or first-line indent). */
export function wrap(text: string, width: number, base = 0, firstWidth = width): Wrapped[] {
  const out: Wrapped[] = [];
  let segStart = 0;
  for (const seg of text.split('\n')) {
    if (seg.trim().length === 0) {
      out.push({ text: '', offset: base + segStart });
      segStart += seg.length + 1;
      continue;
    }
    const starts = cellStarts(seg);
    const n = starts ? starts.length - 1 : seg.length;
    const at = starts ? (k: number) => starts[k] : (k: number) => k;
    const cell = (k: number) => seg.slice(at(k), at(k + 1));
    const push = (from: number, to: number, trim: boolean) => {
      const t = seg.slice(at(from), at(to));
      out.push({ text: trim ? t.trimEnd() : t, offset: base + segStart + at(from) });
    };
    let k = 0;
    while (k < n) {
      while (k > 0 && k < n && cell(k) === ' ') k++;
      if (k >= n) break;
      const w = out.length === 0 ? firstWidth : width;
      if (n - k <= w) {
        push(k, n, true);
        break;
      }
      // Break at the last space that fits, or right after a hyphen between letters
      // ("sela-|sela"), whichever is later; a word longer than the line is cut.
      let space = -1;
      for (let c = k + w; c > k; c--) if (cell(c) === ' ') { space = c; break; }
      let hyphen = -1;
      for (let c = k + w - 1; c > k; c--) {
        if (cell(c) === '-' && /\p{L}/u.test(cell(c - 1)) && /\p{L}/u.test(cell(c + 1))) { hyphen = c; break; }
      }
      if (hyphen >= 0 && hyphen + 1 > space) {
        push(k, hyphen + 1, false);
        k = hyphen + 1;
      } else if (space > k) {
        push(k, space, true);
        k = space + 1;
      } else {
        push(k, k + w, false);
        k += w;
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
  'pt', 'cv', 'tbk', 'sh', 'se', 'mm', 'mt', 'drs', 'dra', 'h', 'us', 'uk', 'jkt',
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
      // Known abbreviation, a single initial ("A."), or a dotted initialism ("U.S.", "S.H.").
      if (ABBREVIATIONS.has(key) || /^\p{L}$/u.test(key) || /^(\p{L}\.)+\p{L}$/u.test(word)) continue;
    }
    out.push(at);
  }
  return out;
}

interface StyleRange {
  from: number;
  to: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

interface Piece {
  para: number;
  type: ElementType;
  spec: ElementSpec;
  /** Text as printed (uppercased where the element or run says so). */
  text: string;
  styles: StyleRange[];
  sceneNumber?: string;
  revision?: number;
}

function makePiece(p: Paragraph, para: number, specs: Specs): Piece {
  const spec = paragraphSpec(specs, p);
  let text = '';
  const styles: StyleRange[] = [];
  for (const r of p.runs) {
    const caps = spec.uppercase || /(^|\+)AllCaps(\+|$)/i.test(r.extra?.Style ?? '');
    const t = caps ? upperKeepLength(r.text) : r.text;
    styles.push({
      from: text.length,
      to: text.length + t.length,
      bold: !!(spec.bold || r.bold),
      italic: !!(spec.italic || r.italic),
      underline: !!(spec.underline || r.underline),
      strike: r.strike || undefined,
    });
    text += t;
  }
  return { para, type: p.type, spec, text, styles, revision: p.revision };
}

function spansFor(piece: Piece, offset: number, length: number): Span[] {
  const end = offset + length;
  const out: Span[] = [];
  for (const s of piece.styles) {
    const a = Math.max(s.from, offset);
    const b = Math.min(s.to, end);
    if (a < b) out.push({ text: piece.text.slice(a, b), bold: s.bold, italic: s.italic, underline: s.underline, strike: s.strike });
  }
  // Text beyond the runs (an appended "(CONT'D)") keeps the element's own style.
  const covered = out.reduce((n, s) => n + s.text.length, 0);
  if (covered < length) {
    out.push({ text: piece.text.slice(offset + covered, end), bold: piece.spec.bold, italic: piece.spec.italic, underline: piece.spec.underline });
  }
  return out;
}

function lineLeft(spec: ElementSpec, text: string, first: boolean): number {
  const left = first ? spec.left + spec.firstIndent : spec.left;
  const cells = cellCount(text);
  if (spec.align === 'right') return spec.right - cells / 10;
  if (spec.align === 'center') return (left + spec.right) / 2 - cells / 20;
  return left;
}

/** Lines of a piece (or of the part of its text starting at `base`). */
function toLines(piece: Piece, text = piece.text, base = 0): Line[] {
  const { spec } = piece;
  const isStart = base === 0;
  const width = charsBetween(spec.left, spec.right) + slack;
  const firstWidth = (isStart ? charsBetween(spec.left + spec.firstIndent, spec.right) : charsBetween(spec.left, spec.right)) + slack;
  const out: Line[] = [];
  wrap(text, width, base, firstWidth).forEach((w, i) => {
    if (i > 0 && spec.spacing >= 2) {
      out.push({ text: '', left: spec.left, kind: piece.type, para: piece.para, offset: w.offset, synthetic: true });
    }
    out.push({
      text: w.text,
      left: lineLeft(spec, w.text, isStart && i === 0),
      kind: piece.type,
      para: piece.para,
      offset: w.offset,
      spans: spansFor(piece, w.offset, w.text.length),
      sceneNumber: isStart && i === 0 ? piece.sceneNumber : undefined,
      revision: piece.revision,
    });
  });
  return out;
}

/** Where a paragraph may be split between pages: sentence starts, or every line start when the file
 * turns off "Break Dialogue and Action at Sentences". */
function breakStarts(piece: Piece): number[] {
  if (atSentences) return sentenceStarts(piece.text);
  return toLines(piece).slice(1).map((l) => l.offset).filter((o) => o > 0);
}

/** The two halves of a paragraph split at a sentence start. */
function splitAt(piece: Piece, at: number): [Line[], Line[]] {
  return [toLines(piece, piece.text.slice(0, at).trimEnd()), toLines(piece, piece.text.slice(at), at)];
}

type Unit =
  | { kind: 'heading'; piece: Piece }
  | { kind: 'speech'; character: Piece; parts: Piece[] }
  | {
      kind: 'dual';
      character: Piece;
      parts: Piece[];
      right: { character: Piece; parts: Piece[] };
      /** The two speeches as written, for when side by side cannot fit on one page. */
      stacked: [{ character: Piece; parts: Piece[] }, { character: Piece; parts: Piece[] }];
    }
  | { kind: 'other'; piece: Piece };

/**
 * Dual dialogue columns, in inches. Final Draft's guide does not give widths (UNVERIFIED): two
 * columns across the 6in text area with a 0.2in gutter; inside a column the cue, parenthetical and
 * dialogue keep their usual order of indents.
 */
export const DUAL_COLUMNS: [number, number][] = [
  [1.5, 4.4],
  [4.6, 7.5],
];
function dualSpec(piece: Piece, col: number): Piece {
  const [l, r] = DUAL_COLUMNS[col];
  const at = piece.type === 'character' ? [l + 0.8, r] : piece.type === 'parenthetical' ? [l + 0.4, r - 0.3] : [l, r];
  return { ...piece, spec: { ...piece.spec, left: at[0], right: at[1], firstIndent: piece.type === 'parenthetical' ? -0.1 : 0, align: 'left' } };
}

function buildUnits(paragraphs: Paragraph[], specs: Specs, print: PrintSettings): Unit[] {
  const pieces = paragraphs.map((p, i) => makePiece(p, i, specs));
  const units: Unit[] = [];
  let sceneCount = 0;
  let lastSpeaker = '';
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i];
    if (piece.type === 'scene') {
      sceneCount += 1;
      if (print.sceneNumbers) piece.sceneNumber = paragraphs[i].extraAttrs?.Number || String(sceneCount - 1 + (print.sceneNumberStart ?? 1));
    }
    if (piece.type === 'scene' || piece.type === 'act') lastSpeaker = '';

    if (piece.type === 'character') {
      const name = characterName(piece.text);
      if (print.autoContd !== false && name && name === lastSpeaker && !/\(CONT['’]?D\)/i.test(piece.text)) {
        piece.text += CONTD;
      }
      lastSpeaker = name;
      const parts: Piece[] = [];
      while (i + 1 < pieces.length && ['dialogue', 'parenthetical', 'lyrics'].includes(pieces[i + 1].type)) {
        parts.push(pieces[++i]);
      }
      // Dual dialogue: this speech and the next one share a group (FDX <DualDialogue>).
      const group = paragraphs[piece.para].dualGroup;
      const next = pieces[i + 1];
      if (group !== undefined && next?.type === 'character' && paragraphs[next.para].dualGroup === group) {
        i += 1;
        const name2 = characterName(next.text);
        if (print.autoContd !== false && name2 && name2 === lastSpeaker && !/\(CONT['’]?D\)/i.test(next.text)) next.text += CONTD;
        lastSpeaker = name2;
        const parts2: Piece[] = [];
        while (i + 1 < pieces.length && ['dialogue', 'parenthetical', 'lyrics'].includes(pieces[i + 1].type)) parts2.push(pieces[++i]);
        units.push({
          kind: 'dual',
          character: dualSpec(piece, 0),
          parts: parts.map((x) => dualSpec(x, 0)),
          right: { character: dualSpec(next, 1), parts: parts2.map((x) => dualSpec(x, 1)) },
          stacked: [
            { character: piece, parts },
            { character: next, parts: parts2 },
          ],
        });
        continue;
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

function firstPiece(u: Unit): Piece {
  return u.kind === 'speech' || u.kind === 'dual' ? u.character : u.piece;
}

/** Fewest lines of a unit that must follow a scene heading on the same page. */
function minLines(u: Unit): number {
  if (u.kind === 'heading') return toLines(u.piece).length;
  if (u.kind === 'other') return Math.min(2, toLines(u.piece).length);
  if (u.kind === 'dual') return dualRows(u).length;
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
  constructor(readonly lines: number) {}

  get cur(): Page {
    return this.pages[this.pages.length - 1];
  }
  get remaining(): number {
    return this.lines - this.cur.lines.length;
  }
  get empty(): boolean {
    return this.cur.lines.length === 0;
  }
  spaceBefore(spec: ElementSpec): number {
    return this.empty ? 0 : spec.spaceBefore;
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
      // A spacer line (double spacing) is never the first line of a page.
      if (this.empty && l.synthetic && !l.text) continue;
      this.cur.lines.push(l);
    }
  }
}

/** The rows of a dual dialogue: left column lines, each carrying the right column's line beside it. */
function dualRows(u: Extract<Unit, { kind: 'dual' }>): Line[] {
  const col = (c: Piece, parts: Piece[]) => [...toLines(c), ...parts.flatMap((x) => toLines(x))];
  const a = col(u.character, u.parts);
  const b = col(u.right.character, u.right.parts);
  const rows: Line[] = [];
  for (let r = 0; r < Math.max(a.length, b.length); r++) {
    const left: Line = a[r] ? { ...a[r] } : { text: '', left: DUAL_COLUMNS[0][0], kind: 'dialogue', para: u.character.para, offset: -1, synthetic: true };
    if (b[r]) left.right = b[r];
    rows.push(left);
  }
  return rows;
}

/**
 * Dual dialogue moves to the next page whole (as tall as its longer column). One taller than a whole
 * page cannot stay side by side without being cut: it is printed as two ordinary speeches instead
 * (with (MORE)/(CONT'D)), never split silently.
 */
function placeDual(pager: Pager, u: Extract<Unit, { kind: 'dual' }>, print: PrintSettings, r: SpeechRules): void {
  if (u.stacked.some((sp) => speechStartsNewPage(sp.character, sp.parts))) pager.newPage();
  const rows = dualRows(u);
  if (u.character.spec.spaceBefore + rows.length > pager.lines) {
    for (const sp of u.stacked) placeSpeech(pager, sp.character, sp.parts, print, r);
    return;
  }
  const s = pager.spaceBefore(u.character.spec);
  if (!pager.empty && s + rows.length > pager.remaining) pager.newPage();
  pager.blank(pager.spaceBefore(u.character.spec));
  pager.push(rows);
}

function placeHeading(pager: Pager, piece: Piece, next: Unit | undefined): void {
  if (piece.spec.startsNewPage) pager.newPage();
  const lines = toLines(piece);
  const s = pager.spaceBefore(piece.spec);
  const after = next ? firstPiece(next).spec.spaceBefore + minLines(next) : 0;
  if (!pager.empty && s + lines.length + after > pager.remaining) pager.newPage();
  pager.blank(pager.spaceBefore(piece.spec));
  pager.push(lines);
}

function placeOther(pager: Pager, piece: Piece, print: PrintSettings): void {
  if (piece.spec.startsNewPage) pager.newPage();
  const lines = toLines(piece);
  const s = pager.spaceBefore(piece.spec);
  if (s + lines.length <= pager.remaining) {
    pager.blank(s);
    pager.push(lines);
    return;
  }
  if (!pager.empty && print.splitAction !== false && (piece.type === 'action' || piece.type === 'general')) {
    const avail = pager.remaining - s;
    let best: [Line[], Line[]] | undefined;
    for (const at of breakStarts(piece)) {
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

function contdLines(character: Piece, contd: string): Line[] {
  const already = /\(CONT['’]?D\)/i.test(character.text);
  const text = already || !contd ? character.text : character.text + contd;
  return toLines({ ...character, text, sceneNumber: undefined }).map((l) => ({ ...l, synthetic: true }));
}

interface SpeechRules {
  more: string;
  contd: string;
  /** Repeat the character cue at the top of the next page. */
  repeatCue: boolean;
  /** WriterDuet-compatible breaking (see placeSpeech). */
  wd: boolean;
}

function moreLine(character: Piece, more: string): Line {
  const spec = { ...character.spec, firstIndent: 0 };
  return { text: more, left: lineLeft(spec, more, false), kind: 'more', para: character.para, offset: -1, synthetic: true };
}

/** Continue a speech on new pages: (MORE) at each bottom, the cue (CONT'D) at each top. */
function continueSpeech(pager: Pager, character: Piece, rest: Line[], r: SpeechRules): void {
  let i = 0;
  for (;;) {
    pager.newPage();
    if (r.repeatCue) pager.push(contdLines(character, r.contd));
    const left = rest.length - i;
    if (left <= pager.remaining) {
      pager.push(rest.slice(i));
      return;
    }
    // Longer than a page: cut after the last line that ends a sentence (never after a
    // parenthetical), else where the page is full.
    const room = Math.max(1, pager.remaining - (r.more ? 1 : 0));
    let cut = 0;
    for (let k = room; k >= 1; k--) {
      const l = rest[i + k - 1];
      if (l && l.kind !== 'parenthetical' && (!atSentences || /[.!?…]["'”’)\]]*$/.test(l.text))) {
        cut = k;
        break;
      }
    }
    if (cut === 0) cut = room;
    pager.push(rest.slice(i, i + cut));
    i += cut;
    if (r.more) pager.push([moreLine(character, r.more)]);
  }
}

/**
 * Place a character cue with its parentheticals and dialogue. When it does not fit, the speech is
 * split at the break that fills the page most:
 * - between paragraphs, or inside a dialogue paragraph at a sentence start;
 * - Final Draft convention (default): never right after a parenthetical, and a line is kept for
 *   (MORE) even when no (MORE) is printed;
 * - WriterDuet mode (fitted to the owner's two WriterDuet PDFs; the rules are inferred from three
 *   breaks, not documented by WriterDuet): a parenthetical may end the page, no line is kept for
 *   (MORE) when (MORE) is off, and the first dialogue paragraph after the cue is never split
 *   inside (the speech moves whole instead).
 */
/**
 * A forced page break anywhere in a speech (an imported StartsNewPage on its dialogue or parenthetical)
 * moves the whole speech, cue included: a page never starts between a cue and its lines.
 */
function speechStartsNewPage(character: Piece, parts: Piece[]): boolean {
  return character.spec.startsNewPage || parts.some((p) => p.spec.startsNewPage);
}

function placeSpeech(pager: Pager, character: Piece, parts: Piece[], print: PrintSettings, r: SpeechRules): void {
  if (speechStartsNewPage(character, parts)) pager.newPage();
  const charLines = toLines(character);
  const partLines = parts.map((p) => toLines(p));
  const s = pager.spaceBefore(character.spec);
  const body = partLines.reduce((n, l) => n + l.length, 0);
  const total = s + charLines.length + body;

  if (total <= pager.remaining) {
    pager.blank(s);
    pager.push(charLines);
    partLines.forEach((l) => pager.push(l));
    return;
  }

  // A speech taller than a whole page is split even when it starts on an empty page.
  const tooTall = charLines.length + body > pager.lines;
  if ((!pager.empty || tooTall) && print.splitDialogue !== false) {
    const reserve = r.wd && !r.more ? 0 : 1;
    const availInside = pager.remaining - s - reserve;
    const availBetween = pager.remaining - s - reserve;
    let best: { top: Line[]; bottom: Line[] } | undefined;
    let acc = 0;
    let dialogueAbove = false;
    for (let k = 0; k < parts.length; k++) {
      const above = partLines.slice(0, k).flat();
      if (k > 0 && dialogueAbove && (r.wd || parts[k - 1].type !== 'parenthetical') && charLines.length + acc <= availBetween) {
        const cand = { top: above, bottom: partLines.slice(k).flat() };
        if (!best || cand.top.length > best.top.length) best = cand;
      }
      if (parts[k].type === 'dialogue' && !(r.wd && !dialogueAbove)) {
        for (const at of breakStarts(parts[k])) {
          const [pre, post] = splitAt(parts[k], at);
          if (charLines.length + acc + pre.length <= availInside) {
            const cand = { top: [...above, ...pre], bottom: [...post, ...partLines.slice(k + 1).flat()] };
            if (!best || cand.top.length > best.top.length) best = cand;
          }
        }
      }
      if (parts[k].type === 'dialogue') dialogueAbove = true;
      acc += partLines[k].length;
    }
    if (best && best.bottom.length > 0) {
      pager.blank(s);
      pager.push(charLines);
      pager.push(best.top);
      if (r.more) pager.push([moreLine(character, r.more)]);
      continueSpeech(pager, character, best.bottom, r);
      return;
    }
  }

  pager.newPage();
  const all = partLines.flat();
  if (charLines.length + all.length <= pager.remaining) {
    pager.push(charLines);
    pager.push(all);
    return;
  }
  // No sentence break fits: fill the page line by line, then continue with (MORE)/(CONT'D).
  pager.push(charLines);
  const room = Math.max(1, pager.remaining - (r.more ? 1 : 0));
  pager.push(all.slice(0, room));
  if (r.more) pager.push([moreLine(character, r.more)]);
  continueSpeech(pager, character, all.slice(room), r);
}

export function paginate(paragraphs: Paragraph[], opts: LayoutOptions = {}): Layout {
  const specs = opts.specs ?? BASE;
  const print = opts.print ?? {};
  slack = opts.charSlack ?? (print.grid === 'writerduet' ? 1 : 0);
  atSentences = print.breakAtSentences !== false;
  const units = buildUnits(paragraphs, specs, print);
  const pager = new Pager(paperOf(print).lines);
  const rules: SpeechRules = {
    more: print.more ?? MORE,
    contd: print.contd ?? CONTD,
    repeatCue: print.repeatCue !== false,
    wd: print.grid === 'writerduet',
  };
  units.forEach((u, k) => {
    if (u.kind === 'heading') placeHeading(pager, u.piece, units[k + 1]);
    else if (u.kind === 'speech') placeSpeech(pager, u.character, u.parts, print, rules);
    else if (u.kind === 'dual') placeDual(pager, u, print, rules);
    else placeOther(pager, u.piece, print);
  });

  const breaks: PageBreak[] = [];
  pager.pages.forEach((page, i) => {
    if (i === 0) return;
    // A row whose left column is empty can still carry the right column's text (dual dialogue).
    const first = page.lines.find((l): l is Line => l !== null && (!l.synthetic || !!l.right?.text));
    if (first) breaks.push({ page: i + 1, para: first.para, offset: first.offset });
  });
  return { pages: pager.pages, breaks };
}
