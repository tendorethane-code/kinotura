import type { ElementType } from './types';

/**
 * Layout of each element on a US Letter page, in inches from the left edge of the paper.
 * Values follow the common screenplay convention. They are NOT yet verified against Final Draft's
 * own output: calibrate them with reference PDFs exported by Final Draft (see docs/KEPUTUSAN.md).
 */
export interface ElementSpec {
  fdxType: string;
  label: string;
  left: number;
  right: number;
  /** Blank lines before the element (dropped at the top of a page). */
  spaceBefore: number;
  uppercase: boolean;
  align: 'left' | 'right';
  /** Element created by Enter at the end of this element. */
  next: ElementType;
  /** Element this one becomes with Tab when the paragraph is empty. */
  tab: ElementType;
}

export const ELEMENTS: Record<ElementType, ElementSpec> = {
  scene: { fdxType: 'Scene Heading', label: 'Adegan', left: 1.5, right: 7.5, spaceBefore: 1, uppercase: true, align: 'left', next: 'action', tab: 'action' },
  action: { fdxType: 'Action', label: 'Aksi', left: 1.5, right: 7.5, spaceBefore: 1, uppercase: false, align: 'left', next: 'action', tab: 'character' },
  character: { fdxType: 'Character', label: 'Tokoh', left: 3.5, right: 7.25, spaceBefore: 1, uppercase: true, align: 'left', next: 'dialogue', tab: 'transition' },
  parenthetical: { fdxType: 'Parenthetical', label: 'Kurung', left: 3.0, right: 5.5, spaceBefore: 0, uppercase: false, align: 'left', next: 'dialogue', tab: 'dialogue' },
  dialogue: { fdxType: 'Dialogue', label: 'Dialog', left: 2.5, right: 6.0, spaceBefore: 0, uppercase: false, align: 'left', next: 'action', tab: 'parenthetical' },
  transition: { fdxType: 'Transition', label: 'Transisi', left: 5.5, right: 7.5, spaceBefore: 1, uppercase: true, align: 'right', next: 'scene', tab: 'scene' },
  shot: { fdxType: 'Shot', label: 'Shot', left: 1.5, right: 7.5, spaceBefore: 1, uppercase: true, align: 'left', next: 'action', tab: 'action' },
  general: { fdxType: 'General', label: 'Umum', left: 1.5, right: 7.5, spaceBefore: 0, uppercase: false, align: 'left', next: 'general', tab: 'action' },
};

export const TOOLBAR_ORDER: ElementType[] = ['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition'];

export const PAGE = {
  widthIn: 8.5,
  heightIn: 11,
  topIn: 1,
  bottomIn: 1,
  charsPerInch: 10,
  linesPerInch: 6,
  /** Page number sits at the top right, 0.5in from the top edge. */
  numberTopIn: 0.5,
  numberRightIn: 7.5,
};

export const LINES_PER_PAGE = Math.round((PAGE.heightIn - PAGE.topIn - PAGE.bottomIn) * PAGE.linesPerInch);

export function charsPerLine(type: ElementType): number {
  const s = ELEMENTS[type];
  return Math.round((s.right - s.left) * PAGE.charsPerInch);
}

const BY_FDX = new Map(Object.entries(ELEMENTS).map(([k, v]) => [v.fdxType.toLowerCase(), k as ElementType]));

export function elementFromFdx(fdxType: string | null): ElementType | undefined {
  if (!fdxType) return undefined;
  return BY_FDX.get(fdxType.trim().toLowerCase());
}

const SCENE_START = /^(INT|EXT|EKST|EST|INT\.?\s?\/\s?EXT|INT\.?\s?\/\s?EKST|EXT\.?\s?\/\s?INT|I\/E)[.\s]/i;

/** True when the text looks like the start of a scene heading ("INT. ", "EXT. ", "EKST. "...). */
export function looksLikeSceneHeading(text: string): boolean {
  return SCENE_START.test(text);
}

/** True for a transition typed as action, e.g. "CUT TO:" or "POTONG KE:". */
export function looksLikeTransition(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t === t.toUpperCase() && /[A-Z]/.test(t) && /(TO|KE):$/.test(t);
}

/**
 * True for an all-caps line that is probably a character cue ("BUDI", "SARI (V.O.)").
 * Used only when the writer presses Enter at the end of an action line.
 */
export function looksLikeCharacterCue(text: string): boolean {
  const t = text.trim();
  if (t.length === 0 || t.length > 38) return false;
  if (!/[A-Z]/.test(t) || t !== t.toUpperCase()) return false;
  if (/[.!?:]$/.test(t)) return false;
  if (looksLikeSceneHeading(t)) return false;
  return true;
}
