// What goes into an exported PDF: the writer ticks title page, script and notes in the Export dialog.
// Kept free of the DOM so every combination can be tested.

import { paperOf } from '../model/elements';
import { hasTitlePage, titleLines } from '../model/titlepage';
import type { Script, TitleLine } from '../model/types';

export interface PdfContent {
  title: boolean;
  script: boolean;
  notes: boolean;
}

export interface PdfParts {
  script: boolean;
  titlePage?: TitleLine[];
  notes?: { title: string; text: string }[];
}

/**
 * The parts to print, or null when nothing would be printed (everything unticked, or only parts that
 * are empty: no title page filled in, no notes written). Empty notes are skipped.
 */
export function pdfParts(s: Script, o: PdfContent): PdfParts | null {
  const titlePage = o.title && hasTitlePage(s.titlePage) ? titleLines(s.titlePage, paperOf(s.print).lines) : undefined;
  const notes = o.notes ? (s.notes ?? []).filter((n) => n.text.trim()).map((n) => ({ title: n.title, text: n.text })) : [];
  if (!o.script && !titlePage && !notes.length) return null;
  return { script: o.script, titlePage, notes: notes.length ? notes : undefined };
}
