// Opening and writing other formats. What is written is also read by programs that are not ours (pandoc, LibreOffice).

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { writeDocx } from '../src/convert/docx';
import { writeHtml } from '../src/convert/html';
import { ConvertError, importFile, summaryOf } from '../src/convert/import';
import { elementOfStyle, readLines, type Raw } from '../src/convert/lines';
import { readPdfLines, type PdfDoc } from '../src/convert/pdftext';
import { writeRtf } from '../src/convert/rtf';
import { writeText } from '../src/convert/text';
import { parseFdx } from '../src/fdx/fdx';
import { paginate } from '../src/layout/paginate';
import { specsFor } from '../src/model/elements';
import { makeParagraph, paragraphText, type ElementType, type Paragraph, type Script } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';

const P = (type: ElementType, text: string, more: Partial<Paragraph> = {}): Paragraph => ({ ...makeParagraph(type, text), ...more });
const readPdf = async (b: Uint8Array) => {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await lib.getDocument({ data: b.slice(), verbosity: 0, fontExtraProperties: true }).promise;
  return readPdfLines(doc as unknown as PdfDoc);
};
const open = (name: string, data: Uint8Array | string) => importFile(name, typeof data === 'string' ? new TextEncoder().encode(data) : data, readPdf);
const show = (ps: Paragraph[]) => ps.map((p) => `${p.type}: ${paragraphText(p)}`);
const ALL = { title: true, sceneNumbers: false, pageNumbers: true };

const script = (): Script => ({
  title: 'Kopi & Hujan <1>',
  format: 'film',
  titlePage: { fields: { title: 'Kopi & Hujan <1>', credit: 'Ditulis oleh', author: 'Sari Dewi', contact: 'Jl. Melati 5' }, edited: true },
  paragraphs: [
    P('scene', 'INT. WARUNG KOPI - MALAM'),
    { ...P('action', ''), runs: [{ text: 'Hujan deras. ' }, { text: 'Ratih', bold: true }, { text: ' menunggu — “sendirian” ' }, { text: 'lagi', italic: true }, { text: '.' }] },
    P('character', 'RATIH'),
    P('parenthetical', '(pelan)'),
    P('dialogue', 'Kamu terlambat. Aku sudah memesan dua gelas kopi dan keduanya sekarang dingin, seperti biasa.'),
    P('character', 'BIMO (O.S.)'),
    P('dialogue', 'Maaf {ya} \\ 囍.'),
    P('character', 'RATIH', { dualGroup: 1 }),
    P('dialogue', 'Pergi.', { dualGroup: 1 }),
    P('character', 'BIMO', { dualGroup: 1 }),
    P('dialogue', 'Tunggu!', { dualGroup: 1 }),
    P('transition', 'CUT TO:'),
    P('scene', 'EXT. JALAN - MALAM', { extraAttrs: { StartsNewPage: 'Yes' } }),
    P('action', 'Kosong.'),
  ],
});
const body = (s: Script) => show(s.paragraphs);

