import type { ElementType, FormatId, Paragraph, PrintSettings, Script } from './types';

/**
 * How one element is laid out on a US Letter page. Positions are inches from the paper's left edge,
 * spaceBefore is in blank lines, spacing is the line spacing (2 = double-spaced).
 *
 * Film values match the ElementSettings that Final Draft-compatible files carry (seen in an .fdx the
 * owner exported). Other formats follow common conventions, which vary between productions: they
 * are UNVERIFIED defaults, and an imported .fdx always overrides them with its own settings.
 */
export interface ElementSpec {
  fdxType: string;
  label: string;
  left: number;
  right: number;
  /** Extra indent of the first line (negative = hanging, e.g. the "(" of a parenthetical). */
  firstIndent: number;
  spaceBefore: number;
  spacing: number;
  uppercase: boolean;
  underline: boolean;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'right' | 'center';
  startsNewPage: boolean;
  /** Element created by Enter at the end of this element. */
  next: ElementType;
  /** Element this one becomes with Tab. */
  tab: ElementType;
}

export type Specs = Record<ElementType, ElementSpec>;

function spec(o: Partial<ElementSpec> & Pick<ElementSpec, 'fdxType' | 'label' | 'next' | 'tab'>): ElementSpec {
  return {
    left: 1.5,
    right: 7.5,
    firstIndent: 0,
    spaceBefore: 1,
    spacing: 1,
    uppercase: false,
    underline: false,
    bold: false,
    italic: false,
    align: 'left',
    startsNewPage: false,
    ...o,
  };
}

/** Feature-film screenplay: the base every format starts from. */
export const BASE: Specs = {
  scene: spec({ fdxType: 'Scene Heading', label: 'Scene', spaceBefore: 2, uppercase: true, next: 'action', tab: 'action' }),
  action: spec({ fdxType: 'Action', label: 'Action', next: 'action', tab: 'character' }),
  character: spec({ fdxType: 'Character', label: 'Character', left: 3.5, right: 7.25, uppercase: true, next: 'dialogue', tab: 'transition' }),
  parenthetical: spec({ fdxType: 'Parenthetical', label: 'Parenthetical', left: 3.0, right: 5.5, firstIndent: -0.1, spaceBefore: 0, next: 'dialogue', tab: 'dialogue' }),
  dialogue: spec({ fdxType: 'Dialogue', label: 'Dialogue', left: 2.5, right: 5.94, spaceBefore: 0, next: 'action', tab: 'parenthetical' }),
  transition: spec({ fdxType: 'Transition', label: 'Transition', right: 7.0, align: 'right', uppercase: true, next: 'scene', tab: 'scene' }),
  shot: spec({ fdxType: 'Shot', label: 'Shot', spaceBefore: 2, uppercase: true, next: 'action', tab: 'action' }),
  general: spec({ fdxType: 'General', label: 'General', spaceBefore: 0, next: 'general', tab: 'action' }),
  act: spec({ fdxType: 'New Act', label: 'New Act', left: 1.0, right: 7.57, align: 'center', uppercase: true, underline: true, startsNewPage: true, next: 'scene', tab: 'endact' }),
  endact: spec({ fdxType: 'End of Act', label: 'End Act', align: 'center', uppercase: true, underline: true, spaceBefore: 2, next: 'act', tab: 'act' }),
  lyrics: spec({ fdxType: 'Lyrics', label: 'Lyrics', left: 2.5, right: 5.94, spaceBefore: 0, italic: true, next: 'lyrics', tab: 'dialogue' }),
  // UNVERIFIED: Final Draft has no standard type name for these; written as custom types.
  sfx: spec({ fdxType: 'SFX', label: 'SFX', uppercase: true, underline: true, next: 'action', tab: 'music' }),
  music: spec({ fdxType: 'Music', label: 'Music', uppercase: true, underline: true, next: 'action', tab: 'sfx' }),
  cast: spec({ fdxType: 'Cast List', label: 'Cast List', uppercase: true, spaceBefore: 0, next: 'action', tab: 'action' }),
  // Two columns (commercials, corporate video): what is seen beside what is heard. UNVERIFIED type names in .fdx.
  video: spec({ fdxType: 'Video', label: 'Video', left: 1.0, right: 4.1, next: 'audio', tab: 'audio' }),
  audio: spec({ fdxType: 'Audio', label: 'Audio', left: 4.4, right: 7.5, next: 'video', tab: 'video' }),
};

