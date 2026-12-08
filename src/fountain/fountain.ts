import { looksLikeSceneHeading } from '../model/elements';
import { fieldsFromLines } from '../model/titlepage';
import { newId, paragraphText, type ElementType, type Paragraph, type Run, type Script, type TitleFields } from '../model/types';

// Fountain (https://fountain.io) is the open plain-text screenplay format used by Highland, Beat,
// Afterwriting and others. This reader follows the published syntax; it also accepts Indonesian
// title-page keys (Judul, Kredit, Penulis...) and treats a forced heading that names a shot
// (".INSERT — ...", ".KEMBALI KE ADEGAN") as a Shot.

const TITLE_KEYS: Record<string, keyof TitleFields> = {
  title: 'title',
  judul: 'title',
  credit: 'credit',
  kredit: 'credit',
  author: 'author',
  authors: 'author',
  penulis: 'author',
  source: 'source',
  sumber: 'source',
  berdasarkan: 'source',
  'draft date': 'draftDate',
  date: 'draftDate',
  draf: 'draftDate',
  draft: 'draftDate',
  tanggal: 'draftDate',
  contact: 'contact',
  kontak: 'contact',
  notes: 'notes',
  catatan: 'notes',
};

const SHOT_PREFIX = /^(INSERT|KEMBALI KE ADEGAN|BACK TO SCENE|MONTASE|MONTAGE|ANGLE ON|CLOSE ON|CLOSE UP|POV|SUDUT PANDANG|SERIES OF SHOTS|END MONTAGE|AKHIR MONTASE)\b/i;

/** "a **b** *c*" → styled runs. Supports ***bold italic***, **bold**, *italic*, _underline_, \* escapes. */
export function parseEmphasis(text: string): Run[] {
  const runs: Run[] = [];
  let bold = false;
  let italic = false;
  let underline = false;
  let buf = '';
  const flush = () => {
    if (!buf) return;
    const run: Run = { text: buf };
    if (bold) run.bold = true;
    if (italic) run.italic = true;
    if (underline) run.underline = true;
    runs.push(run);
    buf = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length) {
      buf += text[++i];
      continue;
    }
    if (ch === '*') {
      let n = 1;
      while (text[i + n] === '*' && n < 3) n++;
      flush();
      if (n === 3) {
        bold = !bold;
        italic = !italic;
      } else if (n === 2) bold = !bold;
      else italic = !italic;
      i += n - 1;
      continue;
    }
    if (ch === '_') {
      flush();
      underline = !underline;
      continue;
    }
    buf += ch;
  }
  flush();
  return runs;
}

function para(type: ElementType, text: string, extra?: Partial<Paragraph>): Paragraph {
  return { id: newId(), type, runs: parseEmphasis(text), ...extra };
}

function isUpperCue(line: string): boolean {
  const name = line.replace(/\(.*?\)/g, '').replace(/\^\s*$/, '').trim();
  return name.length > 0 && /\p{Lu}/u.test(name) && name === name.toUpperCase() && !/[.!?:]$/.test(name);
}

export interface FountainResult {
  script: Script;
  warnings: string[];
}