describe('Word, RTF and web pages', () => {
  const s = script();
  const files: [string, Uint8Array | string][] = [
    ['a.docx', writeDocx(s, ALL)],
    ['a.rtf', writeRtf(s, ALL)],
    ['a.html', writeHtml(s, ALL)],
  ];
  for (const [name, data] of files) {
    it(`${name}: what is written comes back the same, without a review`, async () => {
      const got = await open(name, data);
      expect(body(got.script)).toEqual(body(s));
      expect(got.guesses).toBeUndefined();
      expect(got.script.paragraphs[1].runs.map((r) => [r.text, !!r.bold, !!r.italic])).toEqual(s.paragraphs[1].runs.map((r) => [r.text, !!r.bold, !!r.italic]));
      expect(got.script.titlePage?.lines?.filter((l) => l.text).map((l) => l.text)).toEqual(['KOPI & HUJAN <1>', 'Ditulis oleh', 'Sari Dewi', 'Jl. Melati 5']);
      if (name !== 'a.html') {
        const [a, b] = [got.script.paragraphs[7], got.script.paragraphs[9]];
        if (name === 'a.docx') expect([a.dualGroup, b.dualGroup]).toEqual([1, 1]);
        expect(got.script.paragraphs[12].extraAttrs?.StartsNewPage).toBe('Yes');
      }
    });
  }
  it('other programs read the same words in the same order', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kin-conv-'));
    const words = (t: string) => t.replace(/[“”]/g, '"').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const want = words(body(s).map((x) => x.replace(/^\w+: /, '')).join(' '));
    for (const [name, data] of files) {
      const f = join(dir, name);
      writeFileSync(f, data);
      const out = execFileSync('pandoc', ['-t', 'plain', '--wrap=none', f], { encoding: 'utf8' });
      expect(words(out), name).toContain(want.split(' RATIH Pergi')[0]);
      expect(words(out)).toMatch(/Pergi.*Tunggu.*CUT TO.*Kosong/);
    }
  });
  it('scene numbers go out in front of the heading and come back as numbers', async () => {
    for (const [name, data] of [['n.docx', writeDocx(s, { ...ALL, sceneNumbers: true })], ['n.rtf', writeRtf(s, { ...ALL, sceneNumbers: true })]] as const) {
      const got = (await open(name, data)).script;
      expect(got.paragraphs[0]).toMatchObject({ type: 'scene', extraAttrs: { Number: '1' } });
      expect(body(got)).toEqual(body(s));
      expect(got.print?.sceneNumbers).toBe(true);
    }
  });
  it('two columns', async () => {
    const av: Script = { title: 't', format: 'av', paragraphs: [P('video', 'Kebun.'), P('audio', 'MUSIK'), P('audio', 'VO: Pagi.'), P('video', 'Logo.'), P('audio', 'VO: Kopi.')] };
    for (const [name, data] of [['v.docx', writeDocx(av, ALL)], ['v.rtf', writeRtf(av, ALL)], ['v.html', writeHtml(av, ALL)]] as const) {
      const got = (await open(name, data)).script;
      expect(body(got), name).toEqual(body(av));
      expect(got.format).toBe('av');
    }
  });
});

// A longer script, made here, through paper and back.
const WORDS = 'hujan lampu jalan kursi pintu tangan suara malam kopi gelas meja jendela langkah payung sepeda kunci surat radio dapur halaman'.split(' ');
function long(n: number): Paragraph[] {
  let a = 7;
  const rnd = (k: number) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % k;
  };
  const say = (w: number) => {
    const t = Array.from({ length: w }, () => WORDS[rnd(WORDS.length)]).join(' ');
    return `${t[0].toUpperCase()}${t.slice(1)}.`;
  };
  const out: Paragraph[] = [];
  for (let i = 0; i < n; i++) {
    out.push(P('scene', `${rnd(2) ? 'INT' : 'EXT'}. ${WORDS[rnd(WORDS.length)].toUpperCase()} ${i} - ${rnd(2) ? 'MALAM' : 'SIANG'}`));
    out.push(P('action', `${say(12 + rnd(30))} ${say(8)}`));
    for (let k = 0; k < 3 + rnd(4); k++) {
      out.push(P('character', ['RATIH', 'BIMO', 'PAK DARMA', 'LINA'][(k + rnd(2)) % 4]));
      if (!rnd(4)) out.push(P('parenthetical', '(pelan)'));
      out.push(P('dialogue', `${say(4 + rnd(30))} ${say(6)}`));
      if (!rnd(3)) out.push(P('action', say(6 + rnd(10))));
    }
    if (!rnd(3)) out.push(P('transition', 'CUT TO:'));
  }
  return out;
}

