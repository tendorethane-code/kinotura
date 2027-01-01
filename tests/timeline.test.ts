// Chronology worked out from headings, corrected by the writer, and never mixing up periods.

import { describe, expect, it } from 'vitest';
import { PAST, addEra, dropEra, groupDays, moveEra, renameEra, setSceneTime, timeScenes } from '../src/model/timeline';
import { makeParagraph, type Timeline } from '../src/model/types';

const mk = (...heads: string[]) => heads.flatMap((h, i) => [{ ...makeParagraph('scene', h), id: `s${i}` }, makeParagraph('action', 'Aksi.')]);
const days = (heads: string[], t?: Timeline) => timeScenes(mk(...heads), t).map((s) => `${s.era === 'now' ? '' : `${s.era || 'mimpi'}:`}${s.day}`).join(' ');

describe('days from headings', () => {
  it('a new day begins when the clock goes back', () => {
    expect(days(['INT. A - PAGI', 'INT. B - SIANG', 'INT. C - MALAM', 'INT. D - PAGI', 'EXT. E - NIGHT', 'EXT. F - DAY'])).toBe('1 1 1 2 2 3');
  });
  it('small hours belong to the night before; the morning after is the next day', () => {
    expect(days(['INT. A - MALAM', 'INT. B - DINI HARI', 'INT. C - SUBUH', 'INT. D - PAGI'])).toBe('1 1 2 2');
  });
  it('words for passed time count', () => {
    expect(days(['INT. A - MALAM', 'INT. B - MALAM - 3 HARI KEMUDIAN', 'INT. C - KEESOKAN HARINYA', 'INT. D - PAGI, DUA MINGGU KEMUDIAN', 'INT. E - SEBULAN KEMUDIAN', 'INT. F - ONE YEAR LATER'])).toBe('1 4 5 19 49 414');
  });
  it('a scene without a time, CONTINUOUS and LATER stay on the same day', () => {
    expect(days(['INT. A - MALAM', 'INT. B', 'INT. C - CONTINUOUS', 'INT. D - BEBERAPA SAAT KEMUDIAN', 'INT. E - LATER', 'INT. F - MALAM'])).toBe('1 1 1 1 1 1');
  });
  it('a place with a word of time in its name is not a time', () => {
    expect(days(['INT. PASAR MALAM - SIANG', 'INT. WARUNG PAGI SORE - MALAM', 'EXT. HOTEL PAGI - MALAM'])).toBe('1 1 1');
  });
  it('flashbacks and dreams do not move the present', () => {
    expect(days(['INT. A - MALAM', 'INT. B - PAGI (FLASHBACK)', 'INT. C - MALAM (KILAS BALIK)', 'INT. D - MALAM', 'INT. MIMPI RATIH - SIANG', 'INT. E - PAGI'])).toBe('1 past:1 past:1 1 mimpi:0 2');
    expect(days(['INT. A - MALAM', 'INT. A - MALAM (END FLASHBACK)'])).toBe('1 1');
  });
});

describe('corrections', () => {
  const heads = ['INT. A - PAGI', 'INT. B - MALAM', 'INT. C - PAGI', 'INT. D - SIANG', 'INT. E - PAGI'];
  it('carry on to the scenes after it, and can be taken back', () => {
    const t = setSceneTime(undefined, 's2', { day: 10 });
    expect(days(heads, t)).toBe('1 1 10 10 11');
    expect(setSceneTime(t, 's2', { day: undefined })).toBeUndefined();
  });
  it('a scene set to another period: both clocks go on by themselves', () => {
    let t: Timeline | undefined = addEra(undefined, [], { id: 'kecil', name: '1998' }, true);
    t = setSceneTime(t, 's1', { era: 'kecil' });
    t = setSceneTime(t, 's3', { era: 'kecil' });
    // 1998: malam, then siang = its second day. The present: pagi, pagi, pagi.
    expect(days(heads, t)).toBe('1 kecil:1 1 kecil:2 1');
    const list = timeScenes(mk(...heads), t);
    expect(list.map((s) => s.order)).toEqual([2, 0, 3, 1, 4]);
    expect(groupDays(list, true).map((g) => [g.era, g.day, g.scenes])).toEqual([['kecil', 1, [1]], ['kecil', 2, [3]], ['now', 1, [0, 2, 4]]]);
    expect(groupDays(list, false)).toHaveLength(5);
    t = moveEra(t, list, 'kecil', 1);
    expect(timeScenes(mk(...heads), t).map((s) => s.order)).toEqual([0, 3, 1, 4, 2]);
    expect(renameEra(t, list, 'kecil', 'Masa kecil').eras!.map((e) => e.name)).toEqual(['Sekarang', 'Masa kecil']);
    expect(days(heads, dropEra(t, 'kecil'))).toBe('1 1 2 2 3');
  });
  it('says when the story does not fit together', () => {
    const t = { scenes: { s1: { day: 5 }, s2: { day: 2 }, s3: { day: 2 } } };
    const list = timeScenes(mk('INT. A - PAGI', 'INT. B - MALAM', 'INT. C - MALAM', 'INT. D - PAGI'), t);
    expect(list.map((s) => !!s.issue)).toEqual([false, false, true, true]);
    const c = timeScenes(mk('INT. A - MALAM', 'INT. B - CONTINUOUS'), { scenes: { s1: { day: 3 } } });
    expect(c[1].issue).toContain('menyambung');
    // Worked out by itself, nothing can be wrong.
    expect(timeScenes(mk(...heads), undefined).some((s) => s.issue)).toBe(false);
  });
  it('a period that no longer exists falls back to what the heading says', () => {
    expect(days(['INT. A - PAGI (FLASHBACK)', 'INT. B - PAGI'], { scenes: { s0: { era: 'hilang' }, s1: { era: 'hilang' } } })).toBe(`${PAST}:1 1`);
  });
  it('every scene has a place in the story order, whatever the corrections', () => {
    let seed = 5;
    const r = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let round = 0; round < 200; round++) {
      const hs = Array.from({ length: 12 }, () => `INT. X - ${['PAGI', 'SIANG', 'MALAM', 'CONTINUOUS', 'MALAM (FLASHBACK)', 'DREAM'][r(6)]}`);
      let t: Timeline | undefined = { eras: [{ id: 'e', name: 'e' }] };
      for (let k = 0; k < 4; k++) t = setSceneTime(t, `s${r(12)}`, r(2) ? { day: r(9) - 2 } : { era: ['e', 'now', ''][r(3)] });
      const list = timeScenes(mk(...hs), t);
      const orders = list.filter((s) => s.era).map((s) => s.order).sort((a, b) => a - b);
      expect(orders).toEqual(orders.map((_, i) => i));
      expect(groupDays(list, true).flatMap((g) => g.scenes).sort((a, b) => a - b)).toEqual(list.map((_, i) => i));
    }
  });
});
