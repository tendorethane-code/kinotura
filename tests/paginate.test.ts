import { describe, expect, it } from 'vitest';
import { CONTD, MORE, paginate, sentenceStarts, wrap, type Line } from '../src/layout/paginate';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { LINES_PER_PAGE, charsPerLine, specsFor } from '../src/model/elements';
import { makeParagraph, type ElementType, type Paragraph } from '../src/model/types';

const P = (type: ElementType, text: string) => makeParagraph(type, text);
const real = (lines: (Line | null)[]) => lines.filter((l): l is Line => l !== null);

/** Action that wraps to exactly n lines of 60 characters. */
function actionLines(n: number): Paragraph {
  return P('action', Array.from({ length: n }, (_, i) => `Baris ${String(i).padStart(2, '0')} ${'x'.repeat(50)}.`).join(' '));
}

describe('wrap', () => {
  it('breaks at spaces within the width', () => {
    const lines = wrap('satu dua tiga empat', 9);
    expect(lines.map((l) => l.text)).toEqual(['satu dua', 'tiga', 'empat']);
    expect(lines.map((l) => l.offset)).toEqual([0, 9, 14]);
  });
  it('may break right after a hyphen between letters', () => {
    expect(wrap('menempel di sela-sela rantai', 20).map((l) => l.text)).toEqual(['menempel di sela-', 'sela rantai']);
    expect(wrap('jam 3-4 sore', 6).map((l) => l.text)).toEqual(['jam', '3-4', 'sore']);
  });
  it('hard-breaks a word longer than the line', () => {
    expect(wrap('abcdefghij', 4).map((l) => l.text)).toEqual(['abcd', 'efgh', 'ij']);
  });
  it('uses the standard grid widths', () => {
    expect(charsPerLine('action')).toBe(60);
    expect(charsPerLine('dialogue')).toBe(34);
    expect(charsPerLine('parenthetical')).toBe(25);
    expect(LINES_PER_PAGE).toBe(54);
  });
});

describe('sentenceStarts', () => {
  it('finds sentence starts after punctuation and quotes', () => {
    const t = 'Pergi. Sekarang! "Kenapa?" Karena.';
    expect(sentenceStarts(t).map((i) => t.slice(i, i + 3))).toEqual(['Sek', '"Ke', 'Kar']);
  });
  it('does not split after abbreviations, initials or text that continues in lowercase', () => {
    const t = 'Ketemu Dr. Budi dan Pak. Joko di Jl. Sudirman. Tunggu... aku belum selesai. A. Rahman datang.';
    expect(sentenceStarts(t).map((i) => t.slice(i, i + 6))).toEqual(['Tunggu', 'A. Rah']);
  });
});

