// From loose lines to script elements. A PDF, a Word file or plain text says where a line stands and how it looks, not
// what it is; this works that out the way a reader does: headings by their INT./EXT., a name in capitals standing away
// from the margin with text right under it, speech under the name. What it is not certain of is marked, for the review.

import { characterName, looksLikeCharacterCue, looksLikeSceneHeading, looksLikeTransition } from '../model/elements';
import { newId, type ElementType, type Paragraph, type Run } from '../model/types';

export interface Raw {
  runs: Run[];
  /** Left edge in inches from the left edge of the paper. */
  x: number;
  /** An empty line (or space) above it. */
  gap?: boolean;
  align?: 'center' | 'right';
  /** What the file itself says it is (a named style, a class). */
  type?: ElementType;
  /** First line of a page. */
  top?: boolean;
  /** 1-based page in the file. */
  page?: number;
  /** The writer forced a new page here. */
  newPage?: boolean;
  /** Scene number from the margin. */
  number?: string;
  /** Column of dual dialogue, 1 or 2. */
  col?: 1 | 2;
  /** A line under (MORE). */
  more?: boolean;
}

export interface Guess {
  p: Paragraph;
  sure: boolean;
  /** Lines that stand and look the same share a key: correcting one can correct them all. */
  like: string;
  page?: number;
}

export interface LineOptions {
  /** Each entry is one printed line (PDF, text); otherwise one paragraph (Word, RTF, HTML). */
  printed: boolean;
}

export const rawText = (r: Pick<Raw, 'runs'>): string => r.runs.map((x) => x.text).join('');

