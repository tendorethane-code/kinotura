// Dual dialogue: the command, side-by-side pagination, PDF, .fdx.

import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { toggleDual } from '../src/editor/commands';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { DUAL_COLUMNS, paginate } from '../src/layout/paginate';
import { layoutToPdf } from '../src/pdf/export';
import { LINES_PER_PAGE } from '../src/model/elements';
import { makeParagraph, type ElementType, type Paragraph } from '../src/model/types';

const P = (t: ElementType, s: string) => makeParagraph(t, s);
const speeches = () => [
  P('action', 'Dua orang bicara bersamaan.'),
  P('character', 'ANI'),
  P('dialogue', 'Aku duluan!'),
  P('character', 'BUDI'),
  P('parenthetical', '(bersamaan)'),
  P('dialogue', 'Bukan, aku yang duluan, dari tadi aku sudah di sini menunggu giliran.'),
  P('action', 'Hening.'),
];

function withCursor(ps: Paragraph[], index: number) {
  const doc = scriptToDoc({ title: 't', paragraphs: ps });
  let pos = 0;
  for (let k = 0; k < index; k++) pos += doc.child(k).nodeSize;
  const s = EditorState.create({ doc, schema });
  return s.apply(s.tr.setSelection(TextSelection.create(doc, pos + 1)));
}
const groups = (s: EditorState) => docToParagraphs(s.doc).map((p) => p.dualGroup ?? 0);

describe('dual dialogue command (Ctrl+D)', () => {
  it('pairs the speech at the cursor with the next one, and undoes it', () => {
    let s = withCursor(speeches(), 1);
    expect(toggleDual(s, (tr) => (s = s.apply(tr)))).toBe(true);
    expect(groups(s)).toEqual([0, 1, 1, 1, 1, 1, 0]);
    expect(toggleDual(s, (tr) => (s = s.apply(tr)))).toBe(true);
    expect(groups(s)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it('from the second speech it pairs with the one before; elsewhere it does nothing', () => {
    let s = withCursor(speeches(), 5);
    expect(toggleDual(s, (tr) => (s = s.apply(tr)))).toBe(true);
    expect(groups(s)).toEqual([0, 1, 1, 1, 1, 1, 0]);
    expect(toggleDual(withCursor(speeches(), 0), () => undefined)).toBe(false);
  });
});

describe('dual dialogue layout', () => {
  const ps = speeches().map((p, i) => (i >= 1 && i <= 5 ? { ...p, dualGroup: 1 } : p));
  it('prints two columns side by side, as tall as the longer one', () => {
    const lines = paginate(ps).pages[0].lines.filter((l) => l);
    const rows = lines.filter((l) => l!.para >= 1 && l!.para <= 5);
    // Right column: cue, parenthetical, dialogue in 2.9in (29 chars) = 3 lines + 1 + 1 = 5 rows.
    expect(rows.length).toBe(5);
    expect(rows[0]!.text).toBe('ANI');
    expect(rows[0]!.right?.text).toBe('BUDI');
    expect(rows[1]!.text).toBe('Aku duluan!');
    expect(rows[1]!.right?.text).toBe('(bersamaan)');
    expect(rows[0]!.left).toBeCloseTo(DUAL_COLUMNS[0][0] + 0.8);
    expect(rows[0]!.right!.left).toBeCloseTo(DUAL_COLUMNS[1][0] + 0.8);
    expect(rows.slice(2).every((r) => !r!.text && r!.right?.text)).toBe(true);
    // Stacked it would have taken 7 lines (cue, line, blank, cue, paren, 2 lines).
    expect(paginate(ps.map(({ dualGroup: _g, ...p }) => p)).pages[0].lines.filter((l) => l && l.para >= 1 && l.para <= 5).length).toBeGreaterThan(5);
  });
  it('moves to the next page whole when it does not fit', () => {
    const filler = Array.from({ length: LINES_PER_PAGE / 2 - 1 }, (_, i) => P('action', `Baris ${i}.`));
    const l = paginate([...filler, ...ps]);
    expect(l.breaks[0].para).toBe(filler.length + 1);
  });
  it('round-trips through .fdx as one <DualDialogue> and exports a PDF', async () => {
    const xml = serializeFdx({ title: 't', paragraphs: ps });
    expect(xml.match(/<DualDialogue>/g)).toHaveLength(1);
    const back = parseFdx(xml).script.paragraphs;
    expect(back.map((p) => (p.dualGroup ? 1 : 0))).toEqual([0, 1, 1, 1, 1, 1, 0]);
    const bytes = await layoutToPdf(paginate(ps));
    expect(bytes.length).toBeGreaterThan(1000);
  });
  it('a dual dialogue taller than a page is printed as two ordinary speeches, never cut silently', () => {
    const long = Array.from({ length: 200 }, (_, i) => `Kalimat ${i}.`).join(' ');
    const big = [P('character', 'ANI'), P('dialogue', 'Pendek.'), P('character', 'BUDI'), P('dialogue', long)].map((p) => ({ ...p, dualGroup: 3 }));
    const l = paginate(big);
    expect(l.pages.flatMap((pg) => pg.lines).some((x) => x?.right)).toBe(false);
    expect(l.pages.length).toBeGreaterThan(1);
    expect(l.pages[1].lines.find((x) => x)?.text).toContain("BUDI (CONT'D)");
  });
});
