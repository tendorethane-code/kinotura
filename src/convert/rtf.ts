// Rich Text Format, in and out. Opens in practically every word processor.

import type { Run, Script, TitleLine } from '../model/types';
import type { ElementSpec } from '../model/elements';
import { blocksOf, type Block, type DocOptions } from './blocks';
import { elementOfStyle, type Raw } from './lines';
import { ConvertError } from './zip';

// ---------- in ----------

const SKIP = new Set(['fonttbl', 'colortbl', 'info', 'pict', 'object', 'header', 'headerl', 'headerr', 'headerf', 'footer', 'footerl', 'footerr', 'footerf', 'footnote', 'annotation', 'listtable', 'listoverridetable', 'revtbl', 'rsidtbl', 'generator', 'themedata', 'datastore', 'latentstyles', 'xmlnstbl', 'fldinst', 'nonshppict', 'pgdsctbl', 'listtext', 'pntext']);
const CHARS: Record<string, string> = { tab: '\t', emdash: '—', endash: '–', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', bullet: '•', line: '\n' };

interface State {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  caps?: boolean;
  deleted?: boolean;
  skip?: boolean;
  uc: number;
  cp: string;
}
interface ParaState {
  left: number;
  first: number;
  align?: 'center' | 'right';
  before: number;
  style?: number;
  newPage?: boolean;
}

export function readRtf(bytes: Uint8Array): { lines: Raw[]; title: TitleLine[] } {
  const src = new TextDecoder('latin1').decode(bytes);
  if (!src.startsWith('{\\rtf')) throw new ConvertError('File ini bukan dokumen RTF.');
  const styles = new Map<number, { name: string; look: ParaState }>();
  const lines: Raw[] = [];
  const title: TitleLine[] = [];
  let st: State = { uc: 1, cp: 'windows-1252' };
  const stack: State[] = [];
  const fresh = (): ParaState => ({ left: 0, first: 0, before: 0 });
  let para = fresh();
  let runs: Run[] = [];
  let pending: number[] = [];
  let eat = 0;
  let margin = 1;
  let page = 1;
  let newPage = false;
  let sheet = 0; // depth at which the stylesheet began
  let entry: { id: number; text: string; look: ParaState } | null = null;

  const put = (text: string) => {
    if (sheet) {
      if (entry) entry.text += text;
      return;
    }
    if (st.skip || st.deleted || !text) return;
    const r: Run = { text: st.caps ? text.toUpperCase() : text };
    if (st.bold) r.bold = true;
    if (st.italic) r.italic = true;
    if (st.underline) r.underline = true;
    if (st.strike) r.strike = true;
    runs.push(r);
  };
  const flushBytes = () => {
    if (!pending.length) return;
    const t = new TextDecoder(st.cp).decode(new Uint8Array(pending));
    pending = [];
    put(t);
  };
  const endPara = () => {
    flushBytes();
    const name = para.style !== undefined ? styles.get(para.style)?.name : undefined;
    const text = runs.map((r) => r.text).join('');
    if (name === 'Title Page') title.push({ text, align: para.align ?? 'left', ...(runs.length && runs.every((r) => r.bold) ? { bold: true } : {}) });
    else {
      const lead = /^[\t ]*/.exec(text)![0];
      const pushed = [...lead].reduce((n, c) => n + (c === '\t' ? 0.5 : 0.1), 0);
      lines.push({ runs: runs.map((r) => ({ ...r, text: r.text.replace(/\t/g, ' ') })), x: margin + para.left + para.first + pushed, gap: para.before >= 100, align: para.align, type: elementOfStyle(name), newPage: newPage || para.newPage, page });
      newPage = false;
    }
    runs = [];
  };

  let depth = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '{') {
      flushBytes();
      stack.push({ ...st });
      depth++;
      if (sheet && depth === sheet + 1) entry = { id: 0, text: '', look: fresh() };
      eat = 0;
      continue;
    }
    if (c === '}') {
      flushBytes();
      if (sheet && depth === sheet + 1 && entry) {
        styles.set(entry.id, { name: entry.text.replace(/;\s*$/, '').trim(), look: entry.look });
        entry = null;
      }
      if (sheet && depth === sheet) sheet = 0;
      st = stack.pop() ?? st;
      depth--;
      eat = 0;
      continue;
    }
    if (c === '\r' || c === '\n') continue;
    if (c !== '\\') {
      if (eat > 0) {
        eat--;
        continue;
      }
      flushBytes();
      put(c);
      continue;
    }
    const n = src[i + 1];
    if (n === "'") {
      const b = parseInt(src.slice(i + 2, i + 4), 16);
      i += 3;
      if (eat > 0) eat--;
      else if (!Number.isNaN(b)) pending.push(b);
      continue;
    }
    if (!/[a-zA-Z]/.test(n ?? '')) {
      flushBytes();
      i++;
      if (n === '~') put('\u00a0');
      else if (n === '_') put('-');
      else if (n === '*') st.skip = !/^\\\*\\(shppict|upr)/.test(src.slice(i - 1, i + 12));
      else if (n === '\n' || n === '\r') endPara();
      else if (n === '\\' || n === '{' || n === '}') put(n);
      continue;
    }
    const m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(src.slice(i + 1, i + 60))!;
    i += m[0].length;
    const word = m[1];
    const num = m[2] === undefined ? undefined : Number(m[2]);
    const yes = num !== 0;
    if (word !== 'u') flushBytes();
    if (SKIP.has(word)) {
      st.skip = true;
      continue;
    }
    if (word === 'stylesheet') {
      sheet = depth;
      continue;
    }
    const look = entry ? entry.look : para;
    switch (word) {
      case 'u':
        flushBytes();
        put(String.fromCharCode((num ?? 0) < 0 ? (num ?? 0) + 65536 : (num ?? 0)));
        eat = st.uc;
        break;
      case 'uc': st.uc = num ?? 1; break;
      case 'ansicpg': st.cp = [1250, 1251, 1252, 1253, 1254, 1255, 1256, 1257, 1258, 874].includes(num ?? 0) ? `windows-${num}` : 'windows-1252'; break;
      case 'margl': margin = (num ?? 1440) / 1440; break;
      case 'pard': if (!entry) para = fresh(); break;
      case 'plain': st = { ...st, bold: false, italic: false, underline: false, strike: false, caps: false }; break;
      case 'par': case 'sect': case 'cell': case 'nestcell': if (!st.skip) endPara(); break;
      case 'page':
        if (st.skip) break;
        if (runs.some((r) => r.text.trim())) endPara();
        newPage = true;
        page++;
        break;
      case 'pagebb': look.newPage = true; break;
      case 's':
        if (entry) entry.id = num ?? 0;
        else {
          const s = styles.get(num ?? 0);
          para = { ...(s?.look ?? para), style: num ?? 0 };
        }
        break;
      case 'li': case 'lin': look.left = (num ?? 0) / 1440; break;
      case 'fi': look.first = (num ?? 0) / 1440; break;
      case 'sb': look.before = num ?? 0; break;
      case 'qc': look.align = 'center'; break;
      case 'qr': look.align = 'right'; break;
      case 'ql': case 'qj': look.align = undefined; break;
      case 'b': if (!entry) st.bold = yes; break;
      case 'i': if (!entry) st.italic = yes; break;
      case 'ul': if (!entry) st.underline = yes; break;
      case 'ulnone': st.underline = false; break;
      case 'strike': if (!entry) st.strike = yes; break;
      case 'caps': if (!entry) st.caps = yes; break;
      case 'deleted': st.deleted = yes; break;
      default: if (Object.hasOwn(CHARS, word)) put(CHARS[word]);
    }
  }
  if (runs.length) endPara();
  return { lines, title };
}

