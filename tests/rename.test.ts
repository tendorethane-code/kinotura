import { EditorState } from 'prosemirror-state';
import { history, undo } from 'prosemirror-history';
import { describe, expect, it } from 'vitest';
import { findName, likeCase, renameCharacter, speakingNames } from '../src/editor/rename';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { makeParagraph, paragraphText, type ElementType, type Paragraph } from '../src/model/types';

const state = (...rows: ([ElementType, string] | Paragraph)[]) =>
  EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: rows.map((r) => (Array.isArray(r) ? makeParagraph(r[0], r[1]) : r)) }), plugins: [history()] });
const texts = (s: EditorState) => docToParagraphs(s.doc).map(paragraphText);
const rename = (s: EditorState, a: string, b: string, o = { mentions: true, headings: true }) => {
  const tr = renameCharacter(s, a, b, o);
  return tr ? s.apply(tr) : s;
};

describe('rename a character', () => {
  const s = state(
    ['scene', 'INT. RUMAH RATIH - MALAM'],
    ['action', 'RATIH duduk. Ratih melamun, Ratihnya diam. (Ratih?)'],
    ['character', "RATIH (V.O.) (CONT'D)"],
    ['dialogue', 'Namaku Ratih, bukan Ratiha.'],
    ['character', 'Ratih'],
    ['dialogue', 'Ya.'],
    ['character', 'RATIH & BUDI'],
    ['dialogue', 'Bareng.'],
  );

  it('changes cues with their extension kept, and mentions in the case they stood in', () => {
    expect(texts(rename(s, 'ratih', 'sari dewi'))).toEqual([
      'INT. RUMAH SARI DEWI - MALAM',
      'SARI DEWI duduk. Sari Dewi melamun, Ratihnya diam. (Sari Dewi?)',
      "SARI DEWI (V.O.) (CONT'D)",
      'Namaku Sari Dewi, bukan Ratiha.',
      'Sari Dewi',
      'Ya.',
      'SARI DEWI & BUDI',
      'Bareng.',
    ]);
  });

  it('only cues when mentions are switched off', () => {
    const t = texts(rename(s, 'RATIH', 'SARI', { mentions: false, headings: false }));
    expect(t[0]).toContain('RATIH');
    expect(t[1]).toContain('Ratih melamun');
    expect(t[2]).toBe("SARI (V.O.) (CONT'D)");
  });

  it('is one undo step', () => {
    let st = rename(s, 'RATIH', 'SARI');
    undo(st, (tr) => (st = st.apply(tr)));
    expect(st.doc.eq(s.doc)).toBe(true);
  });

  it('leaves other people alone whose name contains it', () => {
    const o = state(['character', 'BUDI'], ['dialogue', 'Pak Budi datang, Budi pergi.'], ['character', 'PAK BUDI'], ['dialogue', 'x'], ['character', 'PELAYAN'], ['dialogue', 'Pelayan 2 mana?'], ['character', 'PELAYAN 2'], ['dialogue', 'x']);
    expect(texts(rename(o, 'BUDI', 'TONO')).slice(0, 3)).toEqual(['TONO', 'Pak Budi datang, Tono pergi.', 'PAK BUDI']);
    const p = texts(rename(o, 'PELAYAN', 'SARI'));
    expect(p.slice(4, 7)).toEqual(['SARI', 'Pelayan 2 mana?', 'PELAYAN 2']);
  });

  it('a common word in small letters is not the person, and is counted', () => {
    const o = state(['character', 'BUNGA'], ['dialogue', 'Aku petik bunga, kata Bunga.']);
    expect(findName(o.doc, 'BUNGA')).toMatchObject({ lowercase: 1, mentions: [{}] });
    expect(texts(rename(o, 'BUNGA', 'MAWAR'))[1]).toBe('Aku petik bunga, kata Mawar.');
  });

  it('works across styled text and special characters in names', () => {
    const p: Paragraph = { id: 'x', type: 'action', runs: [{ text: 'Lalu ' }, { text: 'Ra', bold: true }, { text: 'tih pergi.' }] };
    const out = docToParagraphs(rename(state(['character', 'RATIH'], ['dialogue', 'x'], p), 'RATIH', 'SARI').doc)[2];
    expect(out.runs).toEqual([{ text: 'Lalu ' }, { text: 'Sari', bold: true }, { text: ' pergi.' }]);
    const q = state(['character', 'DR. X+Y (1)'], ['dialogue', 'Dr. X+Y!']);
    expect(texts(rename(q, 'DR. X+Y', 'NINA'))).toEqual(['NINA (1)', 'Nina!']);
  });

  it('keeps capitals the writer chose, and does nothing for an empty or equal name', () => {
    expect(likeCase('Budi', 'McDonald')).toBe('McDonald');
    expect(likeCase('BUDI', 'McDonald')).toBe('MCDONALD');
    expect(likeCase('Budi', "de'angelo")).toBe("De'Angelo");
    expect(renameCharacter(s, 'RATIH', '  ', { mentions: true, headings: true })).toBeNull();
    expect(renameCharacter(s, 'RATIH', 'ratih', { mentions: true, headings: true })).toBeNull();
  });

  it('lists who speaks', () => {
    expect(speakingNames(s.doc)).toEqual([{ name: 'RATIH', cues: 2 }, { name: 'RATIH & BUDI', cues: 1 }]);
  });
});
