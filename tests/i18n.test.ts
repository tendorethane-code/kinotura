// The English app: nothing forgotten, nothing broken by the lookups that the build puts in.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS build helper
import { allTexts, dictionary, runtime, visit } from '../tools/i18n.mjs';

const d = dictionary() as { texts: Record<string, string>; same: string[] };
type T = (k: string, ...a: unknown[]) => string;
const english = (): T => {
  const window: { __t?: T } = {};
  // eslint-disable-next-line no-new-func
  new Function('window', 'document', runtime(d.texts) as string)(window, {});
  return window.__t!;
};

describe('English', () => {
  it('every text of the app is translated, or said to be the same in both languages', () => {
    const all = allTexts() as Map<string, string[]>;
    const known = new Set([...Object.keys(d.texts), ...d.same]);
    expect([...all].filter(([k]) => !known.has(k)).map(([k, f]) => `${f[0]}: ${k}`)).toEqual([]);
  });
  it('what is filled in stays filled in, and no HTML gets in or out', () => {
    const holes = (s: string) => [...new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1]))].sort().join();
    for (const [k, v] of Object.entries(d.texts)) {
      expect(holes(v), k).toBe(holes(k));
      expect(/[<>]/.test(v), k).toBe(/[<>]/.test(k));
      expect(v.trim(), k).not.toBe('');
    }
  });
  it('no Indonesian left in the English', () => {
    const id = /\b(yang|dan|dengan|tidak|belum|sudah|untuk|naskah|halaman|tokoh|adalah|kamu|scene ini|atau|dari|semua)\b/i;
    expect(Object.values(d.texts).filter((v) => id.test(v))).toEqual([]);
    // And none taken for "the same" by mistake. These are words of scripts and formats, not of the screen.
    const fine = /^(DINI HARI|SAAT YANG SAMA|Ditulis oleh|Skenario oleh|Naskah oleh|\(MORE\) dan|the a an|\u0000)/;
    expect(d.same.filter((k) => id.test(k) && !fine.test(k))).toEqual([]);
  });
  it('numbers choose their form', () => {
    const t = english();
    expect(t('{0} scene', 1)).toBe('1 scene');
    expect(t('{0} scene', 12)).toBe('12 scenes');
    expect(t('{0} scene', '<b>1</b>')).toBe('<b>1</b> scene');
    expect(t('a text nobody knows {0}', 'x')).toBe('a text nobody knows x');
  });
});

describe('lookups put in by the build', () => {
  const change = (code: string) => visit(code, 'src/x.ts', (k: string) => k in d.texts || k.startsWith('Uji')) as string;
  const run = (code: string, t: T = (k, ...a) => `«${k.replace(/\{(\d+)\}/g, (_, n) => String(a[n]))}»`) => new Function('__t', '__loc', `return ${change(code)}`)(t, 'en-GB');
  it('texts, and only texts', () => {
    expect(run("('Simpan')")).toBe('«Simpan»');
    expect(run("({ Simpan: 1 })['Simpan']")).toBe(1);
    expect(change("import x from 'Simpan';")).toBe("import x from 'Simpan';");
    expect(change("switch (a) { case 'Simpan': break }")).toContain("case 'Simpan'");
    expect(change("type A = 'Simpan'; const b = x as 'Simpan';")).not.toContain('__t');
    expect(run("new Date(0).toLocaleDateString('id-ID', { month: 'long', timeZone: 'UTC' })")).toBe('January');
  });
  it('inside HTML, with what is filled in and what is inside that', () => {
    expect(run('((n) => `<p class="a" title="Tutup">Uji ${n} <b>Simpan</b> ${n > 1 ? `dan ${n}` : \'Batal\'}</p>`)(2)')).toBe('<p class="a" title="«Tutup»">«Uji 2» <b>«Simpan»</b> dan 2</p>');
    expect(run("('<i>Simpan</i><u>it\\'s</u>')")).toBe("<i>«Simpan»</i><u>it's</u>");
    expect(run('`Uji \\`${1}\\` ${`Uji ${2}`}`')).toBe('«Uji `1` «Uji 2»»');
  });
  it('every file of the app still reads as code afterwards, with the same HTML', () => {
    const tags = (s: string) => (s.match(/<\/?[a-z][a-z0-9-]*/g) ?? []).length;
    for (const f of new Set([...(allTexts() as Map<string, string[]>).values()].flat())) {
      if (!f.endsWith('.ts')) continue;
      const code = readFileSync(f, 'utf8');
      const next = change(code);
      expect(() => visit(next, f, () => false), f).not.toThrow();
      expect(tags(next), f).toBe(tags(code));
    }
  });
});
