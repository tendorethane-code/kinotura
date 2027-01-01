import { LINES_PER_PAGE } from './elements';
import type { TitleFields, TitleLine, TitlePage } from './types';

/** In the order they appear on the printed cover: centred block top to bottom, then draft/date (bottom right) and contact (bottom left). */
export const TITLE_FIELD_LABELS: Record<keyof TitleFields, string> = {
  title: 'Judul',
  credit: 'Kredit',
  author: 'Penulis',
  source: 'Berdasarkan',
  notes: 'Keterangan tambahan',
  draftDate: 'Versi draf / tanggal',
  contact: 'Kontak',
};

const blank = (): TitleLine => ({ text: '', align: 'center' });

/**
 * A conventional title page: title a third of the way down, credit and author under it, draft
 * draft/date at the bottom right and contact at the bottom left. One TitleLine per printed line.
 */
export function titleLinesFromFields(f: TitleFields, lines = LINES_PER_PAGE): TitleLine[] {
  const top: TitleLine[] = Array.from({ length: 18 }, blank);
  const center = (text: string, extra: Partial<TitleLine> = {}) =>
    text.split('\n').forEach((t) => top.push({ text: t, align: 'center', ...extra }));
  if (f.title) center(f.title.toUpperCase(), { bold: true });
  if (f.credit) {
    top.push(blank());
    center(f.credit);
  }
  if (f.author) {
    top.push(blank());
    center(f.author);
  }
  if (f.source) {
    top.push(blank(), blank());
    center(f.source);
  }
  if (f.notes) {
    top.push(blank(), blank());
    center(f.notes);
  }
  // Bottom: draft/date at the right (owner decision 2026-12-09, the common convention), then contact at the left.
  // A line holds one text, so the two blocks stack rather than share a baseline.
  const bottom: TitleLine[] = [];
  const blocks: [string | undefined, 'left' | 'right'][] = [[f.draftDate, 'right'], [f.contact, 'left']];
  for (const [block, align] of blocks) {
    if (!block) continue;
    if (bottom.length) bottom.push({ text: '', align: 'left' });
    block.split('\n').forEach((t) => bottom.push({ text: t, align }));
  }
  const fill = Math.max(1, lines - top.length - bottom.length);
  return [...top, ...Array.from({ length: bottom.length ? fill : 0 }, blank), ...bottom];
}

export function hasTitlePage(tp?: TitlePage): boolean {
  if (!tp) return false;
  if (tp.edited || !tp.lines) return !!tp.fields && Object.values(tp.fields).some((v) => v && v.trim());
  return tp.lines.some((l) => l.text.trim());
}

/** Lines to print for a title page: the edited fields, else the imported lines. `lines` = lines on this paper size. */
export function titleLines(tp?: TitlePage, lines = LINES_PER_PAGE): TitleLine[] {
  if (!tp) return [];
  if (tp.edited || !tp.lines) return tp.fields ? titleLinesFromFields(tp.fields, lines) : [];
  return tp.lines;
}

/** Best-effort fields from imported title page lines (first non-empty line is the title...). */
export function fieldsFromLines(lines: TitleLine[]): TitleFields {
  const texts = lines.map((l) => l.text.trim()).filter(Boolean);
  const f: TitleFields = {};
  if (texts[0]) f.title = texts[0];
  if (texts[1]) f.credit = texts[1];
  if (texts[2]) f.author = texts[2];
  const rest = texts.slice(3);
  if (rest.length) f.notes = rest.join('\n');
  return f;
}
