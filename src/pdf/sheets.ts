// The papers of production: breakdown sheets, shooting schedule, day out of days and call sheets. Set in Inter, black
// on white, made to be read on a phone and printed on A4 or Letter.

import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import { baseOf, categoryOf, castList, CATEGORIES, dayOutOfDays, dayViews, DEPARTMENTS, placeName, showDate, stripOf, type SceneRow } from '../model/production';
import { sunOf } from '../model/sun';
import type { Production } from '../model/types';
import { formatEighths } from '../reports';

export interface SheetFonts {
  regular: Uint8Array;
  bold: Uint8Array;
}
export interface SheetJob {
  title: string;
  prod: Production;
  rows: SceneRow[];
  fonts: SheetFonts;
  a4: boolean;
}

const hex = (s: string): RGB => rgb(parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255);
const INK = hex('#1b1b1f');
const SOFT = hex('#66635b');
const LINE = hex('#c9c6bf');
const BAND = hex('#1b1b1f');
const TINT = hex('#f1efea');

interface Cell {
  text: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  color?: RGB;
  fill?: RGB;
  /** Columns it covers. */
  span?: number;
}
type Cells = (Cell | string)[];
interface Col {
  /** Share of the width. */
  w: number;
  align?: Cell['align'];
}

class Paper {
  page!: PDFPage;
  y = 0;
  readonly m = 36;
  private has = new Map<number, boolean>();
  private known: Set<number>;
  constructor(
    readonly pdf: PDFDocument,
    readonly regular: PDFFont,
    readonly bold: PDFFont,
    readonly w: number,
    readonly h: number,
    readonly foot: string,
  ) {
    this.known = new Set(regular.getCharacterSet());
    this.add();
  }
  get width(): number {
    return this.w - this.m * 2;
  }
  add(): void {
    this.page = this.pdf.addPage([this.w, this.h]);
    this.y = this.h - this.m;
  }
  need(h: number): boolean {
    if (this.y - h >= this.m + 14) return false;
    this.add();
    return true;
  }
  /** Letters the font does not have: without their accent, else a question mark. */
  clean(s: string): string {
    let out = '';
    for (const ch of s.replace(/\t/g, ' ').replace(/\r/g, '')) {
      const c = ch.codePointAt(0)!;
      if (c === 10) out += ch;
      else if (this.ok(c)) out += ch;
      else {
        const base = ch.normalize('NFD')[0];
        out += this.ok(base.codePointAt(0)!) ? base : '?';
      }
    }
    return out;
  }
  private ok(c: number): boolean {
    let v = this.has.get(c);
    if (v === undefined) this.has.set(c, (v = this.known.has(c)));
    return v;
  }
  wrap(text: string, font: PDFFont, size: number, width: number): string[] {
    const out: string[] = [];
    for (const para of this.clean(text).split('\n')) {
      let line = '';
      for (let word of para.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= width) {
          line = next;
          continue;
        }
        if (line) out.push(line);
        // One word wider than the column: cut it.
        while (font.widthOfTextAtSize(word, size) > width && word.length > 1) {
          let n = word.length;
          while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
          out.push(word.slice(0, n));
          word = word.slice(n);
        }
        line = word;
      }
      out.push(line);
    }
    return out;
  }
  text(text: string, x: number, y: number, size: number, o: { bold?: boolean; color?: RGB; align?: Cell['align']; width?: number } = {}): void {
    const font = o.bold ? this.bold : this.regular;
    const t = this.clean(text);
    const w = font.widthOfTextAtSize(t, size);
    const at = o.align === 'right' ? x + (o.width ?? 0) - w : o.align === 'center' ? x + ((o.width ?? 0) - w) / 2 : x;
    this.page.drawText(t, { x: at, y, size, font, color: o.color ?? INK });
  }
  /** A paragraph; goes on over the page end. */
  para(text: string, size: number, o: { bold?: boolean; color?: RGB; gap?: number } = {}): void {
    for (const l of this.wrap(text, o.bold ? this.bold : this.regular, size, this.width)) {
      this.need(size * 1.4);
      this.y -= size * 1.4;
      this.text(l, this.m, this.y + size * 0.35, size, o);
    }
    this.y -= o.gap ?? 0;
  }
  band(left: string, right = ''): void {
    this.need(60);
    this.y -= 20;
    this.page.drawRectangle({ x: this.m, y: this.y, width: this.width, height: 20, color: BAND });
    this.text(left, this.m + 8, this.y + 6, 10, { bold: true, color: rgb(1, 1, 1) });
    if (right) this.text(right, this.m, this.y + 6, 9, { color: rgb(1, 1, 1), align: 'right', width: this.width - 8 });
  }
  /** Rows with lines around them. The head is repeated on every page. */
  table(cols: Col[], head: Cells | null, rows: { cells: Cells; fill?: RGB }[], size = 8.5): void {
    const sum = cols.reduce((n, c) => n + c.w, 0);
    const ws = cols.map((c) => (c.w / sum) * this.width);
    const pad = 4;
    const draw = (cells: Cells, o: { fill?: RGB; bold?: boolean }) => {
      let k = 0;
      const made = cells.map((c) => {
        const cell: Cell = typeof c === 'string' ? { text: c } : c;
        const span = cell.span ?? 1;
        const w = ws.slice(k, k + span).reduce((n, x) => n + x, 0);
        const x = this.m + ws.slice(0, k).reduce((n, v) => n + v, 0);
        const align = cell.align ?? cols[k]?.align ?? 'left';
        k += span;
        const bold = o.bold || cell.bold;
        return { cell, w, x, align, bold, lines: this.wrap(cell.text, bold ? this.bold : this.regular, size, w - pad * 2) };
      });
      const lh = size * 1.3;
      const most = Math.max(1, ...made.map((m) => m.lines.length));
      // A row longer than a page runs on in pieces.
      const fits = Math.max(1, Math.floor((this.h - this.m * 2 - 60) / lh));
      for (let from = 0; from < most; from += fits) {
        const n = Math.min(fits, most - from);
        const h = n * lh + pad * 2 - 1;
        if (this.need(h) && head && cells !== head) draw(head, { fill: TINT, bold: true });
        this.y -= h;
        if (o.fill) this.page.drawRectangle({ x: this.m, y: this.y, width: this.width, height: h, color: o.fill });
        for (const m of made) {
          if (m.cell.fill) this.page.drawRectangle({ x: m.x, y: this.y, width: m.w, height: h, color: m.cell.fill });
          this.page.drawRectangle({ x: m.x, y: this.y, width: m.w, height: h, borderColor: LINE, borderWidth: 0.5 });
          m.lines.slice(from, from + n).forEach((l, i) => this.text(l, m.x + pad, this.y + h - pad - size * 0.85 - i * lh, size, { bold: m.bold, color: m.cell.color, align: m.align, width: m.w - pad * 2 }));
        }
      }
    };
    if (head) draw(head, { fill: TINT, bold: true });
    for (const r of rows) draw(r.cells, { fill: r.fill });
  }
  finish(): void {
    const all = this.pdf.getPages();
    all.forEach((p, i) => {
      const size = 7.5;
      const t = this.clean(this.foot);
      p.drawText(t, { x: this.m, y: 20, size, font: this.regular, color: SOFT });
      const no = `${i + 1} / ${all.length}`;
      p.drawText(no, { x: this.w - this.m - this.regular.widthOfTextAtSize(no, size), y: 20, size, font: this.regular, color: SOFT });
    });
  }
}

