import { describe, expect, it } from 'vitest';
import { dayKey, goalDone, lastDays, logWriting, streak } from '../src/model/writing';
import type { WritingLog } from '../src/model/types';

const at = (d: number, h = 12) => new Date(2027, 0, d, h).getTime();

describe('writing log', () => {
  it('counts typed words and minutes; cutting takes nothing away, a pasted page is not writing', () => {
    let l: WritingLog | undefined;
    l = logWriting(l, at(1), 5, true);
    l = logWriting(l, at(1), -200, false);
    l = logWriting(l, at(1), 900, false);
    l = logWriting(l, at(1), 7, true);
    expect(l).toEqual({ days: { '2027-01-01': { w: 12, m: 2 } } });
    expect(logWriting(undefined, at(1), 0, false)).toBeUndefined();
  });
  it('a day ends at local midnight, and the goal is kept', () => {
    const l = logWriting(logWriting({ days: {}, goal: { unit: 'words', amount: 10 } }, at(1, 23), 4, true), at(2, 0), 6, true)!;
    expect(l.days).toEqual({ '2027-01-01': { w: 4, m: 1 }, '2027-01-02': { w: 6, m: 1 } });
    expect(goalDone(l, l.days['2027-01-02'])).toBe(0.6);
    expect(goalDone(l, { w: 99, m: 0 })).toBe(1);
  });
  it('the last days, over a month border, gaps included; the streak', () => {
    const l: WritingLog = { days: { [dayKey(at(1))]: { w: 5, m: 1 }, [dayKey(new Date(2026, 11, 31, 12).getTime())]: { w: 3, m: 1 }, [dayKey(new Date(2026, 11, 29, 12).getTime())]: { w: 9, m: 1 } } };
    expect(lastDays(l, at(2), 4).map((d) => d.w)).toEqual([0, 3, 5, 0]);
    expect(streak(l, at(1))).toBe(2);
    expect(streak(l, at(2))).toBe(2); // today still open
    expect(streak(l, at(3))).toBe(0);
  });
});
