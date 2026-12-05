import { characterName } from '../model/elements';
import { paragraphText, type ElementType, type Paragraph } from '../model/types';

// SmartType: suggestions while typing a character cue, a scene heading or a transition, built from
// what the script already contains plus common screenplay terms (Indonesian and English).

export interface Suggestion {
  label: string;
  /** Replace the paragraph text from this offset to its end with `insert`. */
  from: number;
  insert: string;
}

const EXTENSIONS = ['(V.O.)', '(O.S.)', '(O.C.)', "(CONT'D)", '(SUARA)', '(TELEPON)', '(LANJUT)'];
const PREFIXES = ['INT. ', 'EXT. ', 'INT./EXT. ', 'EKST. ', 'I/E. '];
const TIMES = ['PAGI', 'SIANG', 'SORE', 'MALAM', 'SUBUH', 'DINI HARI', 'SENJA', 'LANJUTAN', 'KEMUDIAN', 'BEBERAPA SAAT KEMUDIAN', 'DAY', 'NIGHT', 'CONTINUOUS', 'LATER'];
const TRANSITIONS = ['CUT TO:', 'POTONG KE:', 'FADE IN:', 'FADE OUT.', 'FADE TO BLACK.', 'LAYAR GELAP.', 'DISSOLVE TO:', 'MATCH CUT TO:', 'SMASH CUT TO:', 'JUMP CUT TO:', 'BACK TO:'];
const MAX = 6;

const PREFIX_RE = /^(INT\.\/EXT\.|INT\/EXT\.?|I\/E\.?|INT\.|EXT\.|EKST\.|EST\.)\s*/i;
const SEPARATORS = [' — ', ' – ', ' - '];

/** Names, locations, times and transitions already used in the script, most frequent first. */
export interface ScriptVocabulary {
  characters: string[];
  locations: string[];
  times: string[];
  transitions: string[];
  separator: string;
}

function byFrequency(items: string[]): string[] {
  const count = new Map<string, number>();
  items.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1));
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([x]) => x);
}

export function vocabulary(paragraphs: Paragraph[]): ScriptVocabulary {
  const chars: string[] = [];
  const locs: string[] = [];
  const times: string[] = [];
  const trans: string[] = [];
  const seps = new Map<string, number>();
  for (const p of paragraphs) {
    const t = paragraphText(p).toUpperCase().trim();
    if (!t) continue;
    if (p.type === 'character') chars.push(characterName(t));
    else if (p.type === 'transition') trans.push(t);
    else if (p.type === 'scene') {
      const rest = t.replace(PREFIX_RE, '');
      if (rest === t) continue;
      const sep = SEPARATORS.find((s) => rest.includes(s));
      if (!sep) {
        locs.push(rest);
        continue;
      }
      seps.set(sep, (seps.get(sep) ?? 0) + 1);
      const parts = rest.split(sep);
      times.push(parts.pop()!.trim());
      // Location and sub-location ("RUMAH — DAPUR") are both offered.
      locs.push(parts.join(sep).trim());
    }
  }
  const separator = [...seps.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ' - ';
  return { characters: byFrequency(chars.filter(Boolean)), locations: byFrequency(locs.filter(Boolean)), times: byFrequency(times.filter(Boolean)), transitions: byFrequency(trans), separator };
}

function filterStart(pool: string[], typed: string, exclude = ''): string[] {
  const t = typed.toUpperCase();
  const seen = new Set<string>();
  return pool.filter((x) => {
    const u = x.toUpperCase();
    if (seen.has(u) || u === exclude.toUpperCase() || !u.startsWith(t) || u === t) return false;
    seen.add(u);
    return true;
  });
}

/** Suggestions for the paragraph being typed (cursor at its end). */
export function suggest(type: ElementType, text: string, vocab: ScriptVocabulary): Suggestion[] {
  if (type === 'character') {
    const open = text.lastIndexOf('(');
    if (open >= 0 && !text.slice(open).includes(')')) {
      return filterStart(EXTENSIONS, text.slice(open)).slice(0, MAX).map((x) => ({ label: x, from: open, insert: x }));
    }
    if (!text.trim()) return vocab.characters.slice(0, MAX).map((x) => ({ label: x, from: 0, insert: x }));
    return filterStart(vocab.characters, text.trim()).slice(0, MAX).map((x) => ({ label: x, from: 0, insert: x }));
  }

  if (type === 'scene') {
    const m = PREFIX_RE.exec(text);
    if (!m) return filterStart(PREFIXES, text).slice(0, MAX).map((x) => ({ label: x.trim(), from: 0, insert: x }));
    const afterPrefix = m[0].length;
    const rest = text.slice(afterPrefix);
    const sep = SEPARATORS.find((s) => rest.includes(s)) ?? (rest.endsWith(' -') || rest.endsWith(' —') ? rest.slice(-2) + ' ' : undefined);
    if (!sep) {
      if (!rest.trim()) return vocab.locations.slice(0, MAX).map((x) => ({ label: x, from: afterPrefix, insert: x + vocab.separator }));
      return filterStart(vocab.locations, rest).slice(0, MAX).map((x) => ({ label: x, from: afterPrefix, insert: x + vocab.separator }));
    }
    const at = text.lastIndexOf(sep.trimEnd()) + sep.trimEnd().length;
    const typed = text.slice(at).trimStart();
    const from = text.length - typed.length;
    const pool = [...vocab.times, ...TIMES];
    // Sub-location typed after the separator is also a location; offer times first.
    return filterStart(pool, typed).slice(0, MAX).map((x) => ({ label: x, from, insert: x }));
  }

  if (type === 'transition') {
    return filterStart([...vocab.transitions, ...TRANSITIONS], text.trim()).slice(0, MAX).map((x) => ({ label: x, from: 0, insert: x }));
  }
  return [];
}