describe('PDF', () => {
  it('a printed script comes back line by line: elements, page ends, numbers, cover', async () => {
    const ps = long(40);
    const s: Script = { title: 'Uji', format: 'film', paragraphs: ps, print: { sceneNumbers: true } };
    const layout = paginate(ps, { specs: specsFor(s), print: s.print });
    expect(layout.pages.length).toBeGreaterThan(15);
    const pdf = await layoutToPdf(layout, { print: s.print, title: 'Uji', titlePage: [...Array.from({ length: 18 }, () => ({ text: '', align: 'center' as const })), { text: 'JUDUL BESAR', align: 'center' }, { text: 'Sari Dewi', align: 'center' }] } as never);
    const got = await open('uji.pdf', pdf);
    expect(got.guesses!.length).toBe(got.script.paragraphs.length);
    const a = show(ps);
    const b = body(got.script);
    const bad = a.filter((x, i) => b[i] !== x).length;
    // Two neighbours that touch the end of a page can be told apart only by guessing; all else must be exact.
    expect(b.length).toBe(a.length);
    expect(bad).toBe(0);
    expect(got.script.paragraphs[0].extraAttrs?.Number).toBe('1');
    expect(got.script.titlePage?.lines?.filter((l) => l.text).map((l) => l.text)).toEqual(['JUDUL BESAR', 'Sari Dewi']);
    expect(summaryOf(got.guesses!).unsure).toBeLessThan(a.length * 0.02);
  });
  it('dual dialogue, bold, (MORE) and a protected PDF', async () => {
    const s = script();
    const pdf = await layoutToPdf(paginate(s.paragraphs, { specs: specsFor(s) }), { title: 't' });
    const got = (await open('d.pdf', pdf)).script;
    expect(got.paragraphs.slice(7, 11).map((p) => [p.type, paragraphText(p), p.dualGroup])).toEqual([['character', 'RATIH', 1], ['dialogue', 'Pergi.', 1], ['character', 'BIMO', 1], ['dialogue', 'Tunggu!', 1]]);
    expect(got.paragraphs[1].runs.some((r) => r.bold && r.text.includes('Ratih'))).toBe(true);
    const font = (f: string) => new Uint8Array(readFileSync(`node_modules/@fontsource/courier-prime/files/courier-prime-latin-${f}.woff`));
    const scriptFonts = { regular: font('400-normal'), bold: font('700-normal'), italic: font('400-italic'), boldItalic: font('700-italic') };
    // With the font the app itself prints in.
    const own = (await open('o.pdf', await layoutToPdf(paginate(s.paragraphs, { specs: specsFor(s) }), { title: 't', scriptFonts }))).script;
    expect(body(own).slice(0, 7)).toEqual(body(got).slice(0, 7));
    expect(own.paragraphs[1].runs.some((r) => r.bold && r.text.includes('Ratih'))).toBe(true);
    const locked = await layoutToPdf(paginate(long(4), { specs: specsFor(s) }), { title: 't', scriptFonts, security: 'protected' });
    await expect(open('p.pdf', locked)).rejects.toThrow(ConvertError);
  });
});

describe('text', () => {
  it('looks like the page, and is read again', async () => {
    const ps = long(12);
    const t = writeText({ title: 't', format: 'film', paragraphs: ps }, { title: false, sceneNumbers: true, pageNumbers: true });
    expect(t).toMatch(/\n {60}2\.\n/);
    const got = await open('a.txt', t);
    expect(got.guesses).toBeDefined();
    expect(body(got.script)).toEqual(show(ps));
  });
  it('text without a layout is still Fountain', async () => {
    const got = await open('a.txt', 'INT. RUMAH - MALAM\n\nHujan.\n\nRATIH\nHalo.\n');
    expect(body(got.script)).toEqual(['scene: INT. RUMAH - MALAM', 'action: Hujan.', 'character: RATIH', 'dialogue: Halo.']);
    expect(got.guesses).toBeUndefined();
  });
});

