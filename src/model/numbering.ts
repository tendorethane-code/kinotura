// Numbers of a script in production: once scenes or pages are locked their numbers never change, and what is added gets
// a letter. 12 then 12A, 12B; a page that runs over after a locked 10A becomes 10AA (Final Draft's guide, 1.13.9);
// something put between 12 and a locked 12A becomes A12A.

const PARTS = /^([A-Z]*)(\d+)([A-Z]*)$/i;

/** A, B … Z, AA, AB … */
export function letters(n: number): string {
  let s = '';
  for (let k = n; k >= 0; k = Math.floor(k / 26) - 1) s = String.fromCharCode(65 + (k % 26)) + s;
  return s;
}

const free = (make: (n: number) => string, used: ReadonlySet<string>): string => {
  for (let n = 0; ; n++) if (!used.has(make(n))) return make(n);
};

/** Number for a scene put between two numbered ones (undefined = at that end of the script). `used` = every number taken. */
export function numberBetween(prev: string | undefined, next: string | undefined, used: ReadonlySet<string>): string {
  const p = PARTS.exec(prev ?? '');
  if (!p) {
    // In front of everything: A1, B1… before 1.
    const n = next && PARTS.test(next) ? next : '1';
    return next ? free((k) => `${letters(k)}${n}`, used) : free((k) => String(k + 1), used);
  }
  const [, lead, num, tail] = p;
  if (next === undefined) return free((k) => String(Number(num) + 1 + k), used);
  // Another one in front of the same scene: A12A, then B12A.
  if (lead && next.endsWith(`${num}${tail}`)) return free((k) => `${letters(k)}${num}${tail}`, used);
  if (!tail) {
    if (!next.startsWith(`${num}A`)) return free((k) => `${num}${letters(k)}`, used);
    return free((k) => `${letters(k)}${next}`, used);
  }
  const after = `${num}${step(tail)}`;
  return !used.has(after) ? after : free((k) => `${num}${tail}${letters(k)}`, used);
}

/** The letters after these: A → B, Z → AA. */
function step(tail: string): string {
  const up = tail.toUpperCase();
  let n = 0;
  for (const ch of up) n = n * 26 + (ch.charCodeAt(0) - 64);
  return letters(n);
}

/** Label of the k-th page (0-based) that a locked page runs over into. */
export function overflowLabel(locked: string, k: number, taken: ReadonlySet<string>): string {
  const base = locked.split('-').pop()!;
  const plain = `${base}${letters(k)}`;
  // 10A is locked itself, and this comes before it.
  return [...taken].some((t) => t.startsWith(`${base}A`) && /\d$/.test(base)) ? `${letters(k)}${base}A` : plain;
}
