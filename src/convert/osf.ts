// Open Screenplay Format: what Fade In saves (.fadein is a zip with document.xml) and some other programs export.

import { looksLikeSceneHeading } from '../model/elements';
import { newId, type Comment, type ElementType, type Paragraph, type Run, type Script, type TitleFields } from '../model/types';
import { joinRuns, elementOfStyle } from './lines';
import { attr, kid, kids, parseXml, type El } from './xml';
import { ConvertError } from './zip';

const yes = (v: string | undefined) => v === '1' || v === 'true' || v === 'yes';

/** In the older version styles stand as tags inside the text; fonts, sizes and colours are left out. */
function inline(text: string, base: Omit<Run, 'text'>): Run[] {
  const out: Run[] = [];
  const now = { ...base };
  for (const part of text.split(/(<\/?(?:b|i|u|s|font|size|bgcolor|color|br)\b[^>]*>)/i)) {
    const m = /^<(\/?)(b|i|u|s|br)\b/i.exec(part);
    if (m) {
      const k = { b: 'bold', i: 'italic', u: 'underline', s: 'strike' }[m[2].toLowerCase()] as 'bold' | undefined;
      if (!k) out.push({ text: '\n', ...now });
      else if (m[1]) delete now[k];
      else now[k] = true;
    } else if (part && !/^<\/?(font|size|bgcolor|color)\b/i.test(part)) out.push({ text: part, ...now });
  }
  return out;
}

export function readOsf(xml: string, title: string): { script: Script; warnings: string[] } {
  const root = parseXml(xml).documentElement!;
  const list = kid(root, 'paragraphs');
  if (!list) throw new ConvertError('File ini bukan naskah Fade In atau Open Screenplay Format.');
  const paragraphs: Paragraph[] = [];
  const comments: Comment[] = [];
  let group = 0;
  let inDual = false;
  const read = (p: El) => {
    const style = kid(p, 'style');
    const name = attr(style, 'basestyle') ?? attr(style, 'baseStyleName') ?? attr(style, 'basestylename') ?? attr(style, 'name');
    let type: ElementType = elementOfStyle(name) ?? 'action';
    let runs = joinRuns(
      kids(p, 'text').flatMap((t) => {
        const base: Omit<Run, 'text'> = {};
        if (yes(attr(t, 'bold'))) base.bold = true;
        if (yes(attr(t, 'italic'))) base.italic = true;
        if (yes(attr(t, 'underline'))) base.underline = true;
        if (yes(attr(t, 'strikethrough')) || yes(attr(t, 'strike'))) base.strike = true;
        return inline(t.textContent ?? '', base);
      }),
    );
    const plain = runs.map((r) => r.text).join('');
    if (!plain.trim() && type !== 'scene') return;
    if (type === 'parenthetical' && !plain.trim().startsWith('(')) runs = joinRuns([{ text: '(' }, ...runs, { text: ')' }]);
    if (type === 'action' && !name && looksLikeSceneHeading(plain)) type = 'scene';
    const para: Paragraph = { id: newId(), type, runs };
    const no = attr(p, 'number') ?? attr(p, 'sceneNumber') ?? attr(p, 'scene_number');
    if (no && type === 'scene') para.extraAttrs = { Number: no };
    const dual = yes(attr(style, 'dualdialogue') ?? attr(style, 'dualDialogue') ?? attr(p, 'dualdialogue') ?? attr(p, 'dualDialogue'));
    if (dual) {
      if (!inDual) group++;
      para.dualGroup = group;
    }
    inDual = dual;
    const synopsis = attr(p, 'synopsis')?.trim();
    if (synopsis && type === 'scene') para.card = { summary: strip(synopsis), edited: true };
    paragraphs.push(para);
    const note = attr(p, 'note')?.trim();
    if (note) comments.push({ id: newId(), para: para.id, text: strip(note), at: Date.now() });
  };
  const strip = (s: string) => inline(s, {}).map((r) => r.text).join('');
  kids(list, 'para').forEach(read);
  // A dual dialogue marked only on its second speaker: the speech before it belongs to it.
  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    if (!p.dualGroup || p.type !== 'character' || paragraphs[i - 1]?.dualGroup === p.dualGroup) continue;
    let end = i + 1;
    while (['parenthetical', 'dialogue', 'lyrics'].includes(paragraphs[end]?.type)) paragraphs[end++].dualGroup = p.dualGroup;
    if (paragraphs[end]?.type === 'character' && paragraphs[end].dualGroup === p.dualGroup) continue;
    let k = i - 1;
    while (k >= 0 && ['parenthetical', 'dialogue', 'lyrics'].includes(paragraphs[k].type)) k--;
    if (paragraphs[k]?.type === 'character') for (let j = k; j < i; j++) paragraphs[j].dualGroup = p.dualGroup;
    else for (let j = i; j < end; j++) delete paragraphs[j].dualGroup;
  }
  const f: TitleFields = {};
  const info = kid(root, 'info');
  const real = (v: string | undefined) => (v && !/^(untitled|written by)$/i.test(v.trim()) ? strip(v).trim() : undefined);
  f.title = real(attr(info, 'title'));
  f.author = real(attr(info, 'written_by') ?? attr(info, 'writtenBy'));
  f.contact = real(attr(info, 'contact'));
  f.draftDate = real(attr(info, 'drafts') ?? attr(info, 'draft'));
  const MARKS: Record<string, keyof TitleFields> = { title: 'title', author: 'author', draft: 'draftDate', contact: 'contact', copyright: 'notes' };
  for (const p of kids(kid(root, 'titlepage') ?? kid(root, 'titlePage'), 'para')) {
    const key = MARKS[(attr(p, 'bookmark') ?? '').toLowerCase()];
    const t = kids(p, 'text').map((x) => strip(x.textContent ?? '')).join('').trim();
    if (key && t) f[key] = f[key] && f[key] !== t ? `${f[key]}\n${t}` : t;
  }
  for (const k of Object.keys(f) as (keyof TitleFields)[]) if (!f[k]) delete f[k];
  const script: Script = { title: f.title || title, format: 'film', paragraphs };
  if (Object.keys(f).length) script.titlePage = { fields: { title, ...f }, edited: true };
  if (comments.length) script.comments = comments;
  return { script, warnings: [] };
}
