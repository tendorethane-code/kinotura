// Regression tests for the data-integrity and Unicode findings of the GPT review (P1-P7).
import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { uniqueIdsPlugin } from '../src/editor/view';
import { CONTD, MORE, cellCount, fallbackCellStarts, paginate, sentenceStarts, upperKeepLength, wrap, type Line } from '../src/layout/paginate';
import { LINES_PER_PAGE } from '../src/model/elements';
import { makeParagraph, paragraphText, type ElementType } from '../src/model/types';

const fdx = (content: string) => `<?xml version="1.0" encoding="UTF-8"?><FinalDraft DocumentType="Script" Version="4"><Content>${content}</Content></FinalDraft>`;
const roundTrip = (xml: string) => serializeFdx(parseFdx(xml).script);
const real = (lines: (Line | null)[]) => lines.filter((l): l is Line => l !== null);
const P = (type: ElementType, text: string) => makeParagraph(type, text);

describe('P3: unknown elements directly in <Content>', () => {
  it('survive import/export in place', () => {
    const out = roundTrip(fdx('<Bookmark Name="Penting"/><Paragraph Type="Action"><Text>Sesuatu terjadi.</Text></Paragraph><Marker Id="x"/>'));
    expect(out).toMatch(/<Bookmark Name="Penting"\/>\s*<Paragraph Type="Action"><Text>Sesuatu terjadi.<\/Text><\/Paragraph>\s*<Marker Id="x"\/>/);
    expect(roundTrip(out)).toBe(out);
  });
});

describe('P4: DualDialogue wrapper', () => {
  it('keeps outer and inner attributes and unknown children', () => {
    const xml = fdx('<Paragraph Custom="a"><DualDialogue Side="b"><Paragraph Type="Character"><Text>ALICE</Text></Paragraph><Paragraph Type="Dialogue"><Text>Halo.</Text></Paragraph><Note X="1"/><Paragraph Type="Character"><Text>BOB</Text></Paragraph><Paragraph Type="Dialogue"><Text>Hai.</Text></Paragraph></DualDialogue><Extra/></Paragraph>');
    const out = roundTrip(xml);
    expect(out).toContain('<Paragraph Custom="a"><DualDialogue Side="b">');
    expect(out).toContain('<Note X="1"/>');
    expect(out).toContain('<Extra/>');
    expect(parseFdx(out).script.paragraphs.map((p) => p.dualGroup)).toEqual([1, 1, 1, 1]);
  });
});

describe('P7: order of unknown children and text', () => {
  it('keeps an element that came after the text after it', () => {
    const out = roundTrip(fdx('<Paragraph Type="Action"><Text>Satu. </Text><ScriptNote N="1"/><Text>Dua.</Text></Paragraph>'));
    expect(out).toContain('<Text>Satu. </Text><ScriptNote N="1"/><Text>Dua.</Text>');
  });
  it('keeps the usual order (elements first) as it was', () => {
    const out = roundTrip(fdx('<Paragraph Type="Scene Heading"><SceneProperties Page="1"/><Text>INT. A - MALAM</Text></Paragraph>'));
    expect(out).toContain('<SceneProperties Page="1"/><Text>INT. A - MALAM</Text>');
  });
});

describe('P5: FDX run attributes through the clipboard', () => {
  it('are written to the DOM and read back', () => {
    const mark = schema.marks.fdx.create({ extra: JSON.stringify({ Font: 'Courier Final Draft' }) });
    const dom = schema.marks.fdx.spec.toDOM!(mark, true) as [string, Record<string, string>, number];
    expect(dom[1]['data-fdx-run']).toBe('{"Font":"Courier Final Draft"}');
    const rule = schema.marks.fdx.spec.parseDOM![0] as { getAttrs: (d: unknown) => unknown };
    const fake = (v: string) => ({ getAttribute: () => v });
    expect(rule.getAttrs(fake('{"Font":"Courier Final Draft"}'))).toEqual({ extra: '{"Font":"Courier Final Draft"}' });
    expect(rule.getAttrs(fake('{rusak'))).toEqual({ extra: '' });
  });
});

