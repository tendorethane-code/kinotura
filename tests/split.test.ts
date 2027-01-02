// Split screen: who is speaking at the cursor, and notes on a character typed there.

import { describe, expect, it } from 'vitest';
import { withPerson } from '../src/model/people';
import type { ElementType, Paragraph } from '../src/model/types';
import { speakerAt } from '../src/split';

const ps = (...l: [ElementType, string][]): Paragraph[] => l.map(([type, text], i) => ({ id: String(i), type, runs: text ? [{ text }] : [] }));

describe('split screen', () => {
  it('finds the speaker from any line of the speech, and after it', () => {
    const s = ps(['scene', 'INT. A - DAY'], ['action', 'Rain.'], ['character', 'Ratih (V.O.)'], ['parenthetical', '(soft)'], ['dialogue', 'Hi.'], ['action', 'She waits.'], ['scene', 'INT. B - DAY'], ['action', 'Empty.']);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 99].map((i) => speakerAt(s, i))).toEqual(['', '', 'RATIH', 'RATIH', 'RATIH', 'RATIH', '', '', '']);
  });
  it('keeps the other notes of a character, and nothing empty', () => {
    const people = { RATIH: { want: 'Home', color: '#3f6fd1' }, BIMO: { notes: 'x' } };
    expect(withPerson(people, 'RATIH', { need: 'Rest' })).toEqual({ RATIH: { want: 'Home', color: '#3f6fd1', need: 'Rest' }, BIMO: { notes: 'x' } });
    expect(withPerson(people, 'BIMO', { notes: '' })).toEqual({ RATIH: people.RATIH });
    expect(withPerson({ BIMO: { notes: 'x' } }, 'BIMO', { notes: '' })).toBeUndefined();
    expect(people.RATIH).toEqual({ want: 'Home', color: '#3f6fd1' });
  });
});
