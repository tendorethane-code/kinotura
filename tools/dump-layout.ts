// Print Kinotura's layout of an .fdx as JSON lines (page, line, x inches, text), for comparing with
// a reference PDF: npx tsx tools/dump-layout.ts script.fdx > layout.json
import { readFileSync } from 'node:fs';
import { parseFdx } from '../src/fdx/fdx';
import { paginate } from '../src/layout/paginate';
import { specsFor } from '../src/model/elements';

const { script } = parseFdx(readFileSync(process.argv[2], 'utf8'));
const print = { ...script.print, ...(process.env.AUTO_CONTD === 'off' ? { autoContd: false } : {}), ...(process.env.WD === '1' ? { grid: 'writerduet' as const } : {}) };
const layout = paginate(script.paragraphs, { specs: specsFor(script), print, ...(process.env.CHAR_SLACK ? { charSlack: Number(process.env.CHAR_SLACK) } : {}) });
const out = layout.pages.map((p) =>
  p.lines.map((l, i) => (l && l.text ? { line: i, x: Number(l.left.toFixed(2)), text: l.text } : null)).filter(Boolean),
);
process.stdout.write(JSON.stringify(out));
