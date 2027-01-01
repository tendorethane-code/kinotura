import { describe, expect, it } from 'vitest';
import { suggest, vocabulary } from '../src/editor/suggest';
import { makeParagraph, type ElementType } from '../src/model/types';

const doc = ([
  ['scene', 'INT. RUMAH NENEK — RUANG MAKAN — PAGI'],
  ['character', 'SASMITA'],
  ['character', 'SASMITA (O.S.)'],
  ['character', 'SARI'],
  ['character', 'NENEK REKSA'],
  ['scene', 'EXT. RUMAH NENEK — TERAS — SORE'],
  ['transition', 'POTONG KE:'],
] as [ElementType, string][]).map(([t, s]) => makeParagraph(t, s));
const vocab = vocabulary(doc);
const labels = (type: ElementType, text: string) => suggest(type, text, vocab).map((s) => s.label);

describe('vocabulary', () => {
  it('collects names by frequency, locations, times and the separator in use', () => {
    expect(vocab.characters).toEqual(['SASMITA', 'NENEK REKSA', 'SARI']);
    expect(vocab.locations).toEqual(['RUMAH NENEK — RUANG MAKAN', 'RUMAH NENEK — TERAS']);
    expect(vocab.times).toEqual(['PAGI', 'SORE']);
    expect(vocab.separator).toBe(' — ');
  });
});

describe('suggest', () => {
  it('completes character names and extensions', () => {
    expect(labels('character', 'SA')).toEqual(['SASMITA', 'SARI']);
    expect(labels('character', 'sas')).toEqual(['SASMITA']);
    expect(labels('character', 'SASMITA (V')).toEqual(['(V.O.)']);
    expect(suggest('character', 'SASMITA (V', vocab)[0]).toEqual({ label: '(V.O.)', from: 8, insert: '(V.O.)' });
  });

  it('completes scene heading prefix, location with the separator, then time', () => {
    expect(labels('scene', 'E')).toEqual(['EXT.', 'EKST.']);
    expect(suggest('scene', 'INT. RU', vocab)[0]).toEqual({ label: 'RUMAH NENEK — RUANG MAKAN', from: 5, insert: 'RUMAH NENEK — RUANG MAKAN — ' });
    expect(labels('scene', 'INT. DAPUR — S')).toEqual(['SORE', 'SIANG', 'SUBUH', 'SENJA']);
    expect(suggest('scene', 'INT. DAPUR — MA', vocab)[0]).toMatchObject({ label: 'MALAM', insert: 'MALAM', from: 13 });
  });

  it('completes transitions, Indonesian and English', () => {
    expect(labels('transition', 'P')).toEqual(['POTONG KE:']);
    expect(labels('transition', 'FADE')).toEqual(['FADE IN:', 'FADE OUT.', 'FADE TO BLACK.']);
  });

  it('suggests nothing for action and dialogue', () => {
    expect(labels('action', 'SA')).toEqual([]);
  });
});
