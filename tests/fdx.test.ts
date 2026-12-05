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
    expect(lyrics.rawType).toBe('Lyrics');
    expect(lyrics.extraAttrs).toEqual({ Alignment: 'Center' });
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
    expect(out).toContain('<Paragraph Type="Lyrics" Alignment="Center">');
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

  it('escapes XML special characters', () => {
    const script: Script = { title: 'x', paragraphs: [makeParagraph('action', 'Tom & Jerry <3 "kutip"')] };
    expect(paragraphText(parseFdx(serializeFdx(script)).script.paragraphs[0])).toBe('Tom & Jerry <3 "kutip"');
  });
});
