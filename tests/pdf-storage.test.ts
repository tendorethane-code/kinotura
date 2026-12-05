import 'fake-indexeddb/auto';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { paperOf } from '../src/model/elements';
import { makeParagraph } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';
import { SNAPSHOTS_KEPT, addSnapshot, getScript, listScripts, listSnapshots, putScript } from '../src/storage/db';
import { sampleScript } from '../src/sample';

describe('layoutToPdf', () => {
  const paras = Array.from({ length: 30 }, (_, i) => [
    makeParagraph('scene', `INT. RUANG ${i} - MALAM`),
    makeParagraph('action', 'Hujan turun. Emoji 🎬 dan huruf “kutip” tidak boleh bikin PDF gagal.'),
    makeParagraph('character', 'DINA'),
    makeParagraph('dialogue', 'Satu dua tiga.'),
  ]).flat();
  const layout = paginate(paras);

  it('writes one PDF page per layout page', async () => {
    const bytes = await layoutToPdf(layout, { title: 'Uji' });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(layout.pages.length);
    expect(doc.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
  });

  it('draws a watermark with a recipient', async () => {
    const plain = await layoutToPdf(layout);
    const marked = await layoutToPdf(layout, { watermark: { text: 'Konfidensial', recipient: 'Budi 😀', date: '5 Desember 2026' } });
    expect(marked.length).toBeGreaterThan(plain.length);
  });
});

describe('page settings', () => {
  it('lays out A4 with 58 lines and prints A4 pages', async () => {
    const long = Array.from({ length: 120 }, (_, i) => makeParagraph('action', `Baris ${i}.`));
    const a4 = paginate(long, { print: { pageSize: 'a4' } });
    expect(paperOf({ pageSize: 'a4' }).lines).toBe(58);
    expect(Math.max(...a4.pages.map((p) => p.lines.length))).toBeGreaterThan(54);
    expect(Math.max(...a4.pages.map((p) => p.lines.length))).toBeLessThanOrEqual(58);
    const doc = await PDFDocument.load(await layoutToPdf(a4, { print: { pageSize: 'a4', header: '{TITLE}', footer: 'hal {PAGE}' }, title: 'Uji' }));
    const { width, height } = doc.getPage(0).getSize();
    expect([Math.round(width), Math.round(height)]).toEqual([595, 842]);
  });

  it('can keep dialogue and action whole instead of splitting them', () => {
    const fill = makeParagraph('action', Array.from({ length: 40 }, (_, i) => `Baris ${String(i).padStart(2, '0')} ${'x'.repeat(50)}.`).join(' '));
    const speech = Array.from({ length: 16 }, (_, i) => `Kalimat ${i} cukup panjang buat dua baris.`).join(' ');
    const paras = [fill, makeParagraph('character', 'SARI'), makeParagraph('dialogue', speech)];
    expect(paginate(paras).pages[0].lines.some((l) => l?.kind === 'more')).toBe(true);
    expect(paginate(paras, { print: { splitDialogue: false } }).pages[0].lines.some((l) => l?.kind === 'more')).toBe(false);
  });

  it('numbers scenes from a chosen start', () => {
    const lines = paginate([makeParagraph('scene', 'INT. A - PAGI'), makeParagraph('scene', 'INT. B - MALAM')], { print: { sceneNumbers: true, sceneNumberStart: 10 } }).pages[0].lines;
    expect(lines.filter((l) => l?.sceneNumber).map((l) => l!.sceneNumber)).toEqual(['10', '11']);
  });
});

describe('storage', () => {
  it('saves and lists scripts, newest first', async () => {
    await putScript({ id: 'a', title: 'A', updatedAt: 1, script: sampleScript() });
    await putScript({ id: 'b', title: 'B', updatedAt: 2, script: sampleScript() });
    expect((await listScripts()).map((s) => s.id)).toEqual(['b', 'a']);
    expect((await getScript('a'))?.script.paragraphs.length).toBe(sampleScript().paragraphs.length);
  });

  it(`keeps only the newest ${SNAPSHOTS_KEPT} snapshots`, async () => {
    for (let i = 0; i < SNAPSHOTS_KEPT + 5; i++) await addSnapshot('a', sampleScript(), i);
    const snaps = await listSnapshots('a');
    expect(snaps).toHaveLength(SNAPSHOTS_KEPT);
    expect(snaps[0].at).toBe(SNAPSHOTS_KEPT + 4);
  });
});