describe('scripts typed by hand in Word', () => {
  const r = (t: string, x = 1.5, more: Partial<Raw> = {}): Raw => ({ runs: t ? [{ text: t }] : [], x, ...more });
  const read = (raws: Raw[]) => readLines(raws, { printed: false });
  const kinds = (raws: Raw[]) => show(read(raws).map((g) => g.p));
  it('centred names, empty lines between', () => {
    const c = { align: 'center' as const };
    expect(kinds([r('INT. RUMAH - MALAM'), r(''), r('Hujan di luar.'), r(''), r('RATIH', 1.5, c), r('(pelan)', 1.5, c), r('Halo.', 1.5, c), r(''), r('Ia pergi.'), r(''), r('BIMO', 1.5, c), r('Ya.', 1.5, c), r(''), r('TAMAT', 1.5, c)])).toEqual(['scene: INT. RUMAH - MALAM', 'action: Hujan di luar.', 'character: RATIH', 'parenthetical: (pelan)', 'dialogue: Halo.', 'action: Ia pergi.', 'character: BIMO', 'dialogue: Ya.', 'action: TAMAT']);
  });
  it('no empty lines and no indents at all', () => {
    expect(kinds(['INT. RUMAH - MALAM', 'Hujan di luar.', 'RATIH', 'Halo.', 'Ia pergi ke dapur.', 'BIMO', '(pelan)', 'Ya.', 'RATIH', 'Apa?', 'EXT. JALAN - PAGI', 'Sepi.'].map((t) => r(t)))).toEqual(['scene: INT. RUMAH - MALAM', 'action: Hujan di luar.', 'character: RATIH', 'dialogue: Halo.', 'action: Ia pergi ke dapur.', 'character: BIMO', 'parenthetical: (pelan)', 'dialogue: Ya.', 'character: RATIH', 'dialogue: Apa?', 'scene: EXT. JALAN - PAGI', 'action: Sepi.']);
  });
  it('NAMA: kalimat on one line, and numbered headings', () => {
    const got = read(['1. INT. RUMAH - MALAM', '', 'RATIH: Halo.', 'BIMO : (pelan) Ya, aku di sini.', 'RATIH: Apa?', 'BIMO: Tidak.', '', 'CATATAN: ini bukan dialog.'].map((t) => r(t)));
    expect(show(got.map((g) => g.p))).toEqual(['scene: INT. RUMAH - MALAM', 'character: RATIH', 'dialogue: Halo.', 'character: BIMO', 'parenthetical: (pelan)', 'dialogue: Ya, aku di sini.', 'character: RATIH', 'dialogue: Apa?', 'character: BIMO', 'dialogue: Tidak.', 'action: CATATAN: ini bukan dialog.']);
    expect(got[0].p.extraAttrs?.Number).toBe('1');
  });
  it('style names of templates, also Indonesian ones', () => {
    expect(['Scene Heading', 'Screenplay Action', 'SP-Dialogue', 'Speech', 'Speaker', 'Judul Adegan', 'sceneheading', 'dialog', 'Heading 1', 'Normal', 'constructor'].map(elementOfStyle)).toEqual(['scene', 'action', 'dialogue', 'dialogue', 'character', 'scene', 'scene', 'dialogue', 'scene', undefined, undefined]);
  });
});