async function paper(job: SheetJob, what: string, landscape = false): Promise<Paper> {
  const pdf = await PDFDocument.create();
  const mod = await import('@pdf-lib/fontkit');
  pdf.registerFontkit((mod.default ?? mod) as never);
  const regular = await pdf.embedFont(job.fonts.regular, { subset: true });
  const bold = await pdf.embedFont(job.fonts.bold, { subset: true });
  pdf.setTitle(`${job.title}: ${what}`);
  pdf.setProducer('Kinotura');
  pdf.setCreator('Kinotura');
  const [w, h] = job.a4 ? [595.28, 841.89] : [612, 792];
  const p = new Paper(pdf, regular, bold, landscape ? h : w, landscape ? w : h, `${job.title} · ${what} · dibuat ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`);
  if (job.prod.company) p.para(job.prod.company, 9, { color: SOFT });
  p.para(job.title, 17, { bold: true });
  p.para(what, 11, { color: SOFT, gap: 8 });
  return p;
}
const done = async (p: Paper): Promise<Uint8Array> => {
  p.finish();
  return p.pdf.save();
};
const ids = (job: SheetJob) => new Map(castList(job.prod, job.rows).map((c) => [c.name, c]));

export async function breakdownPdf(job: SheetJob): Promise<Uint8Array> {
  const p = await paper(job, 'Breakdown');
  const cast = ids(job);
  for (const r of job.rows) {
    p.need(90);
    p.band(`${r.number}   ${r.heading}`, `${formatEighths(r.eighths)} hal.`);
    const list: [string, string][] = [
      ['Halaman', `${r.page}${r.story ? `   Waktu cerita: ${r.story}` : ''}`],
      ...(placeName(job.prod, r.set) ? [['Tempat syuting', placeName(job.prod, r.set)] as [string, string]] : []),
      ['Pemain', r.cast.map((c) => `${cast.get(c)?.no}. ${c}`).join(', ') || 'Tidak ada'],
      ...CATEGORIES.map((c): [string, string] => [c.label, r.tags.filter((t) => t.cat === c.id).map((t) => t.name).join(', ')]),
      ...[...new Set(r.tags.map((t) => t.cat))].filter((c) => !CATEGORIES.some((x) => x.id === c)).map((c): [string, string] => [categoryOf(c).label, r.tags.filter((t) => t.cat === c).map((t) => t.name).join(', ')]),
      ['Catatan', r.note],
    ];
    p.table([{ w: 1 }, { w: 4 }], null, list.filter(([, v]) => v).map(([k, v]) => ({ cells: [{ text: k, bold: true, fill: TINT }, v] })));
    p.y -= 14;
  }
  return done(p);
}

