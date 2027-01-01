import { describe, expect, it } from 'vitest';
import { EditorState } from 'prosemirror-state';
import { applyFix } from '../src/editor/fixes';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { checkScript, cueName, similarNames, similarPlaces, type HealthIssue } from '../src/health';
import { makeParagraph, paragraphText, type ElementType, type Paragraph } from '../src/model/types';

const P = (t: ElementType, s: string) => makeParagraph(t, s);

describe('cek kesehatan naskah', () => {
  it('cue names lose extensions', () => {
    expect(cueName("RANI (V.O.) (CONT'D)")).toBe('RANI');
  });
  it('similar names: typos yes, short or different names no', () => {
    expect(similarNames('BUDI', 'BUDY')).toBe(true);
    expect(similarNames('BUDI', 'BUDDY')).toBe(true);
    expect(similarNames('ANA', 'ANI')).toBe(false);
    expect(similarNames('TARA', 'OPA')).toBe(false);
    expect(similarNames('GABRIELLA', 'GABRIELLE')).toBe(true);
    // numbered roles are separate characters
    expect(similarNames('PELAYAN', 'PELAYAN 2')).toBe(false);
    expect(similarNames('POLISI 1', 'POLISI 2')).toBe(false);
    expect(similarNames('PELAYAN 2', 'PELAYNA 2')).toBe(true);
  });
  it('finds a typo name, a cue without lines, dialogue without a cue, an empty heading and a long scene', () => {
    const ps = [
      P('scene', 'INT. DAPUR - MALAM'),
      P('character', 'BUDI'), P('dialogue', 'Halo.'),
      P('character', 'BUDI'), P('dialogue', 'Lagi.'),
      P('character', 'BUDY'), P('dialogue', 'Salah ketik.'),
      P('character', 'RANI'),
      P('action', 'Hening.'),
      P('dialogue', 'Siapa ini?'),
      P('scene', ''),
    ];
    const issues = checkScript(ps, [{ para: 0, eighths: 50, number: '1' }]);
    const kinds = issues.map((i) => i.kind).sort();
    expect(kinds).toEqual(['cue', 'heading', 'long', 'names', 'orphan']);
    expect(issues.find((i) => i.kind === 'names')).toMatchObject({ para: 5 });
    expect(issues.find((i) => i.kind === 'cue')).toMatchObject({ para: 7 });
    expect(issues.find((i) => i.kind === 'orphan')).toMatchObject({ para: 9 });
  });
  it('a clean script has no issues', () => {
    expect(checkScript([P('scene', 'INT. A - MALAM'), P('character', 'RANI'), P('parenthetical', '(pelan)'), P('dialogue', 'Halo.')])).toEqual([]);
  });
  it('a scene of exactly 5 pages is fine, 5 1/8 is reported with its real length', () => {
    const ps = [P('scene', 'INT. A - MALAM'), P('action', 'Hening.')];
    expect(checkScript(ps, [{ para: 0, eighths: 40, number: '7' }])).toEqual([]);
    expect(checkScript(ps, [{ para: 0, eighths: 41, number: '7' }]).map((i) => i.text)).toEqual(['Scene 7 sepanjang 5 1/8 halaman.']);
  });
  it('names: one letter apart anywhere, two only with the same start', () => {
    expect(similarNames('SARAH', 'FARAH')).toBe(true); // one letter: worth a look
    expect(similarNames('MARNI', 'MARTA')).toBe(true); // two letters, same first three
    expect(similarNames('RINTO', 'SINTA')).toBe(false); // two letters, different start
    expect(similarNames('RANI', 'RANIANA')).toBe(false); // three letters
  });
  it('dual dialogue (two speeches side by side) is not a problem', () => {
    const ps = [P('scene', 'INT. A - MALAM'), P('character', 'RANI'), P('dialogue', 'Aku.'), P('character', 'BIMO'), P('dialogue', 'Kamu.')];
    ps.slice(1).forEach((p) => (p.dualGroup = 1));
    expect(checkScript(ps)).toEqual([]);
  });
  it('unusual imports: empty lines inside a speech are ignored, a cue with only an empty line is reported', () => {
    expect(checkScript([P('character', 'RANI'), P('action', ''), P('dialogue', 'Halo.'), P('action', ' '), P('parenthetical', '(pelan)'), P('dialogue', 'Ya.')]).map((i) => i.kind)).toEqual(['blank']);
    expect(checkScript([P('character', 'RANI'), P('dialogue', ''), P('action', 'Pergi.')]).map((i) => i.kind)).toEqual(['cue', 'blank']);
    expect(checkScript([P('dialogue', 'Tanpa nama.')]).map((i) => i.kind)).toEqual(['orphan']);
    expect(checkScript([P('character', '(V.O.)'), P('dialogue', 'Suara.')])).toEqual([]);
  });
});