describe('paginate', () => {
  it('keeps a short script on one page and drops blank lines at the top', () => {
    const { pages } = paginate([P('scene', 'INT. RUMAH - MALAM'), P('action', 'Sepi.')]);
    expect(pages).toHaveLength(1);
    expect(pages[0].lines[0]?.text).toBe('INT. RUMAH - MALAM');
    expect(pages[0].lines[1]).toBeNull();
  });

  it('never exceeds the lines of a page', () => {
    const paras = Array.from({ length: 40 }, () => [P('scene', 'EXT. JALAN - SIANG'), actionLines(3), P('character', 'BUDI'), P('dialogue', 'Halo.')]).flat();
    const { pages } = paginate(paras);
    expect(pages.length).toBeGreaterThan(3);
    for (const p of pages) expect(p.lines.length).toBeLessThanOrEqual(LINES_PER_PAGE);
  });

  it('does not leave a scene heading alone at the bottom of a page', () => {
    // 51 lines of action, a blank, then the heading would land on line 53 of 54.
    const { pages } = paginate([actionLines(51), P('scene', 'INT. DAPUR - PAGI'), actionLines(2)]);
    expect(pages).toHaveLength(2);
    expect(real(pages[1].lines)[0].text).toBe('INT. DAPUR - PAGI');
  });

  it('splits long dialogue at a sentence with (MORE) and (CONT\'D)', () => {
    const speech = Array.from({ length: 12 }, (_, i) => `Kalimat nomor ${i} ini cukup panjang buat dua baris dialog.`).join(' ');
    const { pages, breaks } = paginate([actionLines(40), P('character', 'SARI'), P('dialogue', speech)]);
    expect(pages).toHaveLength(2);
    const bottom = real(pages[0].lines);
    expect(bottom[bottom.length - 1].text).toBe(MORE);
    const top = real(pages[1].lines);
    expect(top[0].text).toBe(`SARI${CONTD}`);
    expect(top[1].text.startsWith('Kalimat nomor')).toBe(true);
    // The page break points into the dialogue paragraph, at a sentence start.
    expect(breaks[0]).toMatchObject({ page: 2, para: 2 });
    expect(speech.slice(breaks[0].offset, breaks[0].offset + 7)).toBe('Kalimat');
  });

  it('moves a speech whole when a parenthetical would end the page', () => {
    const { pages } = paginate([actionLines(51), P('character', 'BAYU'), P('parenthetical', '(lirih)'), P('dialogue', 'Iya.')]);
    expect(pages).toHaveLength(2);
    expect(real(pages[1].lines).map((l) => l.text)).toEqual(['BAYU', '(lirih)', 'Iya.']);
  });

  it('splits a long action paragraph only with two lines on each side', () => {
    const { pages } = paginate([actionLines(50), actionLines(6)]);
    expect(pages).toHaveLength(2);
    expect(real(pages[0].lines)).toHaveLength(53);
    expect(real(pages[1].lines)).toHaveLength(3);
  });

  it('right-aligns transitions at 7.0in', () => {
    const { pages } = paginate([P('transition', 'CUT TO:')]);
    const line = real(pages[0].lines)[0];
    expect(line.left + line.text.length / 10).toBeCloseTo(7.0);
  });

  it('puts two blank lines before scene headings and hangs the parenthetical bracket', () => {
    const { pages } = paginate([P('action', 'Sepi.'), P('scene', 'INT. A - MALAM'), P('character', 'BUDI'), P('parenthetical', '(pelan)'), P('dialogue', 'Ya.')]);
    expect(pages[0].lines.map((l) => (l ? l.text : ''))).toEqual(['Sepi.', '', '', 'INT. A - MALAM', '', 'BUDI', '(pelan)', 'Ya.']);
    expect(real(pages[0].lines)[3].left).toBeCloseTo(2.9);
  });

  it('honours paragraph alignment and starts-new-page from the file', () => {
    const centered = { ...P('action', 'PEMBUKA'), extraAttrs: { Alignment: 'Center' } };
    const fresh = { ...P('action', 'VARIAN A'), extraAttrs: { StartsNewPage: 'Yes' } };
    const { pages } = paginate([centered, P('action', 'Isi.'), fresh]);
    expect(pages).toHaveLength(2);
    const line = real(pages[0].lines)[0];
    expect(line.left).toBeCloseTo(4.5 - 0.35);
    expect(real(pages[1].lines)[0].text).toBe('VARIAN A');
  });

  it('keeps styles per line for the PDF', () => {
    const p = { ...P('action', ''), runs: [{ text: 'Biasa ' }, { text: 'tebal', bold: true }] };
    const line = real(paginate([p]).pages[0].lines)[0];
    expect(line.spans).toEqual([{ text: 'Biasa ', bold: false, italic: false, underline: false }, { text: 'tebal', bold: true, italic: false, underline: false }]);
  });

  it("adds (CONT'D) when a character speaks again after action, not after another character", () => {
    const { pages } = paginate([P('scene', 'INT. A - MALAM'), P('character', 'SARI'), P('dialogue', 'Satu.'), P('action', 'Diam.'), P('character', 'SARI'), P('dialogue', 'Dua.'), P('character', 'BAYU'), P('dialogue', 'Tiga.'), P('character', 'SARI'), P('dialogue', 'Empat.')]);
    const cues = real(pages[0].lines).filter((l) => l.kind === 'character').map((l) => l.text);
    expect(cues).toEqual(['SARI', "SARI (CONT'D)", 'BAYU', 'SARI']);
    const off = paginate([P('character', 'SARI'), P('dialogue', 'Satu.'), P('action', 'Diam.'), P('character', 'SARI'), P('dialogue', 'Dua.')], { print: { autoContd: false } });
    expect(real(off.pages[0].lines).filter((l) => l.kind === 'character').map((l) => l.text)).toEqual(['SARI', 'SARI']);
  });

  it('can leave out (MORE) and (CONT\'D) at a dialogue break, as the file says', () => {
    const speech = Array.from({ length: 12 }, (_, i) => `Kalimat nomor ${i} ini cukup panjang buat dua baris dialog.`).join(' ');
    const { pages } = paginate([actionLines(40), P('character', 'SARI'), P('dialogue', speech)], { print: { more: '', contd: '' } });
    const bottom = real(pages[0].lines);
    expect(bottom[bottom.length - 1].kind).toBe('dialogue');
    expect(real(pages[1].lines)[0].text).toBe('SARI');
  });

  it('numbers scene headings when asked, using the file\'s number if there is one', () => {
    const numbered = { ...P('scene', 'INT. B - MALAM'), extraAttrs: { Number: '12A' } };
    const lines = real(paginate([P('scene', 'INT. A - PAGI'), numbered], { print: { sceneNumbers: true } }).pages[0].lines);
    expect(lines.filter((l) => l.sceneNumber).map((l) => l.sceneNumber)).toEqual(['1', '12A']);
  });

  it('double-spaces sitcom dialogue and starts each sitcom scene on a new page', () => {
    const specs = specsFor({ format: 'sitkom' });
    const long = 'Ini dialog sitkom yang cukup panjang supaya jadi dua baris.';
    const { pages } = paginate([P('scene', 'INT. A - PAGI'), P('character', 'BUDI'), P('dialogue', long), P('scene', 'INT. B - MALAM')], { specs });
    expect(pages).toHaveLength(2);
    expect(pages[0].lines.map((l) => (l ? l.text : ''))).toEqual(['INT. A - PAGI', '', 'BUDI', 'Ini dialog sitkom yang cukup', '', 'panjang supaya jadi dua baris.']);
  });

  it('centres character names in a stage play', () => {
    const specs = specsFor({ format: 'teater' });
    const line = real(paginate([P('character', 'RATU')], { specs }).pages[0].lines)[0];
    expect(line.left).toBeCloseTo(4.5 - 0.2);
  });
});

