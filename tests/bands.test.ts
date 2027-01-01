// Header and footer: three texts per band, the same words in the editor and the PDF, and in and out of .fdx.

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { paginate } from '../src/layout/paginate';
import { bandOn, sameBands } from '../src/model/bands';
import { makeParagraph, type Script } from '../src/model/types';
import { layoutToPdf } from '../src/pdf/export';

const file = (hf: string) => `<?xml version="1.0" encoding="UTF-8"?><FinalDraft DocumentType="Script" Template="No" Version="4"><Content><Paragraph Type="Action"><Text>Halo.</Text></Paragraph></Content>${hf}</FinalDraft>`;
const HF = `<HeaderAndFooter FooterFirstPage="Yes" FooterVisible="Yes" HeaderFirstPage="No" HeaderVisible="Yes" StartingPage="1"><Header><Paragraph Alignment="Right" LeftIndent="1.25"><Text>Draf 2 </Text><DynamicLabel Font="Courier Final Draft" Type="Page #"/><Text>.</Text></Paragraph></Header><Footer><Paragraph Alignment="Left"><DynamicLabel Type="File Name"/><Text>\tRahasia\t</Text><DynamicLabel Type="Date"/></Paragraph></Footer></HeaderAndFooter>`;

describe('header and footer', () => {
  it('fills the fields and can leave the first page out', () => {
    const print = { headerLeft: '{title}', header: 'Hal {PAGE}', headerRight: '{DATE}', headerFirstPage: false };
    expect(bandOn(print, 'header', 0, {})).toBeNull();
    expect(bandOn(print, 'header', 4, { title: 'A $& B', date: '1 Jan' })).toEqual({ left: 'A $& B', center: 'Hal 5', right: '1 Jan' });
    expect(bandOn(print, 'footer', 4, {})).toBeNull();
    // A field that fills in to nothing (no title yet) prints nothing.
    expect(bandOn({ footer: '{TITLE}' }, 'footer', 1, { title: '' })).toBeNull();
  });

  it('reads them from .fdx without the page number, which Kinotura prints itself', () => {
    const p = parseFdx(file(HF)).script.print!;
    expect(p).toMatchObject({ headerRight: 'Draf 2', headerFirstPage: false, footerLeft: '{TITLE}', footer: 'Rahasia', footerRight: '{DATE}' });
    expect(p.footerFirstPage).toBeUndefined();
    expect(p.header).toBeUndefined();
    expect(parseFdx(file(HF.replace('HeaderVisible="Yes"', 'HeaderVisible="No"'))).script.print!.headerRight).toBeUndefined();
    // Only a page number, as in every new Final Draft script: nothing to take over.
    const plain = parseFdx(file('<HeaderAndFooter HeaderVisible="Yes" HeaderFirstPage="No"><Header><Paragraph Alignment="Right"><DynamicLabel Type="Page #"/><Text>.</Text></Paragraph></Header></HeaderAndFooter>')).script.print!;
    expect(plain ?? {}).toEqual({});
  });

  it('keeps the element of the file as it was until the writer changes the texts', () => {
    const { script } = parseFdx(file(HF));
    expect(serializeFdx(script)).toContain(HF);
    const changed: Script = { ...script, print: { ...script.print, headerRight: 'Draf 3 & 4', footer: '', bandsEdited: true } };
    const xml = serializeFdx(changed);
    expect(xml).toContain('StartingPage="1"');
    const again = parseFdx(xml).script.print!;
    expect(sameBands(again, changed.print!)).toBe(true);
  });

  it('a script made in Kinotura writes them, and reads them back', () => {
    const print = { headerLeft: '{TITLE}', headerRight: 'Draf 2', footer: 'Dicetak {DATE}', footerFirstPage: false };
    const s: Script = { title: 'x', paragraphs: [makeParagraph('action', 'Halo.')], print };
    expect(sameBands(parseFdx(serializeFdx(s)).script.print!, print)).toBe(true);
    expect(serializeFdx({ ...s, print: {} })).not.toContain('HeaderAndFooter');
  });

  it('the PDF has each text on every page, beside the page number', async () => {
    const ps = Array.from({ length: 80 }, (_, i) => makeParagraph('action', `Baris ${i}.`));
    const print = { headerLeft: '{TITLE}', header: 'Tengah', headerRight: 'Draf 2', footerLeft: 'Kaki', footerRight: 'hal {PAGE}', headerFirstPage: false };
    const f = join(tmpdir(), 'kinotura-bands.pdf');
    writeFileSync(f, await layoutToPdf(paginate(ps, { print }), { print, title: 'Judul' }));
    const text = (n: number) => execFileSync('pdftotext', ['-layout', '-f', String(n), '-l', String(n), f, '-']).toString();
    expect(text(1)).not.toContain('Judul');
    expect(text(1)).toMatch(/Kaki +hal 1/);
    expect(text(2)).toMatch(/Judul +Tengah +Draf 2 +2\./);
    expect(text(3)).toMatch(/Kaki +hal 3/);
  });
});