// ---------- out ----------

const tw = (inch: number) => Math.round(inch * 1440);
function esc(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (s[i] === '\\' || s[i] === '{' || s[i] === '}') out += `\\${s[i]}`;
    else if (c === 10) out += '\\line ';
    else if (c < 32) continue;
    else if (c < 128) out += s[i];
    else out += `\\u${c > 32767 ? c - 65536 : c}\\'3f`;
  }
  return out;
}
const TYPES = ['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'general', 'act', 'endact', 'lyrics', 'cast', 'sfx', 'music', 'video', 'audio'] as const;
const NAMES: Record<(typeof TYPES)[number], string> = { scene: 'Scene Heading', action: 'Action', character: 'Character', parenthetical: 'Parenthetical', dialogue: 'Dialogue', transition: 'Transition', shot: 'Shot', general: 'General', act: 'New Act', endact: 'End of Act', lyrics: 'Lyrics', cast: 'Cast List', sfx: 'SFX', music: 'Music', video: 'Video', audio: 'Audio' };

export function writeRtf(script: Script, o: DocOptions): Uint8Array {
  const { blocks, specs, title, paper } = blocksOf(script, o);
  const geom = (s: ElementSpec, left = s.left - 1, right = Math.max(0, paper.widthIn - 1 - s.right), before = s.spaceBefore) =>
    `\\li${tw(left)}\\ri${tw(right)}\\fi${tw(s.firstIndent ?? 0)}\\sb${before * 240}\\sl-${s.spacing * 240}\\slmult0${{ left: '\\ql', right: '\\qr', center: '\\qc' }[s.align]}`;
  const face = (s: ElementSpec) => `${s.bold ? '\\b' : ''}${s.italic ? '\\i' : ''}${s.uppercase ? '\\caps' : ''}${s.underline ? '\\ul' : ''}`;
  const runs = (rs: Run[]) => rs.map((r) => `{${r.bold ? '\\b' : ''}${r.italic ? '\\i' : ''}${r.underline ? '\\ul' : ''}${r.strike ? '\\strike' : ''}${r.bold || r.italic || r.underline || r.strike ? ' ' : ''}${esc(r.text)}}`).join('');
  const id = (b: Block) => TYPES.indexOf(b.p.type) + 1;
  const open = (b: Block, g: string, cell = false) => `\\pard\\plain${cell ? '\\intbl' : ''}\\s${id(b)}${['scene', 'character', 'parenthetical'].includes(b.p.type) ? '\\keepn' : ''}${!cell && b.spec.startsNewPage ? '\\pagebb' : ''}${g}\\f0\\fs24${face(b.spec)} `;
  const body: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b.pair) {
      body.push(`${open(b, geom(b.spec))}${b.number ? `${b.number}. ` : ''}${runs(b.p.runs)}\\par`);
      continue;
    }
    const pair = blocks.filter((x) => x.pair === b.pair);
    const av = b.p.type === 'video' || b.p.type === 'audio';
    const [inset, a, z] = av ? [0, 3.4, 6.5] : [0.5, 3.6, 6.5];
    const cell = (c: 1 | 2) => {
      const mine = pair.filter((x) => x.col === c);
      if (!mine.length) return '\\pard\\intbl\\cell';
      return mine.map((x, n) => `${open(x, geom({ ...x.spec, align: 'left', firstIndent: 0, spacing: 1 }, x.p.type === 'character' ? 0.8 : x.p.type === 'parenthetical' ? 0.4 : 0, 0.1, n && !x.spec.spaceBefore ? 0 : 1), true)}${runs(x.p.runs)}`).join('\\par\n') + '\\cell';
    };
    body.push(`\\trowd\\trgaph0\\trleft${tw(inset)}\\cellx${tw(a)}\\cellx${tw(z)}\n${cell(1)}\n${cell(2)}\n\\row`);
    i += pair.length - 1;
  }
  const t0 = TYPES.length + 1;
  const cover = title.length ? `${title.map((l) => `\\pard\\plain\\s${t0}\\sl-240\\slmult0${{ left: '\\ql', right: '\\qr', center: '\\qc' }[l.align]}\\f0\\fs24 ${runs([l])}\\par`).join('\n')}\n\\sect\\sectd\\pgnrestart\\pgnstarts1\\titlepg${o.pageNumbers ? HEADER : ''}\n` : `\\sectd\\titlepg${o.pageNumbers ? HEADER : ''}\n`;
  const sheet = TYPES.map((t, n) => `{\\s${n + 1}${geom(specs[t])}\\f0\\fs24${face(specs[t])}\\sbasedon0\\snext${TYPES.indexOf(specs[t].next as never) + 1} ${NAMES[t]};}`).join('\n');
  const out = `{\\rtf1\\ansi\\ansicpg1252\\uc1\\deff0{\\fonttbl{\\f0\\fmodern\\fprq1 Courier New;}}\n{\\stylesheet{\\s0\\f0\\fs24 Normal;}\n${sheet}\n{\\s${t0}\\f0\\fs24\\sbasedon0 Title Page;}}\n{\\info{\\title ${esc(script.title)}}}\n\\paperw${tw(paper.widthIn)}\\paperh${tw(paper.heightIn)}\\margl1440\\margr1440\\margt1440\\margb1440\\headery720\n${cover}${body.join('\n')}\n}`;
  return new TextEncoder().encode(out);
}
const HEADER = '{\\header\\pard\\plain\\qr\\f0\\fs24 {\\field{\\*\\fldinst PAGE}{\\fldrslt 2}}.\\par}';