const MORE_LINE = /^\(?\s*(MORE|CONTINUED|LANJUT|BERSAMBUNG)\s*:?\s*\)?$/;
const CONTINUED = /^\(?CONTINUED:?\)?(\s*\(\d+\))?:?$/;
const CONTD = /\s*\((CONT['’`]?D\.?|LANJUTAN|LANJUT|CONTINUED|CONT\.?)\)/i;
const ACT = /^(COLD OPEN|TEASER|TAG|EPILOG(UE)?|PROLOG(UE)?|(ACT|BABAK)\s+([IVX]+|\d+|ONE|TWO|THREE|FOUR|FIVE|SIX|SATU|DUA|TIGA|EMPAT|LIMA|ENAM))$/;
const END_ACT = /^(END (OF )?(ACT|COLD OPEN|TEASER|TAG|SHOW|EPISODE)\b.*|AKHIR BABAK\b.*)$/;
const SHOT = /^(INSERT|ANGLE ON|CLOSE ON|CLOSE UP|POV|MONTAGE|MONTASE|SERIES OF SHOTS|BACK TO SCENE|INTERCUT)\b/;
const FADE = /^(FADE (IN|OUT)|FADE TO BLACK|CUT TO BLACK|DISSOLVE TO|SMASH CUT|MATCH CUT|POTONG KE|GELAP)\b/;
/** "BUDI: Halo." on one line, as many Word scripts are typed. */
const INLINE = /^(\p{Lu}[\p{Lu}\d .'’\-]{0,28}?(?:\s*\([^)]{1,20}\))?)\s*:\s+(\S[^]*)$/u;

const upper = (t: string) => t === t.toUpperCase() && /\p{Lu}/u.test(t);
const near = (a: number, b: number, d = 0.3) => Math.abs(a - b) <= d;

function trimRuns(runs: Run[]): Run[] {
  const out = runs.filter((r) => r.text).map((r) => ({ ...r }));
  while (out.length && !out[0].text.trimStart()) out.shift();
  while (out.length && !out[out.length - 1].text.trimEnd()) out.pop();
  if (out.length) {
    out[0].text = out[0].text.trimStart();
    out[out.length - 1].text = out[out.length - 1].text.trimEnd();
  }
  return out;
}
const same = (a: Run, b: Run) => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.underline === !!b.underline && !!a.strike === !!b.strike;
/** Neighbours of the same style become one run. */
export function joinRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const last = out[out.length - 1];
    if (last && same(last, r)) last.text += r.text;
    else if (r.text) out.push({ ...r });
  }
  return out;
}
/** Cut `n` characters from the front. */
function dropFront(runs: Run[], n: number): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    const cut = Math.min(n, r.text.length);
    n -= cut;
    if (r.text.length > cut) out.push({ ...r, text: r.text.slice(cut) });
  }
  return out;
}

/** The left margin: where headings stand; without headings, the leftmost place that is used often. */
function marginOf(rows: { t: string; x: number }[]): number {
  const mode = (list: number[]) => {
    const n = new Map<number, number>();
    for (const x of list) n.set(Math.round(x * 10) / 10, (n.get(Math.round(x * 10) / 10) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  };
  const heads = rows.filter((r) => looksLikeSceneHeading(r.t)).map((r) => r.x);
  if (heads.length) return mode(heads)!;
  const often = new Map<number, number>();
  for (const r of rows) often.set(Math.round(r.x * 10) / 10, (often.get(Math.round(r.x * 10) / 10) ?? 0) + 1);
  const min = [...often].filter(([, n]) => n >= Math.max(1, rows.length * 0.04)).sort((a, b) => a[0] - b[0])[0];
  return min?.[0] ?? 0;
}

export function readLines(input: Raw[], o: LineOptions): Guess[] {
  // Empty ones only say that there is a gap.
  const rows: (Raw & { t: string })[] = [];
  let gap = true;
  let newPage = false;
  for (const r of input) {
    let runs = trimRuns(r.runs);
    let t = runs.map((x) => x.text).join('');
    // "12. INT. RUMAH - MALAM": the number belongs to the scene, not to its name.
    const no = /^([A-Z]{0,2}\d{1,4}[A-Z]{0,2})[.)]?\s+(?=(INT|EXT|EKST|EST|I\/E)\b)/i.exec(t);
    if (no) {
      runs = dropFront(runs, no[0].length);
      t = t.slice(no[0].length);
      r.number ??= no[1];
    }
    if (!t) {
      gap = true;
      newPage ||= !!r.newPage;
      continue;
    }
    rows.push({ ...r, runs, t, gap: gap || !!r.gap || (!!r.top && !o.printed), newPage: newPage || r.newPage });
    gap = newPage = false;
  }
  if (!rows.length) return [];
  const L = marginOf(rows);
  const known = rows.filter((r) => r.type).length;
  /** Nothing in this file says where a speech ends: no empty lines and no indents. */
  const flat = !o.printed && rows.filter((r, i) => i && r.gap).length < rows.length * 0.08 && rows.filter((r) => r.x - L > 0.6 || r.align).length < rows.length * 0.08;
  const inline = new Map<string, number>();
  for (const r of rows) {
    const m = r.type ? null : INLINE.exec(r.t);
    if (m && !looksLikeSceneHeading(r.t) && !FADE.test(r.t)) inline.set(characterName(m[1]), (inline.get(characterName(m[1])) ?? 0) + 1);
  }

  const out: Guess[] = [];
  /** Inside a speech, and where its lines stand. */
  let speech: { x?: number; paren: boolean } | null = null;
  let speaker = '';
  let group = 0;
  let lastCol: 1 | 2 | undefined;
  let prev: (Raw & { t: string }) | undefined;
  let cut = false;
  const widest = new Map<string, number>();
  if (o.printed) for (const r of rows) widest.set(String(Math.round(r.x * 5)), Math.max(widest.get(String(Math.round(r.x * 5))) ?? 0, r.t.length));

  const push = (r: Raw & { t: string }, type: ElementType, sure: boolean, runs = r.runs) => {
    const p: Paragraph = { id: newId(), type, runs: joinRuns(runs) };
    const attrs: Record<string, string> = {};
    if (r.number && type === 'scene') attrs.Number = r.number;
    if (r.newPage && out.length) attrs.StartsNewPage = 'Yes';
    if (r.align === 'center' && (type === 'action' || type === 'general')) attrs.Alignment = 'Center';
    if (Object.keys(attrs).length) p.extraAttrs = attrs;
    if (r.col) {
      if (r.col === 1 && lastCol !== 1 && type === 'character') group++;
      if (group) p.dualGroup = group;
    }
    lastCol = r.col;
    out.push({ p, sure, like: `${type}|${Math.round((r.x - L) * 2)}|${r.align ?? ''}|${upper(r.t) ? 'A' : 'a'}`, page: r.page });
  };
  /** Add a printed line to the paragraph before it. */
  const append = (r: Raw & { t: string }) => {
    const p = out[out.length - 1].p;
    const before = p.runs.map((x) => x.text).join('');
    const word = r.t.split(/\s/)[0];
    const room = widest.get(String(Math.round(r.x * 5))) ?? 0;
    const line = before.slice(before.lastIndexOf('\n') + 1);
    // The next word would have fitted on the line above: the writer broke it there.
    const wanted = prev && !r.top && prev.t.length + 1 + word.length <= room - 3 && line.length > 0;
    const glue = wanted ? '\n' : /[\p{L}\d]-$/u.test(before) ? '' : ' ';
    p.runs = joinRuns([...p.runs, { ...r.runs[0], text: glue + r.runs[0].text }, ...r.runs.slice(1)]);
  };

  rows.forEach((r, i) => {
    const { t } = r;
    const next = rows[i + 1];
    const rel = r.x - L;
    const up = upper(t);
    if (!r.type && (MORE_LINE.test(t) || CONTINUED.test(t)) && (r.top || !next || next.top || next.more || rel > 1)) {
      cut = speech !== null;
      return;
    }
    const last = out[out.length - 1];
    let touching = !r.gap && !r.newPage && !(r.top && o.printed);
    // The speech goes on at the top of the next page, under the name repeated with (CONT'D). Only after (MORE):
    // without it, this may as well be the same person beginning again.
    if (r.top && o.printed && speech) {
      if (looksLikeCharacterCue(t) && CONTD.test(t) && characterName(t) === speaker && cut) {
        cut = true;
        prev = r;
        return;
      }
      if (speech.x !== undefined && near(r.x, speech.x, 0.15) && !up) cut = true;
    }
    if (cut && speech) {
      cut = false;
      if (t.startsWith('(') || speech.x === undefined || near(r.x, speech.x)) touching = true;
      if (touching && !t.startsWith('(') && last?.p.type === 'dialogue' && o.printed) {
        append({ ...r, top: true });
        prev = r;
        return;
      }
    }
    cut = false;
    if (r.col && lastCol && r.col !== lastCol) speech = null;

    const finish = (type: ElementType, sure: boolean) => {
      push(r, type, sure);
      if (type === 'character') {
        speech = { paren: false };
        speaker = characterName(t);
      } else if (type === 'parenthetical') speech = { ...(speech ?? { paren: false }), paren: !t.includes(')') };
      else if (type === 'dialogue' || type === 'lyrics') speech = { x: r.x, paren: false };
      else speech = null;
      if (type === 'scene' || type === 'act') speaker = '';
      prev = r;
    };
    if (r.type) return finish(r.type, true);

    // A printed line that carries on the one above it.
    if (o.printed && touching && last && prev) {
      const kind = last.p.type;
      if (kind === 'parenthetical' && speech?.paren && r.x >= prev.x - 0.1) {
        append(r);
        if (t.includes(')')) speech.paren = false;
        prev = r;
        return;
      }
      if (kind === 'dialogue' && speech && !t.startsWith('(') && near(r.x, prev.x, 0.15)) {
        append(r);
        prev = r;
        return;
      }
      if (!speech && !['character', 'parenthetical', 'dialogue'].includes(kind) && near(r.x, prev.x, 0.15) && !looksLikeSceneHeading(t) && !(up && !upper(prev.t))) {
        append(r);
        prev = r;
        return;
      }
    }
    // An action paragraph cut by the end of the page.
    if (o.printed && r.top && !r.newPage && last && prev && !speech && last.p.type === 'action' && near(r.x, prev.x, 0.1) && !/[.!?…"”'’):]$/.test(prev.t) && !up) {
      append(r);
      prev = r;
      return;
    }

    if (looksLikeSceneHeading(t) && (up || r.gap || rel < 0.3) && !touchingSpeech()) return finish('scene', up || !!r.gap);
    if (touchingSpeech()) {
      if (t.startsWith('(')) return finish('parenthetical', true);
      return finish('dialogue', speech!.x === undefined || flat || near(r.x, speech!.x));
    }
    if (up && ACT.test(t)) return finish('act', rel > 0.8 || !!r.align || /^(ACT|BABAK|COLD|TEASER)/.test(t));
    if (up && END_ACT.test(t)) return finish('endact', true);
    if (looksLikeTransition(t) || (up && FADE.test(t) && (rel > 2 || r.align === 'right' || /[:.]$/.test(t)) && t.length < 40)) return finish('transition', true);
    if (up && r.align === 'right' && t.length < 40) return finish('transition', /:$/.test(t));
    if (up && SHOT.test(t) && rel < 0.6) return finish('shot', /[:\-–—]|^(INSERT|POV|MONTA)/.test(t));
    const m = INLINE.exec(t);
    if (m && (inline.get(characterName(m[1])) ?? 0) > 1) {
      push(r, 'character', true, [{ text: m[1].trim() }]);
      const rest = trimRuns(dropFront(r.runs, t.length - m[2].length));
      const note = /^(\([^)]+\))\s+(\S[^]*)$/.exec(m[2]);
      if (note) {
        push(r, 'parenthetical', true, [{ text: note[1] }]);
        push(r, 'dialogue', true, trimRuns(dropFront(rest, note[1].length)));
      } else push(r, 'dialogue', true, rest);
      speaker = characterName(m[1]);
      speech = null;
      prev = r;
      return;
    }
    if (looksLikeCharacterCue(t) && next && !next.type && !looksLikeSceneHeading(next.t)) {
      const away = !!r.col || (rel >= 0.9 && rel < 4.3) || r.align === 'center';
      const follows = !next.gap || (next.top && o.printed) || (o.printed && next.x < r.x - 0.2 && next.x - L > 0.5);
      if (follows && (away || (r.gap && rel < 0.3 && !upper(next.t)) || (flat && !upper(next.t)))) {
        const a = CONTD.exec(t);
        // The same person speaking on is written by Kinotura itself when it prints.
        if (a && characterName(t) === speaker) r.runs = [{ text: t.replace(CONTD, '').trim() }];
        return finish('character', away);
      }
    }
    // Speech typed with double spacing: every line has a gap above it.
    if (o.printed && !up && last && ['character', 'parenthetical', 'dialogue'].includes(last.p.type) && rel > 0.6 && rel < 2.2) {
      if (t.startsWith('(')) return finish('parenthetical', true);
      if (last.p.type === 'dialogue' && prev && near(r.x, prev.x, 0.15)) {
        append({ ...r, top: true });
        last.sure = last.sure && !r.gap;
        prev = r;
        return;
      }
      return finish('dialogue', false);
    }
    if (rel > 1 && r.align !== 'center' && o.printed) r.align = 'center';
    finish('action', !r.align && rel < 0.6 && !(up && t.length < 30 && !/[.!?]$/.test(t)));

    function touchingSpeech(): boolean {
      if (!speech) return false;
      if (touching && !flat) return !(up && looksLikeCharacterCue(t) && last?.p.type === 'dialogue' && r.x > (speech.x ?? r.x) + 0.3);
      // No gaps at all: a speech is one paragraph, with its parentheticals.
      return flat && (last?.p.type === 'character' || last?.p.type === 'parenthetical');
    }
  });

  // A name that speaks more than once was no accident.
  const names = new Map<string, number>();
  for (const g of out) if (g.p.type === 'character') names.set(characterName(rawText(g.p)), (names.get(characterName(rawText(g.p))) ?? 0) + 1);
  for (const g of out) if (g.p.type === 'character') g.sure ||= (names.get(characterName(rawText(g.p))) ?? 0) > 1;
  if (known > rows.length * 0.6) for (const g of out) g.sure = true;
  // Dual dialogue needs both sides.
  const cues = new Map<number, number>();
  for (const g of out) if (g.p.dualGroup && g.p.type === 'character') cues.set(g.p.dualGroup, (cues.get(g.p.dualGroup) ?? 0) + 1);
  for (const g of out) if (g.p.dualGroup && (cues.get(g.p.dualGroup) ?? 0) !== 2) delete g.p.dualGroup;
  return out;
}

const STYLE: Record<string, ElementType> = {
  sceneheading: 'scene', slugline: 'scene', slug: 'scene', scene: 'scene', heading: 'scene', judulscene: 'scene', judulsekuen: 'scene', judulscenes: 'scene', adegan: 'scene', juduladegan: 'scene',
  action: 'action', description: 'action', aksi: 'action', narration: 'action', stagedirection: 'action',
  character: 'character', charactername: 'character', cue: 'character', tokoh: 'character', karakter: 'character', namatokoh: 'character', speaker: 'character',
  dialogue: 'dialogue', dialog: 'dialogue', speech: 'dialogue', percakapan: 'dialogue',
  parenthetical: 'parenthetical', paren: 'parenthetical', wryly: 'parenthetical', parentetis: 'parenthetical', parenthetic: 'parenthetical',
  transition: 'transition', transisi: 'transition', shot: 'shot', general: 'general', newact: 'act', act: 'act', actbreak: 'act', babak: 'act', endofact: 'endact', endact: 'endact',
  lyrics: 'lyrics', lyric: 'lyrics', lirik: 'lyrics', castlist: 'cast', sfx: 'sfx', sound: 'sfx', music: 'music', musik: 'music', video: 'video', audio: 'audio',
};
/** The element a named style (Word, RTF, HTML class) stands for. */
export function elementOfStyle(name: string | undefined | null): ElementType | undefined {
  const n = (name ?? '').toLowerCase().replace(/[^a-z]/g, '');
  const bare = n.replace(/^(screenplay|script|sp|film|naskah|skenario|dual)+(?=[a-z]{3})/, '');
  return Object.hasOwn(STYLE, n) ? STYLE[n] : Object.hasOwn(STYLE, bare) ? STYLE[bare] : undefined;
}
