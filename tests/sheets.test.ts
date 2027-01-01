// The production papers, read back with poppler.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { addTag, autoPlan, dayViews, fixCast, patchDay, sceneRows, setScene, spreadDates } from '../src/model/production';
import { makeParagraph, type Paragraph, type Production } from '../src/model/types';
import { breakdownPdf, callSheetPdf, doodPdf, schedulePdf } from '../src/pdf/sheets';

const font = (w: number) => new Uint8Array(readFileSync(`node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff`));
const fonts = { regular: font(400), bold: font(700) };
const P = (type: Paragraph['type'], text: string, id?: string) => ({ ...makeParagraph(type, text), ...(id ? { id } : {}) });
const names = ['RATIH', 'BIMO', 'LINA', 'PAK DARMA', 'SARI'];
const ps = Array.from({ length: 70 }, (_, i) => [P('scene', `${i % 3 ? 'INT' : 'EXT'}. TEMPAT ${i % 11} - ${i % 4 ? 'SIANG' : 'MALAM'}`, `s${i}`), P('action', 'Kalimat panjang. '.repeat(3 + (i % 9) * 3)), P('character', names[i % 5]), P('dialogue', 'Halo.')]).flat();
const text = (b: Uint8Array, name: string) => {
  const f = join(tmpdir(), `kinotura-${name}.pdf`);
  writeFileSync(f, b);
  return execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
};

describe('production papers', () => {
  const layout = paginate(ps);
  let prod: Production = {};
  prod = addTag(prod, 'props', 'Payung ä 囍', ['s1', 's2']);
  prod = addTag(prod, 'stunts', 'Jatuh dari tangga', ['s1']);
  prod = setScene(prod, 's1', { note: 'sangat '.repeat(60) });
  const rows0 = sceneRows({ production: prod }, ps, layout);
  prod = { ...fixCast(prod, rows0), perDay: 16, company: 'Rumah Film', places: { 'TEMPAT 1': { name: 'Vila Hadi', address: 'Jl. Melati 5', hospital: 'RS Sehat' } }, crew: [{ id: 'k', dept: 'Kamera', role: 'DoP', name: 'Adi', phone: '0800-1' }] };
  prod.cast!.RATIH.actor = 'Dewi';
  prod.days = spreadDates(autoPlan(prod, rows0, 16), '2027-01-04', [0]);
  const first = prod.days.find((d) => d.scenes.includes('s1'))!.id;
  prod = patchDay(prod, first, { sheet: { call: '05:30', wrap: '17:00', city: 'Jakarta', notes: 'Bawa jas hujan', people: { BIMO: { pickup: '04:30' } }, depts: { Kamera: '05:00' } } });
  const rows = sceneRows({ production: prod }, ps, layout);
  const job = { title: 'Jembatan', prod, rows, fonts, a4: true };

  it('schedule: every day, every scene once', async () => {
    const t = text(await schedulePdf(job), 'jadwal');
    for (let n = 1; n <= prod.days!.length; n++) expect(t).toMatch(new RegExp(`Hari ${n} +\\S+, \\d+ `));
    for (const r of rows) expect(t.match(new RegExp(`^ *${r.number} +(INT|EXT) +TEMPAT`, 'gm'))?.length, r.number).toBe(1);
    expect(t).toMatch(/1\. \w+.*Nomor pemain|Nomor pemain/s);
    expect(t).toContain('(Dewi)');
  });
  it('day out of days, over more days than fit side by side', async () => {
    const many = { ...prod, days: Array.from({ length: 50 }, (_, i) => ({ id: `d${i}`, scenes: [`s${i}`] })) };
    const t = text(await doodPdf({ ...job, prod: many, rows: sceneRows({ production: many }, ps, layout) }), 'dood');
    for (const n of names) expect((t.match(new RegExp(`${n}`, 'g')) ?? []).length).toBe(3);
    expect(t).toMatch(/SW .*H .*W /);
    expect(t).toMatch(/\b50\b/);
  });
  it('call sheet: times, places, people, needs, crew, tomorrow', async () => {
    const t = text(await callSheetPdf(job, first), 'callsheet');
    for (const x of ['Rumah Film', 'Panggilan umum: 05:30', 'Selesai: 17:00', 'Matahari terbit: 05:4', 'Vila Hadi', 'Jl. Melati 5', 'RS Sehat', 'Bawa jas hujan', '04:30', 'Payung ä ?', 'Adi', '0800-1', '05:00', 'Besok: hari']) expect(t, x).toContain(x);
    const d = dayViews(prod, rows).find((v) => v.day.id === first)!;
    for (const r of d.rows) expect(t).toMatch(new RegExp(`^ *${r.number} +${r.io} +${r.set}`, 'm'));
  });
  it('breakdown: a block per scene, a very long cell on several lines', async () => {
    const t = text(await breakdownPdf(job), 'breakdown');
    for (const r of rows) expect(t).toContain(`${r.number} `);
    expect((t.match(/sangat/g) ?? []).length).toBe(60);
    expect(t.split('\f').length).toBeGreaterThan(5);
  });
  it('an empty day and an empty schedule do not fail', async () => {
    const p = { ...prod, days: [{ id: 'x', scenes: [] }] };
    const j = { ...job, prod: p };
    expect(text(await callSheetPdf(j, 'x'), 'kosong')).toContain('Belum ada scene');
    expect(text(await schedulePdf({ ...j, prod: {} }), 'kosong2')).toContain('Jadwal syuting');
    expect(text(await doodPdf({ ...j, prod: {} }), 'kosong3')).toContain('Day Out of Days');
  });
});
