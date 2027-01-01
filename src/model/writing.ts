// How the writing goes: words and minutes per day, and the goal for a day. Kept with the script, so it travels in the
// .kinotura file; nothing of it reaches .fdx or the PDF.

import type { WritingLog } from './types';

/** Local calendar day, YYYY-MM-DD. */
export const dayKey = (t: number): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Add what happened since the last save. `words` = written (src/editor/typed.ts: cutting does not take away from the
 * day's work, and a paste is not counted); `newMinute` = the first change to the text, of any kind, in this minute.
 */
export function logWriting(log: WritingLog | undefined, at: number, words: number, newMinute: boolean): WritingLog | undefined {
  if (!words && !newMinute) return log;
  const k = dayKey(at);
  const days = { ...log?.days };
  const d = days[k] ?? { w: 0, m: 0 };
  days[k] = { w: d.w + words, m: d.m + (newMinute ? 1 : 0) };
  return { ...log, days };
}

export interface DayStat {
  day: string;
  w: number;
  m: number;
}
/** The last `n` days up to `today`, days without writing included. */
export function lastDays(log: WritingLog | undefined, today: number, n: number): DayStat[] {
  const d = new Date(today);
  return Array.from({ length: n }, (_, i) => {
    const day = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (n - 1 - i), 12).getTime());
    const x = log?.days?.[day];
    return { day, w: x?.w ?? 0, m: x?.m ?? 0 };
  });
}

/** Days in a row with writing, ending today or (when nothing is written yet today) yesterday. */
export function streak(log: WritingLog | undefined, today: number): number {
  const d = new Date(today);
  let n = 0;
  for (let i = 0; i < 3660; i++) {
    const x = log?.days?.[dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12).getTime())];
    if (x && (x.w > 0 || x.m > 0)) n++;
    else if (i > 0) break;
  }
  return n;
}

export const goalDone = (log: WritingLog | undefined, d: { w: number; m: number }): number => (log?.goal ? Math.min(1, (log.goal.unit === 'words' ? d.w : d.m) / log.goal.amount) : 0);