describe('P6: copying a dual dialogue', () => {
  it('makes a separate group, saved as two <DualDialogue>', () => {
    const { script } = parseFdx(fdx('<Paragraph><DualDialogue><Paragraph Type="Character"><Text>A</Text></Paragraph><Paragraph Type="Dialogue"><Text>1</Text></Paragraph><Paragraph Type="Character"><Text>B</Text></Paragraph><Paragraph Type="Dialogue"><Text>2</Text></Paragraph></DualDialogue></Paragraph>'));
    // Paste a copy of the four paragraphs (same ids, same group) right after the originals.
    const copy = script.paragraphs.map((p) => ({ ...p }));
    const doc = scriptToDoc({ ...script, paragraphs: [...script.paragraphs, ...copy] });
    let state = EditorState.create({ doc, schema, plugins: [uniqueIdsPlugin()] });
    state = state.apply(state.tr.insertText('x', 2).delete(2, 3));
    const paras = docToParagraphs(state.doc);
    expect(new Set(paras.map((p) => p.id)).size).toBe(8);
    expect(paras.map((p) => p.dualGroup)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
    expect(serializeFdx({ ...script, paragraphs: paras }).match(/<DualDialogue>/g)).toHaveLength(2);
  });

  it('never puts more than two speakers in one dual dialogue on save', () => {
    const ps = ['A', 'B', 'C'].flatMap((n) => [P('character', n), P('dialogue', 'x')]).map((p) => ({ ...p, dualGroup: 1 }));
    expect(serializeFdx({ title: 't', paragraphs: ps }).match(/<DualDialogue>/g)).toHaveLength(2);
  });
});

describe('P1: Unicode on the grid', () => {
  it('never cuts an emoji, accent or ZWJ sequence in half', () => {
    for (const ch of ['😀', 'é', 'é', '👩‍👩‍👧']) {
      const lines = wrap(`123456789${ch}abc`, 10);
      expect(lines[0].text).toBe(`123456789${ch}`);
      expect(lines.map((l) => l.text).join('')).toBe(`123456789${ch}abc`);
      for (const l of lines) expect(l.text).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
    }
    expect(cellCount('👩‍👩‍👧')).toBe(1);
  });
  it('wraps non-Latin dialogue by characters', () => {
    expect(wrap('こんにちは世界、元気ですか', 5).map((l) => l.text)).toEqual(['こんにちは', '世界、元気', 'ですか']);
  });
});

describe('P2: uppercase keeps offsets', () => {
  it('does not change length', () => {
    expect(upperKeepLength('Straße')).toBe('STRAßE');
    expect(upperKeepLength('jalan')).toBe('JALAN');
  });
  it('page-break offsets point into the original text', () => {
    const head = 'int. straße ' + 'x'.repeat(48);
    const paras = [...Array.from({ length: 20 }, () => P('action', 'Baris.')), P('scene', head)];
    const { pages } = paginate(paras);
    for (const page of pages) for (const l of real(page.lines)) {
      if (l.offset >= 0 && !l.synthetic) expect(paragraphText(paras[l.para]).length).toBeGreaterThanOrEqual(l.offset + l.text.length);
    }
  });
});

describe('Pagination edge cases from the reviews', () => {
  const fill = (n: number) => P('action', Array.from({ length: n }, (_, i) => `Baris ${String(i).padStart(2, '0')} ${'x'.repeat(50)}.`).join(' '));

  it('splits a quoted sentence only after the closing quote', () => {
    const t = 'Aku sudah bilang, "Jangan pergi." Tapi dia tetap pergi.';
    expect(sentenceStarts(t).map((i) => t.slice(i))).toEqual(['Tapi dia tetap pergi.']);
  });

  it('does not split "Aku tidak tahu..." before a lowercase continuation', () => {
    expect(sentenceStarts('Aku tidak tahu... mungkin dia masih di sana.')).toEqual([]);
  });

  it('moves a cue + parenthetical + one-sentence dialogue whole when it does not fit', () => {
    const long = 'Jangan bergerak sampai aku bilang boleh karena lantainya bisa runtuh kapan saja kalau kamu salah langkah';
    const { pages } = paginate([fill(50), P('character', 'BUDI'), P('parenthetical', '(berbisik)'), P('dialogue', long)]);
    expect(real(pages[1].lines)[0].text).toBe('BUDI');
    expect(real(pages[0].lines).some((l) => l.kind === 'more')).toBe(false);
  });

  it('cuts an action paragraph longer than a page with no sentence end, without losing text', () => {
    const word = 'kata ';
    const text = word.repeat(800).trim();
    const { pages } = paginate([P('action', text)]);
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(p.lines.length).toBeLessThanOrEqual(LINES_PER_PAGE);
    const printed = pages.flatMap((p) => real(p.lines).map((l) => l.text)).join(' ');
    expect(printed).toBe(text);
  });

  it('cuts dialogue longer than a page with no sentence end, keeping every line', () => {
    const text = 'aku '.repeat(700).trim();
    const { pages } = paginate([P('character', 'BUDI'), P('dialogue', text)]);
    const printed = pages.flatMap((p) => real(p.lines).filter((l) => l.kind === 'dialogue').map((l) => l.text)).join(' ');
    expect(printed).toBe(text);
    expect(MORE).toBe('(MORE)');
  });

  it('keeps empty paragraphs and explicit line breaks on the grid', () => {
    const { pages } = paginate([P('action', 'Satu\n\nDua'), P('action', '')]);
    expect(pages[0].lines.map((l) => (l ? l.text : null))).toEqual(['Satu', '', 'Dua', null, '']);
  });
});

describe('Second GPT review (v0.3)', () => {
  it('keeps the order of unknown children around and inside <DualDialogue>', () => {
    const out = roundTrip(fdx('<Paragraph Type="Action"><ExtraBefore/><DualDialogue><NoteBefore/><Paragraph Type="Character"><Text>ALICE</Text></Paragraph><NoteAfter/><Paragraph Type="Character"><Text>BOB</Text></Paragraph></DualDialogue><ExtraAfter/></Paragraph>'));
    expect(out).toMatch(/<ExtraBefore\/><DualDialogue><NoteBefore\/><Paragraph Type="Character"><Text>ALICE<\/Text><\/Paragraph><NoteAfter\/><Paragraph Type="Character"><Text>BOB<\/Text><\/Paragraph><\/DualDialogue><ExtraAfter\/>/);
  });

  it('never splits graphemes of other scripts (Devanagari, Thai, Hebrew, kana)', () => {
    for (const g of ['कि', 'กำ', 'שָׁ', 'か\u3099']) {
      const lines = wrap(`${g}X`, 1);
      expect(lines.map((l) => l.text)).toEqual([g, 'X']);
    }
  });

  it('keeps combining marks and ZWJ sequences together without Intl.Segmenter', () => {
    for (const g of ['e\u0301', 'कि', '👩‍👩‍👧', '👍🏽']) {
      expect(fallbackCellStarts(`${g}X`)).toEqual([0, g.length, g.length + 1]);
    }
  });

  it('continues a speech longer than a page with (MORE) and the cue on every page, from an empty page', () => {
    const { pages } = paginate([P('character', 'BUDI'), P('dialogue', 'aku '.repeat(1500).trim())]);
    expect(pages.length).toBeGreaterThan(2);
    pages.forEach((page, i) => {
      const lines = real(page.lines);
      if (i > 0) expect(lines[0].text).toBe(`BUDI${CONTD}`);
      if (i < pages.length - 1) expect(lines[lines.length - 1].text).toBe(MORE);
    });
  });

  it('does not end a sentence inside "U.S." or "S.H."', () => {
    const t = 'Dia bergabung dengan U.S. Army pada tahun itu. Ahmad, S.H. Datang. Mereka pergi.';
    expect(sentenceStarts(t).map((i) => t.slice(i, i + 7))).toEqual(['Ahmad, ', 'Mereka ']);
  });
});

describe('WriterDuet mode (inferred from the owner\'s two WriterDuet PDFs)', () => {
  const fill = (n: number) => P('action', Array.from({ length: n }, (_, i) => `Baris ${String(i).padStart(2, '0')} ${'x'.repeat(50)}.`).join(' '));
  const wd = { grid: 'writerduet' as const, more: '', contd: '', repeatCue: false };

  it('may leave a parenthetical at the bottom and repeats no cue when told not to', () => {
    const paras = [fill(50), P('character', 'OPA'), P('dialogue', 'Selamat malam.'), P('parenthetical', '(beat)'), P('dialogue', 'Tiga puluh dua tahun.')];
    const { pages } = paginate(paras, { print: wd });
    expect(real(pages[0].lines).slice(-1)[0].text).toBe('(beat)');
    expect(real(pages[1].lines)[0].text).toBe('Tiga puluh dua tahun.');
    // Final Draft convention: the parenthetical moves with its dialogue and the cue repeats.
    const fd = paginate(paras, { print: { more: '', contd: " (CONT'D)" } });
    expect(real(fd.pages[1].lines).map((l) => l.text).slice(0, 2)).toEqual(["OPA (CONT'D)", '(beat)']);
  });

  it('moves a speech whole rather than splitting its first dialogue paragraph', () => {
    const paras = [fill(50), P('character', 'NENEK'), P('dialogue', 'Jam di pojok itu nggak pernah bohong. Petunjuk yang baik harus jujur soal kapan dia dibuat.')];
    const { pages } = paginate(paras, { print: wd });
    expect(real(pages[1].lines)[0].text).toBe('NENEK');
    expect(real(pages[0].lines).slice(-1)[0].kind).toBe('action');
  });
});
