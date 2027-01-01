// "Cek kesehatan naskah": things a writer usually wants to know before sending a draft. Only facts the text shows
// (no judgement of the story): near-identical character names, very long scenes, a character cue with no lines,
// dialogue with no character, an empty scene heading. Each issue points to a paragraph to jump to.

import { paragraphText, type Paragraph } from './model/types';
import { formatEighths } from './reports';

export interface HealthIssue {
  kind: 'names' | 'long' | 'cue' | 'orphan' | 'heading';
  text: string;
  para: number;
}

const SPEECH = new Set(['dialogue', 'parenthetical', 'lyrics']);

/** The name in a character cue, without (V.O.), (CONT'D) and the like. */
export function cueName(text: string): string {
  return text.replace(/\(.*?\)/g, '').replace(/\^/g, '').trim().toUpperCase();
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}

/** Two names that differ by a typo or two (BUDI / BUDDY) but are not short words like ANA / ANI. */
export function similarNames(a: string, b: string): boolean {
  if (a === b) return false;
  // Numbered roles are different people, not typos: PELAYAN / PELAYAN 2, POLISI 1 / POLISI 2 (seen in a real script).
  const base = (s: string) => s.replace(/\s*#?\d+$/, '');
  if (base(a) === base(b) && (base(a) !== a || base(b) !== b)) return false;
  const n = Math.min(a.length, b.length);
  if (n < 4) return false;
  const d = distance(a, b);
  // One slip anywhere, or two when the names clearly start the same (BUDI / BUDDY).
  return d <= 1 || (d === 2 && a.slice(0, 3) === b.slice(0, 3));
}

export function checkScript(ps: Paragraph[], scenes: { para: number; eighths: number; number: string }[] = []): HealthIssue[] {
  const out: HealthIssue[] = [];
  // Character names: count, first place, and near-duplicates (the rarer one is the likely typo).
  const names = new Map<string, { count: number; first: number }>();
  ps.forEach((p, i) => {
    if (p.type !== 'character') return;
    const n = cueName(paragraphText(p));
    if (!n) return;
    const e = names.get(n);
    if (e) e.count++;
    else names.set(n, { count: 1, first: i });
  });
  const list = [...names.entries()];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const [a, ea] = list[i];
      const [b, eb] = list[j];
      if (!similarNames(a, b)) continue;
      const [rare, common] = ea.count <= eb.count ? [[a, ea], [b, eb]] : [[b, eb], [a, ea]];
      out.push({ kind: 'names', text: `${rare[0]} (${(rare[1] as { count: number }).count}×) mirip ${common[0]} (${(common[1] as { count: number }).count}×). Salah ketik?`, para: (rare[1] as { first: number }).first });
    }
  for (const s of scenes)
    if (s.eighths > 40) out.push({ kind: 'long', text: `Scene ${s.number} sepanjang ${formatEighths(s.eighths)} halaman.`, para: s.para });
  // Empty lines between a cue and its dialogue (seen in imported files) do not separate them.
  const near = (i: number, step: 1 | -1) => {
    let j = i + step;
    while (ps[j] && !paragraphText(ps[j]).trim()) j += step;
    return ps[j]?.type ?? '';
  };
  ps.forEach((p, i) => {
    const text = paragraphText(p).trim();
    if (p.type === 'scene' && !text) out.push({ kind: 'heading', text: 'Scene heading kosong.', para: i });
    if (p.type === 'character' && text && !SPEECH.has(near(i, 1))) out.push({ kind: 'cue', text: `${cueName(text)} tanpa dialog.`, para: i });
    if ((p.type === 'dialogue' || p.type === 'parenthetical') && text) {
      const prev = near(i, -1);
      if (prev !== 'character' && !SPEECH.has(prev)) out.push({ kind: 'orphan', text: `Dialog tanpa nama tokoh: “${text.slice(0, 40)}${text.length > 40 ? '…' : ''}”`, para: i });
    }
  });
  return out;
}
