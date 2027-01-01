// Plain text that looks like the printed page, and back.

import { paginate, pageName, type Line } from '../layout/paginate';
import { paperOf, specsFor } from '../model/elements';
import { titleLines } from '../model/titlepage';
import type { Script } from '../model/types';
import type { DocOptions } from './blocks';
import type { Raw } from './lines';

const put = (row: string, at: number, text: string) => (row.length < at ? row.padEnd(at) : row.length ? `${row} ` : row) + text;
const col = (inch: number) => Math.max(0, Math.round((inch - 1.5) * 10)) + 5;

export function writeText(script: Script, o: DocOptions): string {
  const specs = specsFor(script);
  const paper = paperOf(script.print);
  const out: string[] = [];
  if (o.title) {
    const lines = titleLines(script.titlePage, paper.lines);
    for (const l of lines) {
      const room = 60 - l.text.length;
      out.push((' '.repeat(5 + Math.max(0, l.align === 'center' ? Math.floor(room / 2) : l.align === 'right' ? room : 0)) + l.text).trimEnd());
    }
    if (lines.length) out.push('', '');
  }
  const layout = paginate(script.paragraphs, { specs, print: { ...script.print, sceneNumbers: o.sceneNumbers } });
  layout.pages.forEach((page, i) => {
    if (o.pageNumbers && i) out.push('', `${' '.repeat(60)}${pageName(layout, i)}.`, '');
    for (const l of page.lines) {
      if (!l) {
        out.push('');
        continue;
      }
      let row = l.sceneNumber ? l.sceneNumber.padEnd(4) : '';
      const add = (x: Line) => void (x.text && (row = put(row, col(x.left), x.text)));
      add(l);
      if (l.right) add(l.right);
      if (l.sceneNumber) row = put(row, 66, l.sceneNumber);
      out.push(row.trimEnd());
    }
    if (!o.pageNumbers && i < layout.pages.length - 1) out.push('');
  });
  return `${out.join('\n').replace(/\n{5,}/g, '\n\n\n\n')}\n`;
}

/** Was this text laid out with spaces (printed to text by a script program), rather than typed as Fountain? */
export function isLaidOut(text: string): boolean {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const deep = lines.filter((l) => /^(\t| {8,})\S/.test(l)).length;
  return lines.length > 5 && deep > lines.length * 0.15;
}

const PAGE_NO = /^\s*(-\s*)?\d{1,3}[A-Z]?\.?(\s*-)?\s*$/;

export function readLaidOut(text: string): Raw[] {
  const out: Raw[] = [];
  let page = 1;
  const rows = text.replace(/\r\n?/g, '\n').split('\n');
  let top = false;
  rows.forEach((line, i) => {
    if (line.includes('\f')) {
      page++;
      top = true;
      line = line.replace(/\f/g, '');
    }
    const t = line.replace(/\t/g, '    ');
    if (!t.trim()) return void out.push({ runs: [], x: 0, page });
    // A lone number far to the right, or next to a page end.
    if (PAGE_NO.test(t) && (/^ {30,}/.test(t) || top || !rows[i + 1]?.trim())) {
      if (!top) page++;
      top = true;
      return;
    }
    let lead = /^ */.exec(t)![0].length;
    let body = t.trim();
    let number: string | undefined;
    const m = /^([A-Z]{0,2}\d{1,4}[A-Z]{0,2})\.?\s+((?:INT|EXT|EKST|EST|I\/E)\b.*?)(?:\s{2,}\1\.?)?$/i.exec(body);
    if (m) {
      number = m[1];
      lead += body.indexOf(m[2]);
      body = m[2];
    }
    // Two columns on one row (dual dialogue) are left as they are: one line with a wide gap in it.
    out.push({ runs: [{ text: body }], x: lead * 0.1, top, page, ...(number ? { number } : {}) });
    top = false;
  });
  return out;
}
