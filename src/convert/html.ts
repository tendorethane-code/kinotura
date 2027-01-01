// Web pages: out as one file that looks like the script, in from Celtx, Google Docs and saved pages. Only the text and
// the class names of an opened page are read; nothing in it is ever shown or run.

import { DOMParser as XmlParser } from '@xmldom/xmldom';
import type { Run, Script, TitleLine } from '../model/types';
import type { ElementSpec } from '../model/elements';
import { blocksOf, type Block, type DocOptions } from './blocks';
import { elementOfStyle, type Raw } from './lines';
import { ConvertError } from './zip';

interface N {
  nodeType: number;
  nodeName: string;
  textContent: string | null;
  firstChild: N | null;
  nextSibling: N | null;
  getAttribute?(n: string): string | null;
}
function parse(text: string): N {
  // xmldom only where there is no browser (tests, tools): it wants well-formed pages.
  const doc = typeof DOMParser !== 'undefined' ? new DOMParser().parseFromString(text, 'text/html') : new XmlParser().parseFromString(text, 'text/html');
  const root = doc.documentElement as unknown as N | null;
  if (!root) throw new ConvertError('Halaman ini tidak bisa dibaca.');
  return root;
}
const BLOCK = /^(p|div|li|h[1-6]|tr|td|th|section|article|blockquote|pre|ul|ol|table|tbody|center|main|header|footer|dt|dd|dl)$/;
const inches = (v: string): number => {
  const m = /(-?[\d.]+)\s*(in|pt|px|cm|em|ch)/.exec(v);
  return m ? Number(m[1]) / { in: 1, pt: 72, px: 96, cm: 2.54, em: 6, ch: 10 }[m[2] as 'in'] : 0;
};

export function readHtml(text: string): { lines: Raw[]; title: TitleLine[] } {
  const lines: Raw[] = [];
  const title: TitleLine[] = [];
  interface Ctx {
    cls: string;
    x: number;
    align?: 'center' | 'right';
    style: Omit<Run, 'text'>;
    pre?: boolean;
    gap?: boolean;
  }
  let runs: Run[] = [];
  let at: Ctx | null = null;
  const flush = () => {
    const t = runs.map((r) => r.text).join('');
    if (at && (t.trim() || at.cls.includes('title-line'))) {
      if (at.cls.split(/\s+/).includes('title-line')) title.push({ text: t.trim(), align: at.align ?? 'left', ...(runs.length && runs.every((r) => r.bold) ? { bold: true } : {}) });
      else {
        const type = at.cls.split(/\s+/).map(elementOfStyle).find(Boolean);
        lines.push({ runs, x: 1.5 + at.x, align: at.align, type, gap: at.gap });
      }
    } else if (at) lines.push({ runs: [], x: 0 });
    runs = [];
  };
  const walk = (el: N, ctx: Ctx) => {
    for (let c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        const raw = c.textContent ?? '';
        const t = ctx.pre ? raw : raw.replace(/[ \t\r\n]+/g, ' ');
        const last = runs[runs.length - 1]?.text;
        const text = !ctx.pre && t.startsWith(' ') && (!last || /\s$/.test(last)) ? t.slice(1) : t;
        at ??= ctx;
        if (text) runs.push({ text, ...ctx.style });
        continue;
      }
      if (c.nodeType !== 1) continue;
      const name = c.nodeName.toLowerCase();
      if (/^(script|style|head|title|noscript|template|svg|iframe|object|select|textarea|button|nav)$/.test(name)) continue;
      if (name === 'br') {
        runs.push({ text: '\n' });
        continue;
      }
      const css = (c.getAttribute?.('style') ?? '').toLowerCase();
      const cls = c.getAttribute?.('class') ?? '';
      // Marked as not part of the text, by our own pages.
      if (/\bno-import\b/.test(cls)) continue;
      const style = { ...ctx.style };
      if (/^(b|strong)$/.test(name) || /font-weight:\s*(bold|[6-9]00)/.test(css)) style.bold = true;
      if (/^(i|em)$/.test(name) || /font-style:\s*italic/.test(css)) style.italic = true;
      if (name === 'u' || /text-decoration[^;]*underline/.test(css)) style.underline = true;
      if (/^(s|del|strike)$/.test(name) || /text-decoration[^;]*line-through/.test(css)) style.strike = true;
      if (!BLOCK.test(name)) {
        walk(c, { ...ctx, style });
        continue;
      }
      const align = /text-align:\s*center/.test(css) || name === 'center' || c.getAttribute?.('align') === 'center' ? 'center' : /text-align:\s*(right|end)/.test(css) ? 'right' : ctx.align;
      const left = /margin-left:\s*([^;]+)/.exec(css) ?? /margin:\s*\S+\s+\S+\s+\S+\s+([^;]+)/.exec(css);
      const indent = /text-indent:\s*([^;]+)/.exec(css);
      const sub: Ctx = { cls: cls || ctx.cls, x: ctx.x + (left ? inches(left[1]) : 0) + (indent ? inches(indent[1]) : 0), align, style, pre: ctx.pre || name === 'pre', gap: /^(h[1-6])$/.test(name) };
      if (runs.length) flush();
      at = null;
      walk(c, sub);
      at ??= sub;
      // A paragraph that only held other paragraphs is not an empty line.
      if (runs.length || (!hasBlock(c) && name !== 'tr')) flush();
      at = null;
    }
  };
  const hasBlock = (el: N): boolean => {
    for (let c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (BLOCK.test(c.nodeName.toLowerCase()) || hasBlock(c))) return true;
    return false;
  };
  walk(parse(text), { cls: '', x: 0, style: {} });
  flush();
  // One block with line breaks in it is a list of lines.
  const typed = lines.some((l) => l.type);
  if (!typed) {
    const cut = lines.flatMap((l) => splitLines(l));
    return { lines: cut, title };
  }
  return { lines, title };
}
function splitLines(l: Raw): Raw[] {
  if (!l.runs.some((r) => r.text.includes('\n'))) return [l];
  const out: Raw[] = [{ ...l, runs: [] }];
  for (const r of l.runs) {
    r.text.split('\n').forEach((t, i) => {
      if (i) out.push({ ...l, runs: [], gap: false });
      if (t) out[out.length - 1].runs.push({ ...r, text: t });
    });
  }
  return out.map((x) => {
    const lead = /^[ \u00a0]*/.exec(x.runs[0]?.text ?? '')![0].length;
    return { ...x, x: l.x + lead * 0.1 };
  });
}