export function parseFountain(source: string, title = 'Tanpa judul'): FountainResult {
  let text = source.replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  text = text.replace(/\/\*[\s\S]*?\*\//g, ''); // boneyard
  text = text.replace(/\[\[[\s\S]*?\]\]/g, ''); // notes
  const lines = text.split('\n');

  // Title page: "Key: value" lines before the first blank line.
  const fields: TitleFields = {};
  let i = 0;
  if (/^[\p{L} ]+:/u.test(lines[0] ?? '')) {
    let key: keyof TitleFields | undefined;
    let other = '';
    for (; i < lines.length && lines[i].trim() !== ''; i++) {
      const m = /^([\p{L} ]+):\s*(.*)$/u.exec(lines[i]);
      if (m && !/^\s/.test(lines[i])) {
        const raw = m[1].trim();
        key = TITLE_KEYS[raw.toLowerCase()];
        if (!key) {
          key = 'notes';
          other = `${raw}: `;
        } else other = '';
        const value = other + m[2].trim();
        fields[key] = fields[key] ? `${fields[key]}\n${value}` : value;
      } else if (key) {
        const value = lines[i].trim();
        fields[key] = fields[key] ? `${fields[key]}\n${value}` : value;
      }
    }
    for (const k of Object.keys(fields) as (keyof TitleFields)[]) fields[k] = fields[k]!.replace(/^\n+/, '');
  }

  const out: Paragraph[] = [];
  const warnings: string[] = [];
  let newPageNext = false;
  let dualGroup = 0;
  const blankAt = (k: number) => k < 0 || (lines[k] ?? '').trim() === '' || /^={3,}$/.test((lines[k] ?? '').trim());
  const push = (p: Paragraph) => {
    if (newPageNext) {
      p.extraAttrs = { ...p.extraAttrs, StartsNewPage: 'Yes' };
      newPageNext = false;
    }
    out.push(p);
  };

  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) continue;
    const prevBlank = blankAt(i - 1);
    const nextBlank = blankAt(i + 1);

    if (/^={3,}$/.test(line)) {
      newPageNext = true;
      continue;
    }
    if (/^#+\s/.test(line) || /^=\s/.test(line)) continue; // sections and synopses are not printed

    const centered = /^>\s*(.*?)\s*<$/.exec(line);
    if (centered) {
      push(para('action', centered[1], { extraAttrs: { Alignment: 'Center' } }));
      continue;
    }
    if (line.startsWith('>')) {
      push(para('transition', line.slice(1).trim()));
      continue;
    }
    if (line.startsWith('~')) {
      push(para('lyrics', line.slice(1).trim()));
      continue;
    }
    if (line.startsWith('!')) {
      push(para('action', collectAction(lines, i, line.slice(1))));
      i = endOfBlock(lines, i);
      continue;
    }

    // Scene heading: forced with "." or INT./EXT./EKST., with a blank line before.
    const forced = /^\.(?!\.)(.*)$/.exec(line);
    if (prevBlank && (forced || looksLikeSceneHeading(line))) {
      let heading = forced ? forced[1].trim() : line;
      const extra: Partial<Paragraph> = {};
      const num = /\s*#([^#]+)#\s*$/.exec(heading);
      if (num) {
        heading = heading.slice(0, num.index);
        extra.extraAttrs = { Number: num[1].trim() };
      }
      const isShot = forced && SHOT_PREFIX.test(heading) && !/\b(INT|EXT|EKST)\b\.?/i.test(heading);
      push(para(isShot ? 'shot' : 'scene', heading, extra));
      continue;
    }

    // Transition: an all-caps line ending in TO: (or KE:) between blank lines.
    if (prevBlank && nextBlank && line === line.toUpperCase() && /(TO|KE):$/.test(line)) {
      push(para('transition', line));
      continue;
    }

    // Character cue followed by dialogue.
    if (prevBlank && !nextBlank && (line.startsWith('@') || isUpperCue(line))) {
      let cue = line.startsWith('@') ? line.slice(1).trim() : line;
      let dual: number | undefined;
      if (/\^\s*$/.test(cue)) {
        cue = cue.replace(/\s*\^\s*$/, '');
        // The previous speech joins this one in a dual dialogue.
        let k = out.length - 1;
        while (k >= 0 && out[k].type !== 'character') k--;
        if (k >= 0) {
          if (out[k].dualGroup === undefined) {
            dualGroup += 1;
            for (let m = k; m < out.length; m++) out[m].dualGroup = dualGroup;
          }
          dual = out[k].dualGroup;
        }
      }
      push(para('character', cue, dual !== undefined ? { dualGroup: dual } : {}));
      for (i = i + 1; i < lines.length && lines[i].trim() !== ''; i++) {
        const d = lines[i].trim();
        const type: ElementType = /^\(.*\)$/.test(d) ? 'parenthetical' : 'dialogue';
        push(para(type, d, dual !== undefined ? { dualGroup: dual } : {}));
      }
      continue;
    }

    push(para('action', collectAction(lines, i, raw.trim())));
    i = endOfBlock(lines, i);
  }

  if (newPageNext) warnings.push('Ada === (halaman baru) di akhir file, diabaikan.');
  const script: Script = { title: fields.title || title, format: 'film', paragraphs: out };
  if (Object.keys(fields).length) script.titlePage = { fields, edited: true };
  return { script, warnings };
}

/** An action block runs until a blank line; its lines keep their line breaks. */
function collectAction(lines: string[], start: number, first: string): string {
  const parts = [first];
  for (let k = start + 1; k < lines.length && lines[k].trim() !== ''; k++) parts.push(lines[k].trim());
  return parts.join('\n');
}

