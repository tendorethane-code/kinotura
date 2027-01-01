// The lines of a PDF with the place where each stands. Takes an open pdf.js document, so tests can use pdf.js for Node.

import { looksLikeCharacterCue, looksLikeSceneHeading } from '../model/elements';
import type { Run, TitleLine } from '../model/types';
import type { Raw } from './lines';
import { ConvertError } from './zip';

interface Item {
  str: string;
  transform: number[];
  width: number;
  fontName: string;
}
interface Page {
  view: number[];
  getTextContent(): Promise<{ items: unknown[] }>;
  getOperatorList(): Promise<unknown>;
  commonObjs: { has(n: string): boolean; get(n: string): unknown };
  cleanup(): unknown;
}
export interface PdfDoc {
  numPages: number;
  getPage(n: number): Promise<Page>;
}

/** Pieces of a line that stand apart. */
interface Seg {
  x: number;
  end: number;
  runs: Run[];
  text: string;
}
interface Row {
  y: number;
  segs: Seg[];
}

const NUMBER = /^[A-Z]{0,2}\d{1,4}[A-Z]{0,2}\.?$/;
const PAGE_NO = /^(page|hal\.?|halaman)?\s*[-–]?\s*\d{1,3}[A-Z]{0,2}\.?\s*[-–]?$/i;

async function rowsOf(page: Page): Promise<Row[]> {
  const items = (await page.getTextContent()).items as Item[];
  // Font names say which letters are bold or italic; they are known once the page has been read.
  await page.getOperatorList().catch(() => undefined);
  const faces = new Map<string, { bold?: boolean; italic?: boolean }>();
  const face = (id: string) => {
    let f = faces.get(id);
    if (!f) {
      let font: { name?: string; bold?: boolean; black?: boolean; italic?: boolean } = {};
      try {
        if (page.commonObjs.has(id)) font = (page.commonObjs.get(id) as typeof font) ?? {};
      } catch {
        // not loaded: plain
      }
      f = { ...(font.bold || font.black || /bold|black|heavy/i.test(font.name ?? '') ? { bold: true } : {}), ...(font.italic || /italic|oblique/i.test(font.name ?? '') ? { italic: true } : {}) };
      faces.set(id, f);
    }
    return f;
  };
  const [x0, y0, , y1] = page.view;
  const letters = items
    // Turned text is a watermark.
    .filter((i) => i.str !== undefined && i.transform && Math.abs(i.transform[1]) < 0.01 && Math.abs(i.transform[2]) < 0.01)
    .map((i) => ({ str: i.str, x: (i.transform[4] - x0) / 72, y: (y1 - y0 - (i.transform[5] - y0)) / 72, w: i.width / 72, size: Math.abs(i.transform[3]), face: face(i.fontName) }))
    .filter((i) => i.str.trim());
  const sizes = letters.map((l) => l.size).sort((a, b) => a - b);
  const usual = sizes[Math.floor(sizes.length / 2)] ?? 12;
  const rows: { y: number; items: typeof letters }[] = [];
  for (const l of letters.filter((i) => i.size < usual * 2.5 && i.size > usual * 0.4).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - l.y) < 0.05) last.items.push(l);
    else rows.push({ y: l.y, items: [l] });
  }
  return rows.map((r) => {
    const segs: Seg[] = [];
    for (const l of r.items.sort((a, b) => a.x - b.x)) {
      const last = segs[segs.length - 1];
      const space = last ? l.x - last.end : 0;
      const text = l.str;
      if (last && space < 0.45) {
        const glue = space > 0.03 && !/\s$/.test(last.text) && !/^\s/.test(text) ? ' ' : '';
        const run = last.runs[last.runs.length - 1];
        if (!!run.bold === !!l.face.bold && !!run.italic === !!l.face.italic) run.text += glue + text;
        else last.runs.push({ text: glue + text, ...l.face });
        last.text += glue + text;
        last.end = Math.max(last.end, l.x + l.w);
      } else segs.push({ x: l.x, end: l.x + l.w, text, runs: [{ text, ...l.face }] });
    }
    return { y: r.y, segs };
  });
}

