import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FdxError, parseFdx, serializeFdx } from '../src/fdx/fdx';
import { makeParagraph, paragraphText, type Script } from '../src/model/types';

const xml = readFileSync(new URL('./fixtures/contoh.fdx', import.meta.url), 'utf8');

/** Semantic view of a script: everything except the generated ids. */
function semantic(s: Script) {
  return s.paragraphs.map(({ id: _id, ...rest }) => rest);
}

describe('parseFdx', () => {
  const { script, warnings } = parseFdx(xml, 'Ruang Redaksi');

  it('reads element types and text', () => {
    expect(warnings).toEqual([]);
    expect(script.paragraphs.map((p) => p.type)).toEqual([
      'scene', 'action', 'character', 'parenthetical', 'dialogue', 'general',
      'character', 'dialogue', 'character', 'dialogue', 'transition',
    ]);
    expect(paragraphText(script.paragraphs[1])).toBe('Layar komputer menyala. DINA (30) menatap draf yang penuh coretan.');
  });

  it('reads styled runs and keeps attributes it does not interpret', () => {
    const action = script.paragraphs[1];
    expect(action.runs[1]).toEqual({ text: 'DINA', bold: true, underline: true });
    const dialogue = script.paragraphs[4];
    expect(dialogue.runs[0]).toEqual({
      text: 'Ini bukan cerita yang sama.',
      italic: true,
      extra: { Font: 'Courier Final Draft', Style: 'AllCaps' },
    });
  });

  it('keeps unknown paragraph types, attributes and child elements', () => {
    const scene = script.paragraphs[0];
    expect(scene.extraAttrs).toEqual({ Number: '1' });
    expect(scene.extraXml?.[0]).toContain('<SceneProperties');
    const lyrics = script.paragraphs[5];
    expect(lyrics.rawType).toBe('Catatan Kamera');
    expect(lyrics.extraAttrs).toEqual({ Alignment: 'Center' });
  });

  it('reads element settings, (MORE)/(CONT\'D) settings and the title page', () => {
    expect(script.elementOverrides?.scene).toMatchObject({ spaceBefore: 2, uppercase: true, underline: true, left: 1.5, right: 7.5 });
    expect(script.elementOverrides?.action).toMatchObject({ spaceBefore: 1, uppercase: false });
    expect(script.print).toEqual({ more: '', contd: " (CONT'D)", autoContd: true, repeatCue: true });
    expect(script.titlePage?.lines?.[0]).toMatchObject({ text: 'RUANG REDAKSI', align: 'center' });
  });

  it('marks dual dialogue', () => {
    expect(script.paragraphs.slice(6, 10).map((p) => p.dualGroup)).toEqual([1, 1, 1, 1]);
  });

  it('rejects files that are not FDX', () => {
    expect(() => parseFdx('<html><body/></html>')).toThrow(FdxError);
    expect(() => parseFdx('<FinalDraft><Content>')).toThrow(FdxError);
  });
});

describe('serializeFdx', () => {
  it('round-trips without losing content', () => {
    const first = parseFdx(xml).script;
    const again = parseFdx(serializeFdx(first)).script;
    expect(semantic(again)).toEqual(semantic(first));
  });

  it('keeps everything outside <Content> (title page, settings, SmartType)', () => {
    const out = serializeFdx(parseFdx(xml).script);
    expect(out.startsWith('<?xml')).toBe(true);
    expect(out).toContain('<TitlePage>');
    expect(out).toContain('RUANG REDAKSI');
    expect(out).toContain('<ElementSettings Type="Action">');
    expect(out).toContain('<Character>DINA</Character>');
    expect(out).toContain('<Paragraph Type="Catatan Kamera" Alignment="Center">');
    expect(out).toContain('<DualDialogue>');
  });

  it('writes a new script and uppercases cue-type elements', () => {
    const script: Script = {
      title: 'Baru',
      paragraphs: [makeParagraph('scene', 'int. dapur - pagi'), makeParagraph('action', 'Air mendidih.'), makeParagraph('character', 'ibu')],
    };
    const out = serializeFdx(script);
    const back = parseFdx(out).script;
    expect(back.paragraphs.map(paragraphText)).toEqual(['INT. DAPUR - PAGI', 'Air mendidih.', 'IBU']);
    expect(back.paragraphs.map((p) => p.type)).toEqual(['scene', 'action', 'character']);
  });

  it('writes element settings for a new script and reads them back', () => {
    const script: Script = { title: 'Sitkom', format: 'sitkom', paragraphs: [makeParagraph('scene', 'INT. DAPUR - PAGI'), makeParagraph('dialogue', 'Halo.')] };
    const back = parseFdx(serializeFdx(script)).script;
    expect(back.elementOverrides?.dialogue).toMatchObject({ spacing: 2, right: 6 });
    expect(back.elementOverrides?.scene).toMatchObject({ underline: true, startsNewPage: true });
    expect(back.print).toEqual({ more: '(MORE)', contd: " (CONT'D)", autoContd: true, repeatCue: true });
  });

  it('writes and reads A4 paper', () => {
    const script: Script = { title: 'A4', print: { pageSize: 'a4' }, paragraphs: [makeParagraph('action', 'x')] };
    expect(parseFdx(serializeFdx(script)).script.print?.pageSize).toBe('a4');
  });

  it('regenerates the title page when it was edited in Kinotura', () => {
    const first = parseFdx(xml).script;
    first.titlePage = { fields: { title: 'Judul Baru', author: 'Penulis Uji' }, edited: true };
    const out = serializeFdx(first);
    expect(out.match(/<TitlePage>/g)).toHaveLength(1);
    expect(out).toContain('JUDUL BARU');
    expect(out).not.toContain('RUANG REDAKSI</Text>');
    expect(parseFdx(out).script.titlePage?.lines?.some((l) => l.text === 'Penulis Uji')).toBe(true);
  });

  it('escapes XML special characters', () => {
    const script: Script = { title: 'x', paragraphs: [makeParagraph('action', 'Tom & Jerry <3 "kutip"')] };
    expect(paragraphText(parseFdx(serializeFdx(script)).script.paragraphs[0])).toBe('Tom & Jerry <3 "kutip"');
  });
});