describe('other programs', () => {
  it('Fade In and OSF, old and new names of the same attribute', async () => {
    for (const k of ['basestylename', 'baseStyleName', 'basestyle']) {
      const xml = `<?xml version="1.0"?><document type="Open Screenplay Format document" version="40"><info title="Hujan" written_by="Sari"/><paragraphs><para number="7" synopsis="Bertemu"><style ${k}="Scene Heading"/><text>INT. RUMAH - MALAM</text></para><para note="Lebih tegang"><style ${k}="Action"/><text>Ia </text><text bold="1">lari</text><text>&lt;i&gt; cepat&lt;/i&gt;.</text></para><para><style ${k}="Character"/><text>RATIH</text></para><para><style ${k}="Parenthetical"/><text>pelan</text></para><para><style ${k}="Dialogue"/><text>Halo.</text></para><para><style ${k}="Character" dualdialogue="1"/><text>BIMO</text></para><para><style ${k}="Dialogue" dualdialogue="1"/><text>Ya.</text></para></paragraphs></document>`;
      for (const [name, data] of [['a.osf', strToU8(xml)], ['a.fadein', zipSync({ 'document.xml': strToU8(xml) })]] as const) {
        const { script: s } = await open(name, data);
        expect(body(s)).toEqual(['scene: INT. RUMAH - MALAM', 'action: Ia lari cepat.', 'character: RATIH', 'parenthetical: (pelan)', 'dialogue: Halo.', 'character: BIMO', 'dialogue: Ya.']);
        expect(s.paragraphs[0]).toMatchObject({ extraAttrs: { Number: '7' }, card: { summary: 'Bertemu' } });
        expect(s.paragraphs[1].runs).toEqual([{ text: 'Ia ' }, { text: 'lari', bold: true }, { text: ' cepat', italic: true }, { text: '.' }]);
        expect(s.paragraphs.map((p) => p.dualGroup)).toEqual([undefined, undefined, 1, 1, 1, 1, 1]);
        expect(s.comments?.[0]).toMatchObject({ para: s.paragraphs[1].id, text: 'Lebih tegang' });
        expect(s.titlePage?.fields).toMatchObject({ title: 'Hujan', author: 'Sari' });
      }
    }
  });
  it('Celtx and Highland', async () => {
    const html = '<html><head><title>x</title><style>p{}</style></head><body><p class="sceneheading">INT. RUMAH - MALAM</p><p class="action">Hujan &amp; angin.<br/></p><p class="character">RATIH</p><p class="parenthetical">(pelan)</p><p class="dialog">Halo.</p></body></html>';
    const c = await open('a.celtx', zipSync({ 'project.rdf': strToU8('<x/>'), 'script-ab12.html': strToU8(html), 'scratch-1.html': strToU8('<html><body><p>Catatan</p></body></html>') }));
    expect(body(c.script)).toEqual(['scene: INT. RUMAH - MALAM', 'action: Hujan & angin.', 'character: RATIH', 'parenthetical: (pelan)', 'dialogue: Halo.']);
    expect(c.guesses).toBeUndefined();
    const h = await open('a.highland', zipSync({ 'a.textbundle/info.json': strToU8('{}'), 'a.textbundle/text.md': strToU8('INT. RUMAH - MALAM\n\nHujan.\n') }));
    expect(body(h.script)).toEqual(['scene: INT. RUMAH - MALAM', 'action: Hujan.']);
  });
  it('a broken or unknown file says so and opens nothing', async () => {
    await expect(open('a.docx', new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]))).rejects.toThrow(ConvertError);
    await expect(open('a.zip', zipSync({ 'a.txt': strToU8('x') }))).rejects.toThrow(/belum mengenal/);
    await expect(open('a.doc', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]))).rejects.toThrow(/Word lama/);
    await expect(open('a.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0, 1]))).rejects.toThrow(ConvertError);
  });
  it('.fdx still goes the old way', async () => {
    const xml = readFileSync(join(__dirname, '../src/fdx/fdx.ts'), 'utf8') && '<?xml version="1.0"?><FinalDraft DocumentType="Script"><Content><Paragraph Type="Action"><Text>Hai.</Text></Paragraph></Content></FinalDraft>';
    const got = await open('a.fdx', xml);
    expect(got.inPlace).toBe(true);
    expect(got.script.paragraphs).toMatchObject(parseFdx(xml, 'a').script.paragraphs.map((p) => ({ type: p.type, runs: p.runs })));
  });
});
