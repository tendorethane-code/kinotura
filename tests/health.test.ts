import { describe, expect, it } from 'vitest';
import { checkScript, cueName, similarNames } from '../src/health';
import { makeParagraph, type ElementType } from '../src/model/types';

const P = (t: ElementType, s: string) => makeParagraph(t, s);

describe('cek kesehatan naskah', () => {
  it('cue names lose extensions', () => {
    expect(cueName("RANI (V.O.) (CONT'D)")).toBe('RANI');
  });
  it('similar names: typos yes, short or different names no', () => {
    expect(similarNames('BUDI', 'BUDY')).toBe(true);
    expect(similarNames('BUDI', 'BUDDY')).toBe(true);
    expect(similarNames('ANA', 'ANI')).toBe(false);
    expect(similarNames('MARA', 'OPA')).toBe(false);
    expect(similarNames('MARGARETHA', 'MARGARITHA')).toBe(true);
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
    expect(checkScript([P('character', 'RANI'), P('action', ''), P('dialogue', 'Halo.'), P('action', ' '), P('parenthetical', '(pelan)'), P('dialogue', 'Ya.')])).toEqual([]);
    expect(checkScript([P('character', 'RANI'), P('dialogue', ''), P('action', 'Pergi.')]).map((i) => i.kind)).toEqual(['cue']);
    expect(checkScript([P('dialogue', 'Tanpa nama.')]).map((i) => i.kind)).toEqual(['orphan']);
    expect(checkScript([P('character', '(V.O.)'), P('dialogue', 'Suara.')])).toEqual([]);
  });
});
