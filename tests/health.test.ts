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
    expect(similarNames('PRAMUNIAGA', 'PRAMUNIAGA 2')).toBe(false);
    expect(similarNames('POLISI 1', 'POLISI 2')).toBe(false);
    expect(similarNames('PRAMUNIAGA 2', 'PRAMUNAIGA 2')).toBe(true);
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
});
