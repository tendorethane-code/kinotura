// Notes that come with a .fdx are readable as comments, and stay in the file as they were.
import { describe, expect, it } from 'vitest';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { astray } from '../src/model/anchor';
import { paragraphText } from '../src/model/types';

const note = (id: string, text: string, attrs = '') => `<ScriptNote ID="${id}"${attrs}><Paragraph><Text Font="Courier Final Draft">${text}</Text></Paragraph></ScriptNote>`;
const fdx = (body: string) => `<?xml version="1.0" encoding="UTF-8" standalone="no" ?><FinalDraft DocumentType="Script" Template="No" Version="5"><Content>${body}</Content></FinalDraft>`;

describe('ScriptNote in .fdx', () => {
  const xml = fdx(
    `<Paragraph Type="Scene Heading">${note('1', 'Ganti lokasi?', ' WriterName="Dewi" DateTime="2026-12-01T10:00:00"')}<Text>INT. DAPUR - PAGI</Text></Paragraph>` +
      `<Paragraph Type="Action">${note('2', 'Satu')}<Text>Air mendidih.</Text>${note('3', 'Dua &amp; tiga')}</Paragraph>` +
      `<Paragraph><DualDialogue><Paragraph Type="Character"><Text>RATIH</Text></Paragraph><Paragraph Type="Dialogue">${note('4', 'Terlalu lembut')}<Text>Sudah.</Text></Paragraph><Paragraph Type="Character"><Text>BIMO</Text></Paragraph><Paragraph Type="Dialogue"><Text>Belum.</Text></Paragraph></DualDialogue></Paragraph>` +
      `<Paragraph Type="Action">${note('5', '  ')}<Text>Gelap.</Text></Paragraph>`,
  );
  it('becomes a comment on its paragraph', () => {
    const { script, warnings } = parseFdx(xml);
    const on = (script.comments ?? []).map((c) => [c.text, paragraphText(script.paragraphs.find((p) => p.id === c.para)!)]);
    expect(on).toEqual([['Ganti lokasi?', 'INT. DAPUR - PAGI'], ['Satu', 'Air mendidih.'], ['Dua & tiga', 'Air mendidih.'], ['Terlalu lembut', 'Sudah.']]);
    expect(script.comments![0].author).toBe('Dewi');
    expect(new Date(script.comments![0].at).getFullYear()).toBe(2026);
    expect(warnings.join()).toContain('4 komentar');
  });
  it('is never part of the text, and is written back untouched, whatever happens to the comment', () => {
    const { script } = parseFdx(xml);
    expect(script.paragraphs.map(paragraphText).join('|')).toBe('INT. DAPUR - PAGI|Air mendidih.|RATIH|Sudah.|BIMO|Belum.|Gelap.');
    const count = (s: string) => (s.match(/<ScriptNote /g) ?? []).length;
    const out = serializeFdx({ ...script, comments: undefined });
    expect(count(out)).toBe(5);
    expect(parseFdx(out).script.comments?.map((c) => c.text)).toEqual(script.comments!.map((c) => c.text));
  });
  it('a script without notes has no comments', () => {
    expect(parseFdx(fdx('<Paragraph Type="Action"><Text>Sepi.</Text></Paragraph>')).script.comments).toBeUndefined();
  });
});

describe('comments whose words moved', () => {
  it('are counted, open ones only', () => {
    const text: Record<string, string> = { a: 'Ratih menutup pintu dapur.', b: 'Hujan.' };
    const c = (para: string, quote?: string, done?: boolean) => ({ para, quote, done });
    expect(astray([c('a'), c('a', 'pintu dapur'), c('b', 'pintu dapur'), c('z'), c('z', 'x', true)], (id) => text[id])).toBe(2);
  });
});