function endOfBlock(lines: string[], start: number): number {
  let k = start;
  while (k + 1 < lines.length && lines[k + 1].trim() !== '') k++;
  return k;
}

function emphasis(p: Paragraph): string {
  return p.runs
    .map((r) => {
      let t = r.text.replace(/([*_\\])/g, '\\$1');
      if (r.underline) t = `_${t}_`;
      if (r.bold && r.italic) t = `***${t}***`;
      else if (r.bold) t = `**${t}**`;
      else if (r.italic) t = `*${t}*`;
      return t;
    })
    .join('');
}

const TITLE_OUT: [keyof TitleFields, string][] = [
  ['title', 'Title'],
  ['credit', 'Credit'],
  ['author', 'Author'],
  ['source', 'Source'],
  ['draftDate', 'Draft date'],
  ['contact', 'Contact'],
  ['notes', 'Notes'],
];

/** Write Fountain with the standard (English) title-page keys so other apps read it. */
const SPEECH_PARTS: string[] = ['dialogue', 'parenthetical', 'lyrics'];
const startsNewPage = (p: Paragraph): boolean => p.extraAttrs?.StartsNewPage?.toLowerCase() === 'yes';

export function serializeFountain(script: Script): string {
  const blocks: string[] = [];
  const tp = script.titlePage;
  const f = tp?.fields ?? (tp?.lines ? fieldsFromLines(tp.lines) : undefined);
  if (f) {
    const head = TITLE_OUT.filter(([k]) => f[k]?.trim()).map(([k, label]) => {
      const v = f[k]!.trim().split('\n');
      return v.length > 1 ? `${label}:\n${v.map((x) => `   ${x}`).join('\n')}` : `${label}: ${v[0]}`;
    });
    if (head.length) blocks.push(head.join('\n'));
  }

  const ps = script.paragraphs;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const t = emphasis(p);
    const plain = paragraphText(p);
    const lines: string[] = [];
    // A forced break on any part of a speech is written once, before its cue (Fountain's === cannot sit
    // between a cue and its dialogue). The model itself is not changed.
    let breakHere = startsNewPage(p);
    if (p.type === 'character') {
      for (let k = i + 1; k < ps.length && SPEECH_PARTS.includes(ps[k].type); k++) if (startsNewPage(ps[k])) breakHere = true;
    }
    if (breakHere) blocks.push('===');
    switch (p.type) {
      case 'scene':
        lines.push(looksLikeSceneHeading(plain) ? t.toUpperCase() : `.${t.toUpperCase()}`);
        if (p.extraAttrs?.Number) lines[0] += ` #${p.extraAttrs.Number}#`;
        break;
      case 'shot':
        lines.push(`.${t.toUpperCase()}`);
        break;
      case 'character': {
        const cue = plain.toUpperCase();
        const second = p.dualGroup !== undefined && ps.slice(0, i).some((q) => q.dualGroup === p.dualGroup && q.type === 'character');
        lines.push((/\p{Ll}/u.test(plain) || !/\p{Lu}/u.test(plain) ? `@${plain}` : cue) + (second ? ' ^' : ''));
        while (i + 1 < ps.length && SPEECH_PARTS.includes(ps[i + 1].type)) {
          const d = ps[++i];
          lines.push(d.type === 'lyrics' ? `~${emphasis(d)}` : emphasis(d) || ' ');
        }
        break;
      }
      case 'transition':
        lines.push(/(TO|KE):$/.test(plain.toUpperCase()) ? t.toUpperCase() : `>${t.toUpperCase()}`);
        break;
      case 'lyrics':
        lines.push(`~${t}`);
        break;
      case 'act':
      case 'endact':
        lines.push(`>${t.toUpperCase()}<`);
        break;
      case 'parenthetical':
      case 'dialogue':
        lines.push(t); // without a cue: printed as action
        break;
      default: {
        if (p.extraAttrs?.Alignment?.toLowerCase() === 'center') {
          lines.push(`>${t}<`);
          break;
        }
        // Force action when the text would read as something else.
        const first = plain.split('\n')[0];
        const risky = looksLikeSceneHeading(first) || first.startsWith('.') || first.startsWith('>') || first.startsWith('@') || first.startsWith('~') || (first === first.toUpperCase() && /\p{Lu}/u.test(first));
        lines.push((risky ? '!' : '') + t);
      }
    }
    blocks.push(lines.join('\n'));
  }
  return `${blocks.join('\n\n')}\n`;
}
