// Makes the test script for a Final Draft trial: everything Kinotura guesses about Final Draft, on purpose at the spots
// where guesses differ. All text is made up. Run: npx tsx tools/fd-trial.ts out.fdx
// Afterwards: dump-layout.ts out.fdx > l.json && compare_pdf.py finaldraft.pdf l.json --skip 1

import { writeFileSync } from 'node:fs';
import { serializeFdx } from '../src/fdx/fdx';
import { makeParagraph, type ElementType, type Paragraph, type Run, type Script } from '../src/model/types';
import { paginate } from '../src/layout/paginate';
import { specsFor } from '../src/model/elements';

const W = 'hujan lampu jalan kursi pintu tangan suara malam kopi gelas meja jendela langkah payung sepeda kunci surat radio dapur halaman perlahan kembali menunggu berhenti berdiri'.split(' ');
let seed = 5;
const rnd = (k: number) => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % k;
};
const say = (n: number, end = '.') => {
  const t = Array.from({ length: n }, () => W[rnd(W.length)]).join(' ');
  return t[0].toUpperCase() + t.slice(1) + end;
};
const many = (sentences: number, len = 9) => Array.from({ length: sentences }, () => say(len)).join(' ');
const ps: Paragraph[] = [];
const P = (type: ElementType, text: string, more: Partial<Paragraph> = {}) => ps.push({ ...makeParagraph(type, text), ...more });
const speech = (name: string, text: string, paren?: string, more: Partial<Paragraph> = {}) => {
  P('character', name, more);
  if (paren) P('parenthetical', paren, more);
  P('dialogue', text, more);
};
let scene = 0;
const S = (what: string, io = 'INT', time = 'MALAM') => P('scene', `${io}. UJI ${++scene} ${what} - ${time}`);

S('JARAK DASAR');
P('action', `Satu baris. ${many(2)}`);
speech('RATIH', many(2), '(pelan)');
speech('BIMO (V.O.)', say(6));
P('transition', 'CUT TO:');
P('shot', 'ANGLE ON: JENDELA');
P('action', say(8));
P('general', 'Baris General di margin kiri.');
P('action', 'DI TENGAH', { extraAttrs: { Alignment: 'Center' } });
P('action', 'DI KANAN', { extraAttrs: { Alignment: 'Right' } });

S('GAYA HURUF', 'EXT', 'SIANG');
const style: Run[] = [{ text: 'Biasa, ' }, { text: 'tebal', bold: true }, { text: ', ' }, { text: 'miring', italic: true }, { text: ', ' }, { text: 'garis bawah', underline: true }, { text: ', ' }, { text: 'coret', strike: true }, { text: ', ' }, { text: 'semuanya', bold: true, italic: true, underline: true, strike: true }, { text: '. Tanda: “kutip” ‘satu’ — garis – panjang … elipsis é ñ.' }];
ps.push({ ...makeParagraph('action', ''), runs: style });

S('LEBAR BARIS');
for (const n of [59, 60, 61, 62]) P('action', `${n}:${'x'.repeat(n - 3)}`);
for (const n of [34, 35, 36, 37]) speech('RATIH', `${n}:${'y'.repeat(n - 3)}`);
for (const n of [24, 25, 26, 27]) speech('BIMO', 'Ya.', `(${'z'.repeat(n - 2)})`);
P('action', `Kata-dengan-tanda-hubung ${'panjang-sekali-'.repeat(6)}selesai dan garis miring satu/dua/tiga/empat/lima/enam/tujuh/delapan/sembilan.`);
P('action', 'Dua spasi.  Sesudah titik.  Apakah ikut pindah baris?  '.repeat(3).trim());

S('BERDAMPINGAN');
for (const [a, b, n] of [[2, 2, 1], [1, 6, 2], [7, 1, 3]] as const) {
  speech('RATIH', many(a), undefined, { dualGroup: n });
  speech('BIMO', many(b), n === 2 ? '(bersamaan)' : undefined, { dualGroup: n });
  P('action', say(7));
}

S('NAMA SAMA BICARA LAGI');
speech('RATIH', say(6));
P('action', say(7));
speech('RATIH', say(6));
speech('RATIH (O.S.)', say(6));
P('transition', 'DISSOLVE TO:');

// Page ends: the same few things again and again, each time pushed down by one more line.
for (let k = 0; k < 14; k++) {
  S(`BATAS HALAMAN ${String.fromCharCode(65 + k)}`, k % 2 ? 'EXT' : 'INT', k % 3 ? 'SIANG' : 'MALAM');
  P('action', many(3 + (k % 5), 8));
  speech('RATIH', many(5 + (k % 4)), k % 2 ? '(menahan napas)' : undefined);
  if (k % 3 === 0) P('action', say(4 + k));
  speech(k % 4 === 0 ? 'RATIH' : 'BIMO', many(2 + (k % 6)));
  if (k % 4 === 1) P('action', Array.from({ length: 5 }, () => say(30, ',')).join(' ').replace(/,$/, '.'));
  if (k % 5 === 2) P('transition', 'CUT TO:');
}
S('SATU KALIMAT SEPANJANG HALAMAN');
speech('BIMO', Array.from({ length: 320 }, () => W[rnd(W.length)]).join(' ') + '.');
S('HALAMAN BARU PAKSA');
P('action', say(6));
P('action', `Dipaksa mulai di halaman baru. ${say(6)}`, { extraAttrs: { StartsNewPage: 'Yes' } });
P('action', 'TAMAT', { extraAttrs: { Alignment: 'Center' } });

const script: Script = { title: 'Uji Final Draft', format: 'film', paragraphs: ps, titlePage: { fields: { title: 'Uji Final Draft', credit: 'Naskah contoh, semua isinya karangan', author: 'Kinotura', draftDate: 'Draf 1\n1 Januari 2027', contact: 'Baris kiri satu\nBaris kiri dua' }, edited: true } };
const out = process.argv[2] ?? 'uji-final-draft.fdx';
writeFileSync(out, serializeFdx(script));
const l = paginate(ps, { specs: specsFor(script) });
const kinds = l.pages.map((p) => p.lines.filter((x) => x?.kind === 'more').length).reduce((a, b) => a + b, 0);
console.log(`${out}: ${ps.length} paragraf, ${scene} scene, ${l.pages.length} halaman menurut Kinotura, ${kinds} dialog terpotong`);