describe('Break Dialogue and Action at Sentences (Final Draft Page Layout option)', () => {
  // 50 one-line actions fill most of the page; then one long action without a sentence end.
  const filler = Array.from({ length: 25 }, (_, i) => makeParagraph('action', `Baris ${i + 1}.`));
  const long = makeParagraph('action', Array.from({ length: 12 }, (_, i) => `kata${i} lanjut terus tanpa titik`).join(' '));
  const ps = [...filler, long];
  it('on (default): a paragraph with no sentence end moves to the next page whole', () => {
    const l = paginate(ps);
    expect(l.breaks[0]).toMatchObject({ para: 25, offset: 0 });
  });
  it('off: the page may end mid-sentence, at a line start', () => {
    const l = paginate(ps, { print: { breakAtSentences: false } });
    expect(l.breaks[0].para).toBe(25);
    expect(l.breaks[0].offset).toBeGreaterThan(0);
  });
  it('is read from and written to the .fdx PageLayout', () => {
    const xml = serializeFdx({ title: 't', paragraphs: ps, print: { breakAtSentences: false } });
    expect(xml).toContain('BreakDialogueAndActionAtSentences="No"');
    expect(parseFdx(xml).script.print?.breakAtSentences).toBe(false);
    expect(parseFdx(serializeFdx({ title: 't', paragraphs: ps })).script.print?.breakAtSentences).toBeUndefined();
  });
});
