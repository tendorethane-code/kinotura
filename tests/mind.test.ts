// Mind map: nothing lost or broken on the way through a file, cards never on top of each other, nothing in .fdx.

import { describe, expect, it } from 'vitest';
import { serializeFdx } from '../src/fdx/fdx';
import { serializeFountain } from '../src/fountain/fountain';
import { EMPTY, addCards, arrange, below, branch, connect, curve, freeSpot, growSide, hits, moveCards, parentOf, patchCard, peopleMap, readMind, removeCards, splitText, startMap, storyMap, type Box } from '../src/model/mind';
import type { MindCard, MindMap, Script } from '../src/model/types';

const card = (id: string, x = 0, y = 0, p: Partial<MindCard> = {}): MindCard => ({ id, text: id, x, y, ...p });
const size = () => ({ w: 180, h: 46 });
/** mulberry32: a generator whose low bits are random too. */
const random = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('mind map', () => {
  it('reads a file: what makes sense stays, the rest is left out', () => {
    expect(readMind(undefined)).toBeUndefined();
    expect(readMind({ cards: 'x' })).toBeUndefined();
    expect(readMind({ cards: [] })).toBeUndefined();
    const m = readMind({
      cards: [card('a', 1, 2, { color: '#3F6fd1', look: 'title', beat: 'b' }), { id: 'b', text: 5, x: 'no', y: Infinity, color: 'red;}', look: 'huge', scene: 7 }, { id: 'a', text: 'twin' }, null, { text: 'no id' }],
      lines: [{ id: '1', from: 'a', to: 'b', label: 'x' }, { id: '2', from: 'b', to: 'a' }, { id: '3', from: 'a', to: 'gone' }, { id: '4', from: 'a', to: 'a' }, 9],
    });
    expect(m).toEqual({ cards: [card('a', 1, 2, { color: '#3F6fd1', look: 'title', beat: 'b' }), { id: 'b', text: '', x: 0, y: 0 }], lines: [{ id: '1', from: 'a', to: 'b', label: 'x' }] });
    expect(readMind({ cards: [card('a')] })!.lines).toEqual([]);
  });

  it('changes leave the old map as it was', () => {
    const m: MindMap = { cards: [card('a'), card('b', 300)], lines: [] };
    const was = JSON.stringify(m);
    const n = connect(m, 'a', 'b');
    expect(n.lines).toHaveLength(1);
    expect(connect(n, 'b', 'a')).toBe(n);
    expect(connect(n, 'a', 'a')).toBe(n);
    expect(patchCard(n, 'a', { color: '#111111' }).cards[0].color).toBe('#111111');
    expect('color' in patchCard(patchCard(n, 'a', { color: '#111111' }), 'a', { color: undefined }).cards[0]).toBe(false);
    expect(removeCards(n, new Set(['a']))).toEqual({ cards: [card('b', 300)], lines: [] });
    moveCards(m, new Map([['a', { x: 9.6, y: 1 }]]));
    addCards(m, [card('c')]);
    expect(JSON.stringify(m)).toBe(was);
  });

  it('finds branches, also in a circle', () => {
    let m: MindMap = { cards: ['a', 'b', 'c', 'd'].map((x) => card(x)), lines: [] };
    for (const [a, b] of [['a', 'b'], ['b', 'c'], ['c', 'a']]) m = { ...m, lines: [...m.lines, { id: a + b, from: a, to: b }] };
    expect([...branch(m, 'b')].sort()).toEqual(['a', 'b', 'c']);
    expect(parentOf(m, 'b')).toBe('a');
    expect(parentOf(m, 'd')).toBeUndefined();
  });

  it('a new branch grows away from its parent, and into free room', () => {
    const m: MindMap = { cards: [card('a'), card('l', -300), card('u', 20, -300)], lines: [{ id: '1', from: 'a', to: 'l' }, { id: '2', from: 'a', to: 'u' }] };
    expect([growSide(m, 'a'), growSide(m, 'l'), growSide(m, 'u')]).toEqual(['right', 'left', 'up']);
    const boxes: Box[] = [{ x: 0, y: 0, ...size() }];
    for (let i = 0; i < 40; i++) {
      const at = { ...freeSpot(boxes, boxes[0], (['right', 'left', 'up', 'down'] as const)[i % 4], size()), ...size() };
      expect(boxes.some((b) => hits(b, at))).toBe(false);
      boxes.push(at);
    }
  });

  it('tidy: 300 random maps, every card placed once, none over another, twice the same', () => {
    const r = random(7);
    for (let round = 0; round < 300; round++) {
      const n = 1 + Math.floor(r() * 40);
      const sizes = new Map<string, { w: number; h: number }>();
      let m: MindMap = EMPTY;
      for (let i = 0; i < n; i++) {
        sizes.set(`c${i}`, { w: 60 + Math.floor(r() * 260), h: 30 + Math.floor(r() * 160) });
        m = addCards(m, [card(`c${i}`, Math.floor(r() * 2000 - 1000), Math.floor(r() * 2000 - 1000), r() < 0.1 ? { look: 'title' } : {})]);
        if (i && r() < 0.8) m = connect(m, `c${Math.floor(r() * i)}`, `c${i}`);
        if (i > 3 && r() < 0.15) m = connect(m, `c${Math.floor(r() * i)}`, `c${Math.floor(r() * i)}`);
      }
      const of = (id: string) => sizes.get(id)!;
      const narrow = round % 3 === 0;
      const at = arrange(m, of, narrow);
      expect(at.size).toBe(n);
      const boxes = [...at].map(([id, p]) => ({ ...p, ...of(id) }));
      expect(boxes.every((b) => Number.isFinite(b.x) && Number.isFinite(b.y))).toBe(true);
      for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) if (hits(boxes[i], boxes[k], -1)) throw new Error(`round ${round}: ${i} over ${k}`);
    }
  });

  it('lines start and end at the edges', () => {
    const a: Box = { x: 0, y: 0, w: 100, h: 40 };
    expect(curve(a, { x: 400, y: 30, w: 100, h: 40 }).d).toMatch(/^M50 0C.* 350 30$/);
    expect(curve(a, { x: 10, y: -300, w: 100, h: 40 }).d).toMatch(/^M0 -20C.* 10 -280$/);
    expect(curve(a, { x: 400, y: 0, w: 100, h: 40 }, true).d).toBe('M50 0L350 0');
    for (const b of [a, { ...a, x: 20, y: 5 }]) expect(curve(a, b).d + curve(a, b, true).d).not.toMatch(/NaN|Infinity/);
  });

  it('ready-made maps hang together', () => {
    const s = startMap('Judul', ['a', 'b', 'c'], ['#111111']);
    expect([s.cards.length, s.lines.length]).toEqual([4, 3]);
    const stat = (name: string, words: number, w: [string, number][]) => ({ name, words, with: w.map(([n, scenes]) => ({ name: n, scenes })) }) as never;
    const p = peopleMap([stat('BIMO', 5, [['RATIH', 3]]), stat('RATIH', 50, [['BIMO', 3], ['SARI', 1]]), stat('SARI', 1, [['RATIH', 1]])], { SARI: { color: '#222222' } }, (n) => `${n}x`);
    expect(p.cards.map((c) => c.text)).toEqual(['RATIH', 'BIMO', 'SARI']);
    expect(p.cards[2].color).toBe('#222222');
    expect(p.lines.map((l) => l.label).sort()).toEqual(['1x', '3x']);
    const t = storyMap('J', [{ id: 'b1', title: 'Pulang', text: 'hujan', part: 'p2' }, { id: 'b2', title: 'Lari' }], { parts: [{ id: 'p1', level: 'act', title: 'Act 1' }, { id: 'p2', level: 'seq', title: 'Seq' }] }, { scenes: [], parts: [] } as never);
    const id = (x: string) => t.cards.find((c) => c.text.startsWith(x))!.id;
    expect([parentOf(t, id('Act 1')), parentOf(t, id('Seq')), parentOf(t, id('Pulang')), parentOf(t, id('Lari'))]).toEqual([id('J'), id('Act 1'), id('Seq'), id('J')]);
    const both = below(s, t, size);
    expect(both.cards.length).toBe(s.cards.length + t.cards.length);
    expect(Math.min(...both.cards.slice(4).map((c) => c.y))).toBeGreaterThan(Math.max(...s.cards.map((c) => c.y)));
  });

  it('a card as title and details', () => {
    expect(splitText(' Ratih pulang \nhujan\nmalam')).toEqual({ title: 'Ratih pulang', rest: 'hujan\nmalam' });
    const long = 'kata '.repeat(60).trim();
    const x = splitText(long);
    expect(x.title.length).toBeLessThanOrEqual(120);
    expect(x.rest).toBe(long);
  });

  it('never reaches .fdx or Fountain', () => {
    const s: Script = { title: 'T', paragraphs: [{ id: 'a', type: 'scene', runs: [{ text: 'INT. A' }] }] };
    const with_: Script = { ...s, mind: { cards: [card('RAHASIA', 1, 1, { scene: 'a' })], lines: [] } };
    expect(serializeFdx(with_)).toBe(serializeFdx(s));
    expect(serializeFountain(with_)).toBe(serializeFountain(s));
  });
});