describe('the same thing written in two ways', () => {
  const H = (...h: string[]) => h.map((x) => P('scene', x));
  const kinds = (ps: Paragraph[], o = {}) => checkScript(ps, [], o).map((i) => i.kind);
  /** The script after pressing "Betulkan" on this issue. */
  const fixed = (ps: Paragraph[], x: HealthIssue) => {
    const st = EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }) });
    return docToParagraphs(applyFix(st, x.fix!)!.doc);
  };
  /** Every issue with a fix is gone after it, and no new one comes of it. */
  const allFixable = (ps: Paragraph[]) => {
    for (let n = 0; n < 20; n++) {
      const x = checkScript(ps).find((i) => i.fix);
      if (!x) return ps;
      const before = checkScript(ps).length;
      ps = fixed(ps, x);
      expect(checkScript(ps).length, x.text).toBeLessThan(before);
      expect(checkScript(ps).some((i) => i.key === x.key && i.text === x.text)).toBe(false);
    }
    throw new Error('tidak pernah selesai');
  };

  it('places: a slip yes; numbers, other owners and other rooms no', () => {
    expect(similarPlaces('RUMAH SAKIT', 'RUMAHSAKIT')).toBe(true);
    expect(similarPlaces('KAMAR RATIH', 'KAMAR  RATIH.')).toBe(true);
    expect(similarPlaces('WARUNG KOPI', 'WARUNG KOPPI')).toBe(true);
    expect(similarPlaces('KAMAR 1', 'KAMAR 2')).toBe(false);
    expect(similarPlaces('RUMAH RATIH', 'RUMAH RATIA', new Set(['RATIH', 'RATIA']))).toBe(false);
    expect(similarPlaces('RUMAH', 'RUMAH RATIH')).toBe(false);
    expect(similarPlaces('DAPUR', 'DAPUR')).toBe(false);
  });

  it('a misspelt place is put right in the headings that have it, nothing else', () => {
    const ps = [...H('INT. WARUNG KOPI - PAGI', 'EXT. JALAN - PAGI', 'INT. WARUNG KOPI - MALAM', 'int. warung koppi - malam'), P('action', 'Papan: WARUNG KOPPI.')];
    const x = checkScript(ps).find((i) => i.kind === 'place')!;
    expect(x).toMatchObject({ para: 3, fixLabel: 'Jadikan WARUNG KOPI' });
    expect(fixed(ps, x).map(paragraphText).slice(2)).toEqual(['INT. WARUNG KOPI - MALAM', 'int. WARUNG KOPI - malam', 'Papan: WARUNG KOPPI.']);
  });

  it('times: two languages, a slip, and a scene without one where the others have it', () => {
    const ps = H('INT. A - MALAM', 'INT. B - MALAM', 'INT. C - NIGHT', 'INT. D - MALM', 'INT. E - MALAM HARI', 'INT. F');
    const found = checkScript(ps);
    expect(found.map((i) => i.kind).sort()).toEqual(['notime', 'time', 'timelang']);
    expect(allFixable(ps).map(paragraphText)).toEqual(['INT. A - MALAM', 'INT. B - MALAM', 'INT. C - MALAM', 'INT. D - MALAM', 'INT. E - MALAM HARI', 'INT. F']);
    expect(kinds(H('INT. A', 'INT. B', 'INT. C - MALAM'))).toEqual([]); // most do without: then it is the style
  });

  it('a place named like a time is not changed with it', () => {
    const ps = H('INT. KLUB NIGHT OWL - NIGHT', 'INT. A - MALAM', 'INT. B - MALAM');
    expect(allFixable(ps).map(paragraphText)[0]).toBe('INT. KLUB NIGHT OWL - MALAM');
  });

  it('INT./EXT.: another spelling, a forgotten dot, none at all', () => {
    const ps = H('EXT. A - PAGI', 'EXT. B - PAGI', 'EKST. C - PAGI', 'INT D - PAGI', 'E - PAGI', 'INT. F - PAGI', 'INT./EXT. MOBIL - PAGI', 'INT/EXT MOBIL - SORE');
    expect(kinds(ps).sort()).toEqual(['nosetting', 'nosetting', 'setting', 'setting']);
    expect(allFixable(ps).map(paragraphText).slice(2)).toEqual(['EXT. C - PAGI', 'INT. D - PAGI', 'E - PAGI', 'INT. F - PAGI', 'INT./EXT. MOBIL - PAGI', 'INT./EXT. MOBIL - SORE']);
  });

  it('names and extensions', () => {
    const cue = (c: string, d = 'Ya.') => [P('character', c), P('dialogue', d)];
    const ps = [...cue('BUDI (V.O.)'), ...cue('BUDI (V.O.)'), ...cue('BUDY (VO)', 'Budy di sini.'), ...cue("SARI (CONT'D)"), ...cue('SARI (CONT’D)')];
    expect(kinds(ps)).toEqual(['names', 'extension']);
    const now = allFixable(ps);
    expect(now.filter((p) => p.type === 'character').map(paragraphText)).toEqual(['BUDI (V.O.)', 'BUDI (V.O.)', 'BUDI (V.O.)', "SARI (CONT'D)", 'SARI (CONT’D)']);
    expect(paragraphText(now[5])).toBe('Budy di sini.'); // what people say is theirs
  });

  it('format: brackets, a heading or transition typed as action, empty lines', () => {
    const ps = [P('scene', 'INT. A - PAGI'), P('action', 'INT. B - MALAM'), P('action', ''), P('character', 'SARI'), P('parenthetical', 'pelan'), P('dialogue', 'Ya.'), P('action', 'CUT TO:'), P('action', 'DOR!'), P('action', '')];
    expect(kinds(ps).sort()).toEqual(['blank', 'element', 'element', 'parens']);
    expect(allFixable(ps).map((p) => `${p.type}:${paragraphText(p)}`)).toEqual(['scene:INT. A - PAGI', 'scene:INT. B - MALAM', 'character:SARI', 'parenthetical:(pelan)', 'dialogue:Ya.', 'transition:CUT TO:', 'action:DOR!', 'action:']);
  });

  it('bold words around a fix stay bold', () => {
    const p: Paragraph = { ...P('scene', ''), runs: [{ text: 'INT. ' }, { text: 'WARUNG', bold: true }, { text: ' KOPPI - PAGI' }] };
    const ps = [...H('INT. WARUNG KOPI - PAGI', 'EXT. X - PAGI', 'INT. WARUNG KOPI - SORE'), p];
    expect(allFixable(ps)[3].runs).toEqual([{ text: 'INT. ' }, { text: 'WARUNG', bold: true }, { text: ' KOPI - PAGI' }]);
  });

  it('the same heading twice in a row; what was waved away stays away; the line being written is left alone', () => {
    const ps = H('INT. A - PAGI', 'INT. A - PAGI', 'INT. B - PAGI', 'INT. A - PAGI');
    const [x, ...rest] = checkScript(ps);
    expect([x.kind, rest.length]).toEqual(['twice', 0]);
    expect(checkScript([...ps, P('scene', 'EXT. C - PAGI')], [], { ignored: [x.key] })).toEqual([]);
    const w = [P('scene', 'INT. A - PAGI'), P('character', 'SARI')];
    expect([kinds(w), kinds(w, { cursor: w[1].id })]).toEqual([['cue'], []]);
  });

  it('a long script is checked quickly', () => {
    const ps = Array.from({ length: 260 }, (_, i) => [P('scene', `INT. TEMPAT ${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + (i % 7))} LAMA - MALAM`), ...Array.from({ length: 6 }, (_, k) => [P('character', `TOKOH${String.fromCharCode(65 + ((i * k) % 26)).repeat(3)}`), P('dialogue', 'Kalimat biasa saja di sini.')]).flat()]).flat();
    const t = performance.now();
    checkScript(ps);
    expect(performance.now() - t).toBeLessThan(150);
  });
});
