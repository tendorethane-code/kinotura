import 'fake-indexeddb/auto';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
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
