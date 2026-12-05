// Semantic model of a script. The app owns this model; .fdx is an import/export contract.

export type ElementType =
  | 'scene'
  | 'action'
  | 'character'
  | 'parenthetical'
  | 'dialogue'
  | 'transition'
  | 'shot'
  | 'general';

/** A run of text with uniform styling. */
export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /**
   * Attributes of the FDX <Text> element we do not interpret (Font, Size, Color, unknown Style
   * tokens...). Kept so a file round-trips through Kinotura without losing them.
   */
  extra?: Record<string, string>;
}

export interface Paragraph {
  /** Stable id, never derived from text or position. */
  id: string;
  type: ElementType;
  runs: Run[];
  /** Original FDX Type when it is not one we know (e.g. "Lyrics"); shown as `general`. */
  rawType?: string;
  /** Paragraph attributes other than Type, kept verbatim for round-trip. */
  extraAttrs?: Record<string, string>;
  /** Child elements other than <Text> (SceneProperties, ...), kept as raw XML. */
  extraXml?: string[];
  /** Paragraphs sharing a dualGroup were inside one FDX <DualDialogue>. */
  dualGroup?: number;
}

export interface Script {
  title: string;
  paragraphs: Paragraph[];
  /**
   * The imported FDX document with an empty <Content>. Everything outside Content (title page,
   * element settings, header/footer...) is kept from here when saving back.
   */
  fdxShell?: string;
}

export function paragraphText(p: Paragraph): string {
  return p.runs.map((r) => r.text).join('');
}

export function newId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeParagraph(type: ElementType, text = ''): Paragraph {
  return { id: newId(), type, runs: text ? [{ text }] : [] };
}
