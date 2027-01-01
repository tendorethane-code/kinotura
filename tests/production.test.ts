// Production scripts: locked pages and scene numbers, omitted scenes, (CONTINUED). Random edits must never move a locked
// page, lose a word, or run off the paper.

import { history, redo, undo } from 'prosemirror-history';
import { EditorState, type Transaction } from 'prosemirror-state';
import { afterEach, describe, expect, it } from 'vitest';
import { setActivePrint } from '../src/editor/active';
import { isAPage, lockNumbers, lockPages, locksPlugin, omitScene, pagesLocked, restoreScene, unlockPages } from '../src/editor/locks';
import { moveScene } from '../src/editor/scenes';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { revisionPlugin, uniqueIdsPlugin } from '../src/editor/view';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { pageName, paginate, type Layout } from '../src/layout/paginate';
import { letters, numberBetween, overflowLabel } from '../src/model/numbering';
import { makeParagraph, paragraphText, type ElementType, type Paragraph, type PrintSettings } from '../src/model/types';

let seed = 3;
/** mulberry32 */
const r = (n: number) => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % n;
};
const WORDS = 'hujan turun pelan di atas atap seng sementara ratih menutup buku tua lalu berdiri dekat jendela'.split(' ');
const sent = (n: number) => `${Array.from({ length: n }, () => WORDS[r(WORDS.length)]).join(' ')}.`.replace(/^./, (c) => c.toUpperCase());
const para = (type: ElementType, text: string): Paragraph => makeParagraph(type, text);
function script(scenes: number): Paragraph[] {
  const out: Paragraph[] = [];
  for (let i = 0; i < scenes; i++) {
    out.push(para('scene', `INT. TEMPAT ${i} - MALAM`), para('action', `${sent(9 + r(30))} ${sent(12)} ${sent(8)}`));
    for (let k = r(5); k >= 0; k--) {
      out.push(para('character', ['RATIH', 'BIMO'][r(2)]));
      if (!r(4)) out.push(para('parenthetical', '(pelan)'));
      out.push(para('dialogue', Array.from({ length: 1 + r(6) }, () => sent(5 + r(14))).join(' ')));
      if (!r(3)) out.push(para('action', sent(10 + r(20))));
    }
  }
  return out;
}
const mk = (ps: Paragraph[]) => EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: ps }), schema, plugins: [history({ newGroupDelay: -1 }), uniqueIdsPlugin(), locksPlugin({ composing: () => false }), revisionPlugin({ composing: () => false })] });
const ps = (s: EditorState) => docToParagraphs(s.doc);
const go = (s: EditorState, tr: Transaction | null) => (tr ? s.apply(tr) : s);
const labels = (l: Layout) => l.pages.map((_, i) => pageName(l, i));
/** Every letter of the script, in order, as the pages carry it (without spaces: a line may end where a page does). */
const words = (l: Layout) => l.pages.flatMap((p) => p.lines.flatMap((x) => (x && !x.synthetic ? [x.text] : []))).join('').replace(/\s+/g, '').toLowerCase();
const plain = (list: Paragraph[]) => list.map(paragraphText).join('').replace(/\s+/g, '').toLowerCase();
/** The first place where two long texts differ, so a failure can be read. */
const differ = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i === a.length && i === b.length ? '' : `${a.slice(Math.max(0, i - 40), i + 40)} <> ${b.slice(Math.max(0, i - 40), i + 40)}`;
};
const posOf = (s: EditorState, k: number) => {
  let at = 0;
  for (let i = 0; i < k; i++) at += s.doc.child(i).nodeSize;
  return at;
};
const cleaned = (t: string) => t.replace(/\(cont'd\)/g, '');

afterEach(() => setActivePrint({}));

describe('numbers with letters', () => {
  it('scenes put between locked ones', () => {
    const u = (...x: string[]) => new Set(x);
    expect(numberBetween('12', '13', u('12', '13'))).toBe('12A');
    expect(numberBetween('12A', '13', u('12', '12A', '13'))).toBe('12B');
    expect(numberBetween('12', '12A', u('12', '12A', '13'))).toBe('A12A');
    expect(numberBetween('A12A', '12A', u('12', 'A12A', '12A'))).toBe('B12A');
    expect(numberBetween('12A', '12B', u('12', '12A', '12B'))).toBe('12AA');
    expect(numberBetween('12Z', '13', u('12Z', '13'))).toBe('12AA');
    expect(numberBetween(undefined, '1', u('1'))).toBe('A1');
    expect(numberBetween('40', undefined, u('40'))).toBe('41');
    expect(numberBetween('40B', undefined, u('40', '40A', '40B'))).toBe('41');
    expect(numberBetween(undefined, undefined, u())).toBe('1');
    expect([0, 25, 26, 27, 52].map(letters)).toEqual(['A', 'Z', 'AA', 'AB', 'BA']);
  });
  it('pages that run over, as Final Draft names them', () => {
    expect(overflowLabel('10', 0, new Set(['10', '11']))).toBe('10A');
    expect(overflowLabel('10A', 0, new Set(['10', '10A', '11']))).toBe('10AA');
    expect(overflowLabel('10-11', 1, new Set(['10-11', '12']))).toBe('11B');
    expect(overflowLabel('10', 0, new Set(['10', '10A', '11']))).toBe('A10A');
  });
});

describe('locked pages', () => {
  it('locking changes nothing by itself', () => {
    for (let k = 0; k < 15; k++) {
      const list = script(8);
      const before = paginate(list);
      const s = go(mk(list), lockPages(mk(list), before));
      const after = paginate(ps(s));
      expect(after.pages.map((p) => p.lines)).toEqual(before.pages.map((p) => p.lines));
      expect(labels(after)).toEqual(before.pages.map((_, i) => String(i + 1)));
      expect(pagesLocked(s.doc)).toBe(true);
    }
  });

  it('added text goes to A pages, cut text leaves a short page, and every other page keeps its first line', () => {
    const list = script(10);
    const s0 = mk(list);
    const before = paginate(list);
    let s = go(s0, lockPages(s0, before));
    const firstOn = (l: Layout, label: string) => {
      const p = l.pages[labels(l).indexOf(label)];
      return p?.lines.find((x) => x && !x.synthetic)?.text;
    };
    const starts = Object.fromEntries(labels(before).map((n) => [n, firstOn(before, n)]));
    // Two paragraphs of a page's worth each, in the middle of page 2.
    const k = before.breaks[0].para + 2;
    s = s.apply(s.tr.insert(posOf(s, k), scriptToDoc({ title: '', paragraphs: Array.from({ length: 26 }, () => para('action', sent(20))) }).content));
    const l = paginate(ps(s));
    expect(labels(l).slice(0, 4)).toEqual(['1', '2', '2A', '2B']);
    for (const n of Object.keys(starts)) expect(firstOn(l, n), `halaman ${n}`).toBe(starts[n]);
    // Locked again: 2A is a page like any other now, and what runs over from it becomes 2AA.
    s = go(s, lockPages(s, l));
    expect(labels(paginate(ps(s)))).toEqual(labels(l));
    const a = paginate(ps(s)).breaks.find((b) => pageName(l, b.page - 1) === '2A')!;
    s = s.apply(s.tr.insert(posOf(s, a.para + 1), scriptToDoc({ title: '', paragraphs: Array.from({ length: 20 }, () => para('action', sent(20))) }).content));
    const aa = labels(paginate(ps(s)));
    expect(aa.slice(0, 4)).toEqual(['1', '2', '2A', '2AA']);
    expect(aa.filter((n) => !/^2A[A-Z]/.test(n))).toEqual(labels(l));
    // A pages unlocked: they fill up again behind page 2.
    s = go(s, unlockPages(s, isAPage));
    expect(labels(paginate(ps(s))).slice(0, 4)).toEqual(['1', '2', '2A', '2B']);
    s = go(s, unlockPages(s));
    expect(pagesLocked(s.doc)).toBe(false);
  });

  it('a page whose text is all gone shares its number with the next: 2-3', () => {
    const list = script(10);
    const s0 = mk(list);
    const l0 = paginate(list);
    let s = go(s0, lockPages(s0, l0));
    const [a, b] = [l0.breaks[0], l0.breaks[1]];
    // From the first character of page 2 to the first of page 3.
    const at = (x: { para: number; offset: number }) => posOf(s, x.para) + 1 + x.offset;
    s = s.apply(s.tr.delete(at(a), at(b)));
    const l = paginate(ps(s));
    expect(labels(l).slice(0, 3)).toEqual(['1', '2-3', '4']);
    let back = s;
    undo(s, (tr) => (back = s.apply(tr)));
    expect(labels(paginate(ps(back))).slice(0, 4)).toEqual(['1', '2', '3', '4']);
  });

  it('survives 400 random edits: no word lost, no page too long, numbers in order, Undo exact', () => {
    for (let round = 0; round < 8; round++) {
      const print: PrintSettings = round % 2 ? { sceneContinued: true, sceneContinuedCount: true, sceneNumbers: true } : {};
      const list = script(9);
      let s = mk(list);
      s = go(s, lockPages(s, paginate(list, { print })));
      for (let step = 0; step < 50; step++) {
        const k = r(s.doc.childCount);
        const pos = posOf(s, k);
        const node = s.doc.child(k);
        const was = s;
        const what = r(7);
        let tr = s.tr;
        if (what === 0) tr = tr.insertText(` ${sent(4)}`, pos + 1 + r(node.content.size + 1));
        else if (what === 1 && s.doc.childCount > 3) tr = tr.delete(pos, pos + node.nodeSize);
        else if (what === 2 && node.content.size > 4) tr = tr.split(pos + 1 + r(node.content.size));
        else if (what === 3 && k > 0) tr = tr.join(pos);
        else if (what === 4) tr = tr.insert(pos, scriptToDoc({ title: '', paragraphs: [para('action', sent(40))] }).content);
        else if (what === 5) tr = moveScene(s, r(6), r(6)) ?? tr;
        else if (node.content.size > 6) tr = tr.delete(pos + 2, pos + 2 + r(node.content.size - 2));
        s = s.apply(tr);
        const now = ps(s);
        const l = paginate(now, { print });
        expect(differ(cleaned(words(l)), cleaned(plain(now)))).toBe('');
        expect(Math.max(...l.pages.map((p) => p.lines.length))).toBeLessThanOrEqual(54);
        const names = labels(l);
        expect(new Set(names).size).toBe(names.length);
        const nums = names.map((n) => Number(/\d+/.exec(n)![0]));
        expect(nums).toEqual([...nums].sort((a, b) => a - b));
        // What the editor keeps and what the pages show are the same: each mark is a page start.
        for (const p of now) for (const m of p.pages ?? []) expect(names.some((n) => n.split('-').includes(m.label) || n.startsWith(`${m.label}-`) || inside(n, m.label)), `${m.label} di ${names.join(' ')}`).toBe(true);
        if (tr.docChanged && step % 10 === 0) {
          let back = s;
          undo(s, (t) => (back = s.apply(t)));
          expect(JSON.stringify(ps(back))).toBe(JSON.stringify(ps(was)));
          redo(back, (t) => (back = back.apply(t)));
          expect(JSON.stringify(ps(back))).toBe(JSON.stringify(now));
          s = back;
        }
      }
    }
  });
});
/** "4" stands inside the merged page "3-6". */
const inside = (name: string, label: string) => {
  const [a, b] = name.split('-').map((x) => parseInt(x, 10));
  const n = parseInt(label, 10);
  return b !== undefined && n >= a && n <= b;
};

describe('(CONTINUED)', () => {
  it('stands exactly where a scene goes on, and costs no text', () => {
    for (let k = 0; k < 25; k++) {
      const list = script(7);
      const print = { sceneContinued: true, sceneContinuedCount: true, sceneNumbers: true };
      const l = paginate(list, { print });
      expect(differ(cleaned(words(l)), cleaned(plain(list)))).toBe('');
      l.pages.forEach((p, i) => {
        expect(p.lines.length).toBeLessThanOrEqual(54);
        const first = p.lines.find((x) => x && !x.synthetic)!;
        const goesOn = i > 0 && first.kind !== 'scene';
        expect(p.lines[0]?.kind === 'continued').toBe(goesOn);
        const prev = l.pages[i - 1]?.lines;
        if (i) expect(prev[prev.length - 1]?.kind === 'continued').toBe(goesOn);
        if (goesOn) {
          expect(prev.length).toBe(54);
          expect(p.lines[0]!.sceneNumber).toBeTruthy();
        }
      });
    }
  });
  it('counts the pages of one long scene', () => {
    const list = [para('scene', 'INT. A - MALAM'), ...Array.from({ length: 90 }, () => para('action', 'Satu.'))];
    const l = paginate(list, { print: { sceneContinued: true, sceneContinuedCount: true } });
    expect(l.pages.slice(1).map((p) => p.lines[0]!.text)).toEqual(['CONTINUED:', 'CONTINUED: (2)', 'CONTINUED: (3)']);
  });
});

describe('scene numbers and omitted scenes', () => {
  const lock = (n = 5) => {
    const s = mk(Array.from({ length: n }, (_, i) => [para('scene', `INT. ${i}`), para('action', `Isi ${i}.`)]).flat());
    setActivePrint({ sceneNumbers: true, numbersLocked: true });
    return s.apply(lockNumbers(s, { sceneNumberStart: 10 }));
  };
  const nums = (s: EditorState) => ps(s).filter((p) => p.type === 'scene').map((p) => p.extraAttrs?.Number).join(' ');

  it('a new scene gets a letter, a copy never doubles a number, a moved one keeps its own', () => {
    let s = lock();
    expect(nums(s)).toBe('10 11 12 13 14');
    s = s.apply(s.tr.insert(posOf(s, 2), scriptToDoc({ title: '', paragraphs: [para('scene', 'INT. BARU'), para('action', 'x')] }).content));
    expect(nums(s)).toBe('10 10A 11 12 13 14');
    const copy = ps(s).slice(6, 8).map((p) => ({ ...p, id: '' }));
    s = s.apply(s.tr.insert(posOf(s, 6), scriptToDoc({ title: '', paragraphs: copy }).content));
    expect(nums(s)).toBe('10 10A 11 11A 12 13 14');
    s = s.apply(moveScene(s, 6, 0)!);
    expect(nums(s)).toBe('14 10 10A 11 11A 12 13');
    // An action line that becomes a heading.
    s = s.apply(s.tr.setNodeMarkup(posOf(s, 1), undefined, { ...s.doc.child(1).attrs, type: 'scene' }));
    expect(nums(s).split(' ')).toHaveLength(8);
    expect(new Set(nums(s).split(' ')).size).toBe(8);
  });

  it('omit keeps the number and every word; restoring brings all of it back; .fdx says OMITTED', () => {
    let s = lock();
    const before = JSON.stringify(ps(s));
    const id = ps(s)[4].id;
    s = s.apply(omitScene(s, id)!);
    expect(ps(s).map(paragraphText)).toEqual(['INT. 0', 'Isi 0.', 'INT. 1', 'Isi 1.', 'OMITTED', 'INT. 3', 'Isi 3.', 'INT. 4', 'Isi 4.']);
    expect(nums(s)).toBe('10 11 12 13 14');
    expect(omitScene(s, id)).toBeNull();
    const xml = serializeFdx({ title: 't', paragraphs: ps(s) });
    expect(xml).toContain('OMITTED');
    expect(xml).not.toContain('Isi 2.');
    expect(parseFdx(xml).script.paragraphs[4].extraAttrs).toEqual({ Number: '12' });
    s = s.apply(restoreScene(s, id)!);
    expect(JSON.stringify(ps(s))).toBe(before);
  });
});