// ---------- out ----------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The names Celtx uses for the elements it has, so its import recognises the page too (UNVERIFIED there). */
const CLASS: Record<string, string> = { scene: 'sceneheading', dialogue: 'dialog' };
const cls = (t: string) => CLASS[t] ?? t;

export function writeHtml(script: Script, o: DocOptions): string {
  const { blocks, specs, title, paper } = blocksOf(script, o);
  const runs = (rs: Run[]) =>
    rs
      .map((r) => {
        let t = esc(r.text).replace(/\n/g, '<br/>');
        if (r.bold) t = `<b>${t}</b>`;
        if (r.italic) t = `<i>${t}</i>`;
        if (r.underline) t = `<u>${t}</u>`;
        if (r.strike) t = `<s>${t}</s>`;
        return t;
      })
      .join('');
  const rule = (s: ElementSpec) =>
    `margin: ${s.spaceBefore}lh ${((paper.widthIn - 1 - s.right) * 10).toFixed(1)}ch 0 ${((s.left - 1.5) * 10).toFixed(1)}ch; ${s.firstIndent ? `text-indent: ${(s.firstIndent * 10).toFixed(1)}ch; ` : ''}text-align: ${s.align}; ${s.spacing > 1 ? `line-height: ${s.spacing * 1.2}; ` : ''}${s.uppercase ? 'text-transform: uppercase; ' : ''}${s.bold ? 'font-weight: bold; ' : ''}${s.italic ? 'font-style: italic; ' : ''}${s.underline ? 'text-decoration: underline; ' : ''}`;
  const para = (b: Block) => {
    const own = b.spec !== specs[b.p.type] ? ` style="${rule(b.spec)}"` : '';
    return `<p class="${cls(b.p.type)}"${own}>${b.number ? `<span class="no no-import">${esc(b.number)}</span>` : ''}${runs(b.p.runs)}</p>`;
  };
  const body: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b.pair) {
      body.push(para(b));
      continue;
    }
    const pair = blocks.filter((x) => x.pair === b.pair);
    const col = (c: 1 | 2) => `<div>${pair.filter((x) => x.col === c).map((x) => para({ ...x, spec: specs[x.p.type] })).join('')}</div>`;
    body.push(`<div class="pair">${col(1)}${col(2)}</div>`);
    i += pair.length - 1;
  }
  const used = new Set(blocks.map((b) => b.p.type));
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${esc(script.title)}</title>
<style>
body { margin: 0; background: #ecebe8; color: #1b1a18; font: 16px/1.2 'Courier Prime', 'Courier New', Courier, monospace; }
main { box-sizing: border-box; max-width: 85ch; margin: 24px auto; padding: 60px 0 60px 15ch; background: #fff; box-shadow: 0 1px 8px rgb(0 0 0 / .12); }
p { position: relative; min-height: 1lh; overflow-wrap: break-word; }
.title-page { min-height: 90vh; margin: 0 10ch 60px -5ch; border-bottom: 1px solid #ddd; }
.title-page p { margin: 0; white-space: pre-wrap; }
.no { position: absolute; right: calc(100% + 1ch); }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 2ch; margin: 1lh 10ch 0 0; }
.pair p { margin: 0 !important; }
.pair .character { margin-left: 8ch !important; } .pair .parenthetical { margin-left: 4ch !important; }
.pair p + .video, .pair p + .audio { margin-top: 1lh !important; }
${[...used].map((t) => `.${cls(t)} { ${rule(specs[t])}}`).join('\n')}
@media (max-width: 700px) {
  main { margin: 0; padding: 24px 16px 60px 6ch; }
  .title-page { margin: 0 0 40px -3ch; min-height: 0; }
  p { margin-left: 0 !important; margin-right: 0 !important; }
  .character { margin-left: 22% !important; } .parenthetical { margin-left: 14% !important; } .dialog { margin: 0 8% !important; }
}
@media print { body { background: #fff; } main { box-shadow: none; margin: 0; padding-top: 0; } .title-page { break-after: page; border: 0; } .sceneheading, .character { break-after: avoid; } }
@media (prefers-color-scheme: dark) { @media screen { body { background: #121214; color: #e8e6e1; } main { background: #1b1b1f; } .title-page { border-color: #333; } } }
</style>
</head>
<body>
<main>
${title.length ? `<div class="title-page">\n${title.map((l) => `<p class="title-line" style="text-align: ${l.align}">${runs([l])}</p>`).join('\n')}\n</div>\n` : ''}${body.join('\n')}
</main>
</body>
</html>
`;
}