const schedRows = (job: SheetJob, rows: SceneRow[]) => {
  const cast = ids(job);
  return rows.map((r) => ({
    fill: hex(stripOf(r).fill),
    cells: [{ text: r.number, bold: true }, r.io, { text: r.set, bold: true }, r.time, placeName(job.prod, r.set), r.cast.map((c) => cast.get(c)?.no ?? '').join(', '), formatEighths(r.eighths)] as Cells,
  }));
};
const SCHED_COLS: Col[] = [{ w: 0.7 }, { w: 0.8 }, { w: 2.8 }, { w: 1.5 }, { w: 1.9 }, { w: 1.4 }, { w: 0.9, align: 'right' }];
const SCHED_HEAD: Cells = ['Scene', 'I/E', 'Set', 'Waktu', 'Tempat', 'Pemain', 'Hal.'];

function castKey(p: Paper, job: SheetJob): void {
  const list = castList(job.prod, job.rows);
  if (!list.length) return;
  p.y -= 12;
  p.para('Nomor pemain', 10, { bold: true, gap: 2 });
  p.para(list.map((c) => `${c.no}. ${c.name}${c.actor ? ` (${c.actor})` : ''}`).join('   '), 8.5);
}

export async function schedulePdf(job: SheetJob): Promise<Uint8Array> {
  const p = await paper(job, 'Jadwal syuting');
  for (const d of dayViews(job.prod, job.rows)) {
    p.need(80);
    p.band(`Hari ${d.n}   ${showDate(d.day.date, true)}`, `${d.rows.length} scene · ${formatEighths(d.eighths)} hal.`);
    if (d.day.note) p.table([{ w: 1 }], null, [{ cells: [d.day.note], fill: TINT }]);
    p.table(SCHED_COLS, SCHED_HEAD, d.rows.length ? schedRows(job, d.rows) : [{ cells: [{ text: 'Belum ada scene', span: 7, color: SOFT }] }]);
    p.y -= 14;
  }
  castKey(p, job);
  return done(p);
}

export async function doodPdf(job: SheetJob): Promise<Uint8Array> {
  const p = await paper(job, 'Day Out of Days', true);
  const days = dayViews(job.prod, job.rows);
  const rows = dayOutOfDays(job.prod, job.rows);
  const fit = 22;
  for (let from = 0; from < days.length; from += fit) {
    const part = days.slice(from, from + fit);
    p.table(
      [{ w: 0.85, align: 'right' }, { w: 3.4 }, ...Array.from({ length: fit }, (): Col => ({ w: 0.92, align: 'center' })), { w: 1.05, align: 'right' }, { w: 1.35, align: 'right' }],
      ['No', 'Pemain', ...Array.from({ length: fit }, (_, i) => (part[i] ? `${part[i].n}${part[i].day.date ? `\n${part[i].day.date!.slice(8)}/${part[i].day.date!.slice(5, 7)}` : ''}` : '')), 'Kerja', 'Tunggu'],
      rows.map((r) => ({ cells: [String(r.no), `${r.name}${r.actor ? ` (${r.actor})` : ''}`, ...Array.from({ length: fit }, (_, i): Cell => { const m = r.marks[from + i] ?? ''; return { text: m, bold: !!m && m !== 'H', ...(m ? { fill: m === 'H' ? TINT : hex('#fbe3b8') } : {}) }; }), String(r.work), String(r.hold)] })),
      7,
    );
    p.y -= 12;
  }
  p.para('SW = mulai kerja, W = kerja, H = menunggu di antara dua hari kerja, WF = hari terakhir, SWF = mulai dan selesai di hari yang sama.', 8, { color: SOFT });
  return done(p);
}