export async function readPdfLines(doc: PdfDoc, onPage?: (n: number, of: number) => void): Promise<{ lines: Raw[]; title: TitleLine[]; pages: number }> {
  const pages: { rows: Row[]; h: number; w: number }[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    pages.push({ rows: await rowsOf(page), w: page.view[2] / 72, h: page.view[3] / 72 });
    page.cleanup();
    onPage?.(n, doc.numPages);
  }
  const words = pages.flatMap((p) => p.rows.flatMap((r) => r.segs.map((s) => s.text))).join(' ');
  if (words.replace(/\s/g, '').length < 40) throw new ConvertError('PDF ini berisi gambar, bukan teks (misalnya hasil pindaian), jadi tidak bisa diubah jadi naskah.');
  const readable = (words.match(/[\p{L}\p{N}\s.,!?'"()\-:;/’“”…–—]/gu) ?? []).length / words.length;
  const vowels = (words.match(/[aiueo]/gi) ?? []).length / Math.max(1, (words.match(/[a-z]/gi) ?? []).length);
  if (readable < 0.85 || (vowels < 0.22 && /[a-z]/i.test(words))) throw new ConvertError('Teks di PDF ini diacak supaya tidak bisa diambil, jadi tidak bisa diubah jadi naskah. Minta file aslinya ke pengirim.');

  // Headers and footers: what stands at the same height near the edge of many pages.
  const edge = new Map<string, number>();
  const key = (r: Row) => `${Math.round(r.y * 10)}|${r.segs.map((s) => s.text).join(' ').replace(/\d+/g, '#')}`;
  const isEdge = (r: Row, h: number) => r.y < 0.95 || r.y > h - 0.9;
  for (const p of pages) for (const r of p.rows) if (isEdge(r, p.h)) edge.set(key(r), (edge.get(key(r)) ?? 0) + 1);
  const often = Math.max(2, Math.min(4, pages.length * 0.4));

  const title: TitleLine[] = [];
  const lines: Raw[] = [];
  // Distance between two lines of one paragraph, over the whole file.
  const steps = new Map<number, number>();
  for (const p of pages) p.rows.forEach((r, i) => {
    const d = Math.round((r.y - (p.rows[i - 1]?.y ?? r.y)) * 72);
    if (d > 7 && d < 20) steps.set(d, (steps.get(d) ?? 0) + 1);
  });
  const pitch = ([...steps].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12) / 72;

  let started = false;
  pages.forEach((p, pi) => {
    const rows = p.rows.filter((r) => {
      const t = r.segs.map((s) => s.text.trim()).join(' ').trim();
      if (!isEdge(r, p.h)) return true;
      return !PAGE_NO.test(t) && (edge.get(key(r)) ?? 0) < often;
    });
    if (!started) {
      // A cover has no scene and little text. What stands on it is kept as it is.
      const cover = pages.length > 1 && pi < 2 && rows.length < 30 && !rows.some((r) => r.segs.some((s) => looksLikeSceneHeading(s.text.replace(/^[A-Z]?\d+[A-Z]?\.?\s+/, ''))) ) && (rows[0]?.y ?? 0) > 1.6;
      if (cover) {
        let at = Math.round((1 * 72) / 12);
        for (const r of rows) {
          const row = Math.round((r.y * 72) / 12);
          for (; at < row - 1; at++) title.push({ text: '', align: 'left', ...(pi && at === 6 && title.length ? { newPage: true } : {}) });
          for (const [i, s] of r.segs.entries()) {
            const mid = (s.x + s.end) / 2;
            const align = Math.abs(mid - p.w / 2) < 0.6 && s.x > 1.8 ? 'center' : s.x > p.w / 2 ? 'right' : 'left';
            if (i && align === title[title.length - 1].align) title[title.length - 1].text += `   ${s.text.trim()}`;
            else title.push({ text: s.text.trim(), align, ...(s.runs.every((x) => x.bold) ? { bold: true } : {}) });
          }
          at = row;
        }
        return;
      }
      started = true;
    }
    let prevY: number | undefined;
    let top = true;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      let segs = r.segs.filter((s) => s.text.trim() && !/^\*+$/.test(s.text.trim()));
      if (!segs.length) continue;
      const gap = prevY !== undefined && r.y - prevY > pitch * 1.5;
      let number: string | undefined;
      // Scene numbers stand in the margins, on one or both sides.
      if (segs.length > 1 && NUMBER.test(segs[0].text.trim()) && looksLikeSceneHeading(segs[1].text.trim())) {
        number = segs[0].text.trim().replace(/\.$/, '');
        segs = segs.slice(1);
      }
      if (segs.length > 1 && NUMBER.test(segs[segs.length - 1].text.trim()) && looksLikeSceneHeading(segs[0].text.trim())) {
        number ??= segs[segs.length - 1].text.trim().replace(/\.$/, '');
        segs = segs.slice(0, -1);
      }
      const raw = (s: Seg, more: Partial<Raw> = {}): Raw => ({ runs: s.runs.map((x) => ({ ...x })), x: s.x, page: pi + 1, gap, ...more });
      // Two names on one row: two people speaking at once, down to the next empty line.
      if (segs.length === 2 && segs.every((s) => looksLikeCharacterCue(s.text.trim())) && segs[1].x - segs[0].x > 1.5) {
        const mid = segs[1].x - 1;
        const left: Raw[] = [raw(segs[0], { col: 1, top })];
        const right: Raw[] = [raw(segs[1], { col: 2, gap: true })];
        prevY = r.y;
        while (i + 1 < rows.length && rows[i + 1].y - prevY <= pitch * 1.5) {
          const n = rows[++i];
          for (const s of n.segs) (s.x < mid ? left : right).push(raw(s, { col: s.x < mid ? 1 : 2, gap: false }));
          prevY = n.y;
        }
        lines.push(...left, ...right);
        top = false;
        continue;
      }
      const one: Seg = segs.length === 1 ? segs[0] : { x: segs[0].x, end: segs[segs.length - 1].end, text: segs.map((s) => s.text).join(' '), runs: segs.flatMap((s, k) => (k ? [{ text: ' ' }, ...s.runs] : s.runs)) };
      const align = one.end > p.w - 1.3 && one.x > p.w * 0.55 ? 'right' : undefined;
      lines.push(raw(one, { top, ...(align ? { align } : {}), ...(number ? { number } : {}) }));
      prevY = r.y;
      top = false;
    }
  });
  if (!lines.length) throw new ConvertError('Tidak ada naskah yang bisa dibaca di PDF ini.');
  return { lines, title, pages: pages.length };
}
