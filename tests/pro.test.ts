import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { findAll, replaceAll, replaceCurrent, selectNext } from '../src/editor/find';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { revisionPlugin } from '../src/editor/view';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { paginate } from '../src/layout/paginate';
import { makeParagraph, paragraphText, type ElementType } from '../src/model/types';
import { buildReport, formatEighths, parseHeading, reportCsv } from '../src/reports';

const P = (t: ElementType, s: string) => makeParagraph(t, s);
const script = [
  P('scene', 'INT. RUMAH NENEK — RUANG MAKAN — PAGI'),
  P('action', 'Sasmita makan.'),
  P('character', 'SASMITA'),
  P('dialogue', 'Nenek, ini apa?'),
  P('character', 'NENEK REKSA (V.O.)'),
  P('dialogue', 'Kunci buat nanti, Sas.'),
  P('scene', 'EXT. RUMAH NENEK — TERAS — SORE'),
  P('character', 'SASMITA'),
  P('parenthetical', '(pelan)'),
  P('dialogue', 'Nanti kapan?'),
];

describe('reports', () => {
  const r = buildReport(script, paginate(script));
  it('lists scenes with page and length, characters with speeches and words, locations', () => {
    expect(r.scenes.map((s) => [s.number, s.page, s.characters])).toEqual([['1', '1', ['SASMITA', 'NENEK REKSA']], ['2', '1', ['SASMITA']]]);
    expect(r.scenes.every((s) => s.eighths >= 1)).toBe(true);
    expect(r.characters).toEqual([
      { name: 'SASMITA', speeches: 2, words: 5, scenes: 2, firstPage: '1' },
      { name: 'NENEK REKSA', speeches: 1, words: 4, scenes: 1, firstPage: '1' },
    ]);
    expect(r.locations.map((l) => [l.location, l.setting, l.times])).toEqual([['RUMAH NENEK — RUANG MAKAN', 'INT.', ['PAGI']], ['RUMAH NENEK — TERAS', 'EXT.', ['SORE']]]);
    expect(r.minutes).toBe(1);
  });
  it('formats lengths and CSV', () => {
    expect(formatEighths(11)).toBe('1 3/8');
    expect(formatEighths(8)).toBe('1');
    expect(parseHeading('INT./EXT. MOBIL - MALAM')).toEqual({ setting: 'INT./EXT.', location: 'MOBIL', time: 'MALAM' });
    expect(reportCsv(r)).toContain('RUMAH NENEK — RUANG MAKAN,INT.,PAGI,1');
    expect(reportCsv(r)).toContain('"SASMITA, NENEK REKSA"');
  });
});

describe('find & replace', () => {
  const doc = scriptToDoc({ title: 't', paragraphs: script });
  const state = EditorState.create({ doc, schema });
  it('finds case-insensitively across paragraphs', () => {
    expect(findAll(doc, 'sasmita').length).toBe(3);
    expect(findAll(doc, 'Sasmita', true).length).toBe(1);
  });
  it('selects next, replaces one and all', () => {
    const s1 = state.apply(selectNext(state, 'nanti')!);
    expect(s1.doc.textBetween(s1.selection.from, s1.selection.to)).toBe('nanti');
    const s2 = s1.apply(replaceCurrent(s1, 'nanti', 'besok')!);
    expect(docToParagraphs(s2.doc).map(paragraphText)).toContain('Kunci buat besok, Sas.');
    const { tr, count } = replaceAll(state, 'SASMITA', 'SARI', true);
    expect(count).toBe(2);
    expect(docToParagraphs(state.apply(tr).doc).filter((p) => p.type === 'character').map(paragraphText)).toEqual(['SARI', 'NENEK REKSA (V.O.)', 'SARI']);
  });
});

describe('revision mode', () => {
  it('marks only the paragraphs that change while it is on', () => {
    setActiveScript({ revisionMode: { active: true, set: 2 } });
    const doc = scriptToDoc({ title: 't', paragraphs: script });
    let s = EditorState.create({ doc, schema, plugins: [revisionPlugin()] });
    const pos = 1 + doc.child(0).nodeSize + 'Sasmita makan'.length; // inside the action paragraph
    s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, pos)).insertText(' pelan'));
    const revs = docToParagraphs(s.doc).map((p) => p.revision ?? 0);
    expect(revs).toEqual([0, 2, 0, 0, 0, 0, 0, 0, 0, 0]);
    setActiveScript({ revisionMode: { active: false, set: 2 } });
    const s2 = s.apply(s.tr.insertText('x', 2));
    expect(docToParagraphs(s2.doc)[0].revision).toBeUndefined();
  });

  it('round-trips through FDX as RevisionID and prints an asterisk in the layout', () => {
    const revised = script.map((p, i) => (i === 3 ? { ...p, revision: 1 } : p));
    const xml = serializeFdx({ title: 't', paragraphs: revised });
    expect(xml).toContain('<Text RevisionID="1">Nenek, ini apa?</Text>');
    expect(xml).toContain('<Revisions');
    const back = parseFdx(xml).script.paragraphs;
    expect(back.map((p) => p.revision ?? 0)).toEqual([0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
    expect(back[3].runs[0].extra).toBeUndefined();
    const lines = paginate(back).pages[0].lines.filter((l) => l?.revision);
    expect(lines.map((l) => l!.text)).toEqual(['Nenek, ini apa?']);
  });
});