export async function callSheetPdf(job: SheetJob, dayId: string): Promise<Uint8Array> {
  const views = dayViews(job.prod, job.rows);
  const at = views.findIndex((v) => v.day.id === dayId);
  const d = views[at];
  const sheet = d.day.sheet ?? {};
  const p = await paper(job, `Call sheet hari ${d.n} dari ${views.length}`);
  const sun = sunOf(sheet.city, d.day.date);
  const base = baseOf(job.prod, d);
  const cast = ids(job);
  p.table(
    [{ w: 1 }, { w: 1 }, { w: 1 }, { w: 1 }],
    null,
    [
      { cells: [{ text: showDate(d.day.date, true), span: 2, bold: true }, { text: `Panggilan umum: ${sheet.call || 'belum diisi'}`, span: 2, bold: true }] },
      { cells: [`Selesai: ${sheet.wrap || '-'}`, `Cuaca: ${sheet.weather || '-'}`, `Matahari terbit: ${sheet.sunrise || sun?.rise || '-'}`, `Matahari terbenam: ${sheet.sunset || sun?.set || '-'}`] },
    ],
    9.5,
  );
  p.y -= 8;
  const place = ([['Tempat', [base.name, base.address].filter(Boolean).join('\n')], ['Parkir', base.parking], ['Rumah sakit terdekat', base.hospital]] as [string, string | undefined][]).filter(([, v]) => v);
  if (place.length) {
    p.table([{ w: 1 }, { w: 4 }], null, place.map(([k, v]) => ({ cells: [{ text: k, bold: true, fill: TINT }, v!] })));
    p.y -= 10;
  }
  if (sheet.notes) {
    p.table([{ w: 1 }], null, [{ cells: [{ text: 'Catatan khusus', bold: true }], fill: TINT }, { cells: [sheet.notes] }]);
    p.y -= 10;
  }
  p.band('Scene hari ini', `${d.rows.length} scene · ${formatEighths(d.eighths)} hal.`);
  p.table(SCHED_COLS, SCHED_HEAD, d.rows.length ? schedRows(job, d.rows) : [{ cells: [{ text: 'Belum ada scene', span: 7, color: SOFT }] }]);
  p.y -= 10;
  if (d.cast.length) {
    p.band('Pemain');
    p.table(
      [{ w: 0.5, align: 'right' }, { w: 2 }, { w: 2 }, { w: 1 }, { w: 1 }, { w: 1 }, { w: 1.4 }],
      ['No', 'Nama tokoh', 'Nama pemain', 'Jemput', 'Makeup', 'Di set', 'Scene'],
      d.cast.map((n) => cast.get(n)!).sort((a, b) => a.no - b.no).map((c) => { const t = sheet.people?.[c.name] ?? {}; return { cells: [String(c.no), { text: c.name, bold: true }, c.actor, t.pickup ?? '', t.makeup ?? '', t.set || sheet.call || '', d.rows.filter((r) => r.cast.includes(c.name)).map((r) => r.number).join(', ')] }; }),
    );
    p.y -= 10;
  }
  const tags = d.rows.flatMap((r) => r.tags.map((t) => ({ t, n: r.number })));
  if (tags.length) {
    p.band('Kebutuhan hari ini');
    p.table([{ w: 1 }, { w: 4 }], null, [...new Set(tags.map((x) => x.t.cat))].map((c) => { const by = new Map<string, string[]>(); for (const x of tags) if (x.t.cat === c) by.set(x.t.name, [...(by.get(x.t.name) ?? []), x.n]); return { cells: [{ text: categoryOf(c).label, bold: true, fill: TINT }, [...by].map(([n, s]) => `${n} (${s.join(', ')})`).join(', ')] }; }));
    p.y -= 10;
  }
  const crew = (job.prod.crew ?? []).filter((c) => c.name.trim());
  const depts = [...new Set([...DEPARTMENTS, ...crew.map((c) => c.dept), ...Object.keys(sheet.depts ?? {})])].filter((x) => x && (sheet.depts?.[x] || crew.some((c) => c.dept === x)));
  if (depts.length) {
    p.band('Kru');
    p.table([{ w: 1.5 }, { w: 0.9 }, { w: 1.6 }, { w: 2 }, { w: 1.5 }], ['Departemen', 'Panggilan', 'Tugas', 'Nama', 'Telepon'], depts.flatMap((x) => { const list = crew.filter((c) => c.dept === x); const call = sheet.depts?.[x] || sheet.call || ''; return (list.length ? list : [null]).map((c, i) => ({ cells: [{ text: i ? '' : x, bold: true }, i ? '' : call, c?.role ?? '', c?.name ?? '', c?.phone ?? ''] })); }));
    p.y -= 10;
  }
  const next = views[at + 1];
  if (next) {
    p.band(`Besok: hari ${next.n}   ${showDate(next.day.date, true)}`, `${next.rows.length} scene · ${formatEighths(next.eighths)} hal.`);
    p.table(SCHED_COLS, SCHED_HEAD, next.rows.length ? schedRows(job, next.rows) : [{ cells: [{ text: 'Belum ada scene', span: 7, color: SOFT }] }]);
  }
  return done(p);
}
