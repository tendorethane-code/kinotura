// Rename a character in the whole script (Final Draft: Tools > Rename Character): cues, and on request every mention.
// One transaction, so one Undo puts everything back.

import type { Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';
import { characterName } from '../model/elements';

/** "ratih  sari" → "RATIH SARI": how names are compared. */
export const nameKey = (s: string): string => s.replace(/\s+/g, ' ').trim().toUpperCase();

/** Two people speaking together: "RATIH & BUDI", "RATIH/BUDI", "RATIH DAN BUDI". */
const JOINERS = /\s*(?:[&/,+]|\bDAN\b|\bAND\b)\s*/gi;

/** Who speaks under this cue: one name, or several that are joined. Extensions are dropped. */
export const namesIn = (cue: string): string[] =>
  characterName(cue)
    .split(JOINERS)
    .map(nameKey)
    .filter((n) => /[\p{L}\p{N}]/u.test(n));

export interface NameUse {
  name: string;
  cues: number;
}

/** Every character that speaks, most lines first. */
export function speakingNames(doc: PMNode): NameUse[] {
  const n = new Map<string, number>();
  doc.forEach((p) => {
    if (p.attrs.type !== 'character') return;
    const k = nameKey(characterName(p.textContent));
    if (k) n.set(k, (n.get(k) ?? 0) + 1);
  });
  return [...n].map(([name, cues]) => ({ name, cues })).sort((a, b) => b.cues - a.cues || a.name.localeCompare(b.name));
}

interface Hit {
  /** Offsets in the paragraph's text. */
  from: number;
  to: number;
}
export interface RenameHits {
  /** Positions in the document. */
  cues: Hit[];
  /** In action, dialogue and the rest. */
  mentions: Hit[];
  headings: Hit[];
  /** "bunga" while renaming BUNGA: probably the word, not the person. Never changed. */
  lowercase: number;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');

/** The places in a cue that are this name: the whole name, or one of several joined names. Extensions are left alone. */
function cueHits(text: string, key: string): Hit[] {
  const stop = text.search(/\(|\^\s*$/);
  const head = stop < 0 ? text : text.slice(0, stop);
  const part = (from: number, to: number): Hit | null => {
    const raw = head.slice(from, to);
    if (nameKey(raw) !== key) return null;
    const lead = raw.length - raw.trimStart().length;
    return { from: from + lead, to: from + raw.trimEnd().length };
  };
  const whole = part(0, head.length);
  if (whole) return [whole];
  const out: Hit[] = [];
  let at = 0;
  for (const m of [...head.matchAll(JOINERS), null]) {
    const h = part(at, m ? m.index : head.length);
    if (h) out.push(h);
    if (m) at = m.index + m[0].length;
  }
  return out;
}

/** Everything a rename would touch. Longer names that contain this one (PAK BUDI, PELAYAN 2) are other people. */
export function findName(doc: PMNode, name: string): RenameHits {
  const key = nameKey(name);
  const out: RenameHits = { cues: [], mentions: [], headings: [], lowercase: 0 };
  if (!key) return out;
  const word = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(s)}(?![\\p{L}\\p{N}])`, 'giu');
  const mine = word(key);
  const longer = speakingNames(doc)
    .map((x) => x.name)
    .filter((n) => n !== key && word(key).test(n))
    .map(word);
  doc.forEach((p, pos) => {
    const text = p.textContent;
    const put = (list: Hit[], h: Hit) => list.push({ from: pos + 1 + h.from, to: pos + 1 + h.to });
    if (p.attrs.type === 'character') return cueHits(text, key).forEach((h) => put(out.cues, h));
    const others = longer.flatMap((re) => [...text.matchAll(re)].map((m) => [m.index, m.index + m[0].length]));
    for (const m of text.matchAll(mine)) {
      const h = { from: m.index, to: m.index + m[0].length };
      if (others.some(([a, b]) => a <= h.from && b >= h.to)) continue;
      const heading = p.attrs.type === 'scene';
      // A heading is shown in capitals whatever was typed; elsewhere a name starts with a capital.
      if (!heading && !/^\p{Lu}/u.test(m[0]) && /\p{Ll}/u.test(m[0])) out.lowercase++;
      else put(heading ? out.headings : out.mentions, h);
    }
  });
  return out;
}

/** The new name written the way the old one stood there: RATIH → SARI, Ratih → Sari. */
export function likeCase(was: string, name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim();
  if (!/\p{Ll}/u.test(was)) return clean.toUpperCase();
  // Typed with its own capitals (McDonald, van Dijk): keep them.
  if (/\p{Ll}/u.test(clean) && /\p{Lu}/u.test(clean)) return clean;
  return clean.toLowerCase().replace(/(^|[\s\-'’.])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase());
}

export function renameCharacter(state: EditorState, from: string, to: string, opts: { mentions: boolean; headings: boolean }): Transaction | null {
  const key = nameKey(to);
  if (!key || key === nameKey(from)) return null;
  const hits = findName(state.doc, from);
  const all = [...hits.cues, ...(opts.mentions ? hits.mentions : []), ...(opts.headings ? hits.headings : [])].sort((a, b) => b.from - a.from);
  if (!all.length) return null;
  const tr = state.tr;
  for (const h of all) {
    const was = state.doc.textBetween(h.from, h.to);
    // The style of the name's first letter, so a bold or underlined name stays so.
    const marks = state.doc.nodeAt(h.from)?.marks ?? [];
    tr.replaceWith(h.from, h.to, state.schema.text(likeCase(was, to), marks));
  }
  return tr;
}
