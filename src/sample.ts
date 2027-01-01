import { makeParagraph, type ElementType, type FormatId, type Script } from './model/types';

// Made-up demo script shown on first launch.
const LINES: [ElementType, string][] = [
  ['scene', 'INT. KAMAR KOS - MALAM'],
  ['action', 'Lampu neon berkedip. RAKA (27), rambut acak-acakan, mengetik di laptop tua. Di layar: halaman kosong dan kursor yang terus berkedip.'],
  ['character', 'RAKA'],
  ['parenthetical', '(berbisik)'],
  ['dialogue', 'Satu adegan lagi. Satu aja.'],
  ['action', 'HP di meja bergetar. Nama di layar: SARI.'],
  ['character', 'SARI (V.O.)'],
  ['dialogue', 'Kamu janji kirim draf jam sembilan. Ini udah jam dua belas. Aku nggak mau denger alasan soal printer lagi.'],
  ['character', 'RAKA'],
  ['dialogue', 'Lima menit lagi. Sumpah.'],
  ['transition', 'POTONG KE:'],
  ['scene', 'EXT. WARUNG KOPI - PAGI'],
  ['action', 'Matahari baru naik. Sari duduk dengan dua gelas kopi. Satu untuknya, satu lagi sudah dingin.'],
];

export const SAMPLE_TITLE = 'Contoh: Draf Terakhir';
export function sampleScript(): Script {
  return { title: SAMPLE_TITLE, format: 'film', paragraphs: LINES.map(([t, s]) => makeParagraph(t, s)) };
}

const FIRST: Record<FormatId, ElementType> = { film: 'scene', series: 'act', sitkom: 'act', teater: 'act', radio: 'scene', av: 'video' };

export function emptyScript(title = 'Naskah baru', format: FormatId = 'film'): Script {
  return { title, format, paragraphs: [makeParagraph(FIRST[format])], titlePage: { fields: { title }, edited: true } };
}
