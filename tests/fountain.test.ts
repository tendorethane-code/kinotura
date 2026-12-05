import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { parseEmphasis, parseFountain, serializeFountain } from '../src/fountain/fountain';
import { paragraphText, type Script } from '../src/model/types';

const src = readFileSync(new URL('./fixtures/contoh.fountain', import.meta.url), 'utf8');
const semantic = (s: Script) => s.paragraphs.map((p) => ({ type: p.type, text: paragraphText(p), dual: p.dualGroup, attrs: p.extraAttrs }));

describe('parseFountain', () => {
  const { script } = parseFountain(src);

  it('reads the title page, Indonesian keys included', () => {
    expect(script.title).toBe('KOPI DINGIN');
    expect(script.titlePage?.fields).toEqual({
      title: 'KOPI DINGIN',
      credit: 'ditulis oleh',
      author: 'Penulis Contoh',
      contact: 'contoh@contoh.id\n0812-0000-0000',
    });
  });

  it('reads every element', () => {
    expect(script.paragraphs.map((p) => `${p.type}: ${paragraphText(p)}`)).toEqual([
      'action: PROLOG',
      'scene: INT. WARUNG KOPI — PAGI',
      'action: Hujan. Sari duduk dengan dua gelas kopi.\nSatu sudah dingin.',
      'character: SARI',
      'parenthetical: (pelan)',
      'dialogue: Kamu telat lagi.',
      'character: BAYU (O.S.)',
      'dialogue: Macet!',
      'character: DINA',
      'dialogue: Macet juga!',
      'shot: INSERT — JAM DINDING',
      'action: Pukul 9:15.',
      'scene: KEMBALI KE ADEGAN — INT. WARUNG KOPI',
      'action: Sari menghela napas.',
      'transition: POTONG KE:',
      'scene: KILAS BALIK — RUMAH SARI',
      'action: PINTU TERBUKA.',
      'lyrics: Lagu dari radio tetangga',
      'transition: LAYAR GELAP.',
    ]);
  });

  it('keeps centring, scene numbers, page breaks, emphasis and dual dialogue', () => {
    const p = script.paragraphs;
    expect(p[0].extraAttrs).toEqual({ Alignment: 'Center' });
    expect(p[0].runs).toEqual([{ text: 'PROLOG', bold: true, italic: true }]);
    expect(p[1].extraAttrs).toEqual({ Number: '3A' });
    expect(p[2].runs.filter((r) => r.italic || r.bold)).toEqual([{ text: 'dua', italic: true }, { text: 'dingin', bold: true }]);
    expect(p.slice(6, 10).map((x) => x.dualGroup)).toEqual([1, 1, 1, 1]);
    expect(p[15].extraAttrs).toEqual({ StartsNewPage: 'Yes' });
  });
});

describe('serializeFountain', () => {
  it('round-trips', () => {
    const first = parseFountain(src).script;
    const again = parseFountain(serializeFountain(first)).script;
    expect(semantic(again)).toEqual(semantic(first));
    expect(again.titlePage?.fields).toEqual(first.titlePage?.fields);
  });

  it('converts Fountain → FDX → Fountain without losing elements', () => {
    const fromFountain = parseFountain(src).script;
    const viaFdx = parseFdx(serializeFdx(fromFountain)).script;
    expect(semantic(viaFdx).map(({ type, text }) => ({ type, text }))).toEqual(semantic(fromFountain).map(({ type, text }) => ({ type, text: type === 'scene' || type === 'shot' || type === 'transition' || type === 'character' ? text.toUpperCase() : text })));
  });

  it('escapes emphasis characters', () => {
    expect(parseEmphasis('a \\*b\\* _c_')).toEqual([{ text: 'a *b* ' }, { text: 'c', underline: true }]);
  });
});