export interface FormatProfile {
  id: FormatId;
  label: string;
  description: string;
  overrides: Partial<Record<ElementType, Partial<ElementSpec>>>;
  toolbar: ElementType[];
  /** "INT. " / "EXT. " turns a line into a scene heading. Off for stage plays. */
  sceneAutoDetect: boolean;
}

const FILM_TOOLBAR: ElementType[] = ['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'general', 'lyrics'];

export const PROFILES: Record<FormatId, FormatProfile> = {
  film: {
    id: 'film',
    label: 'Film',
    description: 'Skenario film panjang atau pendek (format standar Final Draft).',
    overrides: {},
    toolbar: FILM_TOOLBAR,
    sceneAutoDetect: true,
  },
  series: {
    id: 'series',
    label: 'Series / TV',
    description: 'Seperti film, ditambah babak (cold open, act) dan akhir babak.',
    overrides: {},
    toolbar: [...FILM_TOOLBAR.slice(0, 7), 'act', 'endact', 'general', 'lyrics'],
    sceneAutoDetect: true,
  },
  sitkom: {
    id: 'sitkom',
    label: 'Sitkom multi-kamera',
    description: 'Dialog spasi ganda, aksi huruf kapital, judul adegan bergaris bawah dan mulai di halaman baru.',
    overrides: {
      scene: { underline: true, startsNewPage: true, spaceBefore: 0 },
      action: { uppercase: true },
      dialogue: { right: 6.0, spacing: 2 },
      shot: { underline: true },
    },
    toolbar: ['act', 'scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'endact', 'cast'],
    sceneAutoDetect: true,
  },
  teater: {
    id: 'teater',
    label: 'Teater / panggung',
    description: 'Babak dan adegan, nama tokoh di tengah, dialog selebar halaman, petunjuk laku menjorok.',
    overrides: {
      scene: { align: 'center', underline: true, next: 'action' },
      character: { left: 1.5, right: 7.5, align: 'center', next: 'dialogue' },
      dialogue: { left: 1.5, right: 7.5, next: 'character' },
      parenthetical: { left: 2.5, right: 6.5 },
      action: { label: 'Stage Direction', left: 3.25, right: 7.5, italic: true, tab: 'character' },
    },
    toolbar: ['act', 'scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition'],
    sceneAutoDetect: false,
  },
  radio: {
    id: 'radio',
    label: 'Radio / podcast',
    description: 'Naskah audio: isyarat SFX dan musik, tokoh dan dialog seperti skenario.',
    overrides: {
      action: { label: 'Description' },
    },
    toolbar: ['scene', 'action', 'sfx', 'music', 'character', 'parenthetical', 'dialogue', 'transition'],
    sceneAutoDetect: true,
  },
  av: {
    id: 'av',
    label: 'Iklan / video dua kolom',
    description: 'Kolom kiri yang terlihat, kolom kanan yang terdengar. Untuk iklan, video perusahaan, dan konten pendek.',
    overrides: { scene: { next: 'video', tab: 'video' }, general: { next: 'video', tab: 'video' } },
    toolbar: ['video', 'audio', 'scene', 'general'],
    sceneAutoDetect: false,
  },
};

export const FORMAT_ORDER: FormatId[] = ['film', 'series', 'sitkom', 'teater', 'radio', 'av'];

export function profileOf(script: Pick<Script, 'format'>): FormatProfile {
  return PROFILES[script.format ?? 'film'] ?? PROFILES.film;
}

/** Specs of a script: base, then its format profile, then the settings its .fdx carried. */
export function specsFor(script: Pick<Script, 'format' | 'elementOverrides'>): Specs {
  const profile = profileOf(script);
  const out = {} as Specs;
  for (const type of Object.keys(BASE) as ElementType[]) {
    out[type] = { ...BASE[type], ...profile.overrides[type], ...script.elementOverrides?.[type] };
  }
  return out;
}

/** The spec of one paragraph: its element, adjusted by layout attributes it carries in the .fdx. */
export function paragraphSpec(specs: Specs, p: Paragraph): ElementSpec {
  const base = specs[p.type] ?? specs.general;
  const a = p.extraAttrs;
  if (!a) return base;
  const out = { ...base };
  const num = (k: string) => (a[k] !== undefined && a[k] !== '' && !Number.isNaN(Number(a[k])) ? Number(a[k]) : undefined);
  const align = a.Alignment?.toLowerCase();
  if (align === 'left' || align === 'right' || align === 'center') out.align = align;
  out.left = num('LeftIndent') ?? out.left;
  out.right = num('RightIndent') ?? out.right;
  out.firstIndent = num('FirstIndent') ?? out.firstIndent;
  const sb = num('SpaceBefore');
  if (sb !== undefined) out.spaceBefore = Math.round(sb / 12);
  if (a.StartsNewPage) out.startsNewPage = a.StartsNewPage.toLowerCase() === 'yes';
  return out;
}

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
  sceneNumberLeftIn: 0.75,
  sceneNumberRightIn: 7.38,
};

export const LINES_PER_PAGE = Math.round((PAGE.heightIn - PAGE.topIn - PAGE.bottomIn) * PAGE.linesPerInch);

export interface PaperSize {
  widthIn: number;
  heightIn: number;
  lines: number;
}

/**
 * Paper geometry. A4 keeps the same margins and indents as Letter (UNVERIFIED how Final Draft
 * fits A4): 11.69in tall gives 58 lines.
 */
export function paperOf(print?: Pick<PrintSettings, 'pageSize'>): PaperSize {
  if (print?.pageSize === 'a4') {
    const heightIn = 11.69;
    return { widthIn: 8.27, heightIn, lines: Math.floor((heightIn - PAGE.topIn - PAGE.bottomIn) * PAGE.linesPerInch + 1e-6) };
  }
  return { widthIn: PAGE.widthIn, heightIn: PAGE.heightIn, lines: LINES_PER_PAGE };
}

/** Characters that fit between two positions on the 10-per-inch grid. */
export function charsBetween(left: number, right: number): number {
  return Math.max(1, Math.floor((right - left) * PAGE.charsPerInch + 1e-6));
}

export function charsPerLine(type: ElementType, specs: Specs = BASE): number {
  return charsBetween(specs[type].left, specs[type].right);
}

const BY_FDX = new Map(Object.entries(BASE).map(([k, v]) => [v.fdxType.toLowerCase(), k as ElementType]));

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

/** Lines that close a script, in capitals like a cue but never a character. */
const CLOSING_LINE = /^(THE END|TAMAT|SELESAI|BERSAMBUNG|TO BE CONTINUED|END OF (SHOW|EPISODE|PILOT))$/;

/**
 * True for an all-caps line that is probably a character cue ("BUDI", "SARI (V.O.)").
 * Used only when the writer presses Enter at the end of an action line.
 */
export function looksLikeCharacterCue(text: string): boolean {
  const t = text.trim();
  if (t.length === 0 || t.length > 38) return false;
  if (!/[A-Z]/.test(t) || t !== t.toUpperCase()) return false;
  if (/[.!?:]$/.test(t)) return false;
  if (looksLikeSceneHeading(t) || CLOSING_LINE.test(t)) return false;
  return true;
}

/** "SARI (V.O.)" → "SARI": the character's name without extensions. */
export function characterName(cue: string): string {
  return cue.replace(/\(.*?\)/g, '').replace(/\^$/, '').trim().toUpperCase();
}

// Kept for older call sites: the film specs.
export const ELEMENTS = BASE;
export const TOOLBAR_ORDER = FILM_TOOLBAR;

/**
 * The number shown for the n-th scene (1-based) everywhere: pages, PDF, Scenes panel, Cards, reports. With scene
 * numbers on: the scene's own number (locked, from the file) or counted from "Mulai dari"; off: plain 1, 2, 3.
 */
export function sceneLabel(p: Pick<Paragraph, 'extraAttrs'>, n: number, print: Pick<PrintSettings, 'sceneNumbers' | 'sceneNumberStart'> = {}): string {
  return print.sceneNumbers ? p.extraAttrs?.Number || String(n - 1 + (print.sceneNumberStart ?? 1)) : String(n);
}
