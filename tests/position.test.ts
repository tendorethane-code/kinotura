import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POSITION_DELAY, PositionMemory, parseSaved, resolveResume, sceneAt, type KeyValueStore } from '../src/position';
import { makeParagraph, type ElementType } from '../src/model/types';

const P = (t: ElementType, s: string) => makeParagraph(t, s);

function memStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('Lanjut nulis: menyimpan posisi', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('writes after the delay, not before, and only the last position', () => {
    const s = memStore();
    const m = new PositionMemory(s);
    m.schedule('A', { pid: 'p3', index: 3 });
    vi.advanceTimersByTime(POSITION_DELAY - 1);
    m.schedule('A', { pid: 'p7', index: 7 });
    vi.advanceTimersByTime(POSITION_DELAY - 1);
    expect(s.data.size).toBe(0);
    vi.advanceTimersByTime(1);
    expect(m.read('A')).toEqual({ pid: 'p7', index: 7 });
  });

  it('A → B → A before the timer fires: each script keeps its own position', () => {
    const s = memStore();
    const wrote: string[] = [];
    const m = new PositionMemory(s, (id) => wrote.push(id));
    m.schedule('A', { pid: 'a5', index: 5 });
    vi.advanceTimersByTime(200);
    m.schedule('B', { pid: 'b2', index: 2 }); // switch to B: A's pending write lands at once, under A
    expect(m.read('A')).toEqual({ pid: 'a5', index: 5 });
    vi.advanceTimersByTime(200);
    m.schedule('A', { pid: 'a9', index: 9 }); // back to A: B's pending write lands under B
    expect(m.read('B')).toEqual({ pid: 'b2', index: 2 });
    vi.advanceTimersByTime(POSITION_DELAY);
    expect(m.read('A')).toEqual({ pid: 'a9', index: 9 });
    expect(m.read('B')).toEqual({ pid: 'b2', index: 2 });
    expect(wrote).toEqual(['A', 'B', 'A']);
  });

  it('the value is captured when scheduled; mutating the caller object later changes nothing', () => {
    const s = memStore();
    const m = new PositionMemory(s);
    const pos = { pid: 'x', index: 4 };
    m.schedule('A', pos);
    pos.index = 99;
    vi.advanceTimersByTime(POSITION_DELAY);
    expect(m.read('A')).toEqual({ pid: 'x', index: 4 });
  });

  it('deleting a script drops its pending write and its saved position', () => {
    const s = memStore();
    const m = new PositionMemory(s);
    m.schedule('A', { pid: 'a', index: 3 });
    vi.advanceTimersByTime(POSITION_DELAY);
    m.schedule('A', { pid: 'b', index: 6 });
    m.forget('A');
    vi.advanceTimersByTime(POSITION_DELAY * 2);
    expect(m.read('A')).toBeUndefined();
    expect(s.data.size).toBe(0);
  });

  it('onWrite runs after the value is stored (so a label refresh reads the new value)', () => {
    const s = memStore();
    let seen: unknown;
    const m = new PositionMemory(s, (id) => (seen = m.read(id)));
    m.schedule('A', { pid: 'q', index: 2 });
    vi.advanceTimersByTime(POSITION_DELAY);
    expect(seen).toEqual({ pid: 'q', index: 2 });
  });
});

describe('Lanjut nulis: membaca posisi', () => {
  it('reads old bare-index saves and rejects junk', () => {
    expect(parseSaved('12')).toEqual({ pid: '', index: 12 });
    expect(parseSaved(null)).toBeUndefined();
    expect(parseSaved('')).toBeUndefined();
    expect(parseSaved('{oops')).toBeUndefined();
    expect(parseSaved('{"index":-1}')).toBeUndefined();
    expect(parseSaved('{"index":"3"}')).toBeUndefined();
  });

  const script = () => [
    P('action', 'Pembuka sebelum scene.'),
    P('scene', 'INT. DAPUR - MALAM'),
    P('action', 'Air mendidih.'),
    P('scene', 'EXT. SUMUR - MALAM'),
    P('character', 'TARA'),
    P('dialogue', 'Aku di sini.'),
  ];

  it('follows the paragraph by id when text above it was added or removed', () => {
    const ps = script();
    const target = ps[5];
    const saved = { pid: target.id, index: 5 };
    ps.splice(1, 0, P('action', 'Baris baru di atas.'));
    const r = resolveResume(saved, ps, new Map([[4, '3']]))!;
    expect(r.index).toBe(6);
    expect(r.approximate).toBe(false);
    expect(r.scene).toEqual({ number: '2', heading: 'EXT. SUMUR - MALAM', page: '3' });
  });

  it('falls back to the saved index, clamped, when the paragraph no longer exists', () => {
    const ps = script();
    const r = resolveResume({ pid: 'gone', index: 4 }, ps)!;
    expect(r).toMatchObject({ index: 4, approximate: true });
    const end = resolveResume({ pid: 'gone', index: 500 }, ps)!;
    expect(end).toMatchObject({ index: ps.length - 1, approximate: true });
    expect(end.scene?.heading).toBe('EXT. SUMUR - MALAM');
  });

  it('offers nothing at the very start, for an empty script, or without a save', () => {
    const ps = script();
    expect(resolveResume({ pid: ps[0].id, index: 0 }, ps)).toBeUndefined();
    expect(resolveResume({ pid: 'gone', index: 3 }, [])).toBeUndefined();
    expect(resolveResume(undefined, ps)).toBeUndefined();
  });

  it('before the first scene there is no scene, only the text', () => {
    const ps = [P('action', 'Satu.'), P('action', 'Dua, sebelum scene mana pun.'), P('scene', 'INT. A')];
    const r = resolveResume({ pid: ps[1].id, index: 1 }, ps)!;
    expect(r.scene).toBeUndefined();
    expect(r.text).toBe('Dua, sebelum scene mana pun.');
  });

  it('scene number: locked number only when numbering is shown, like the Scenes panel', () => {
    const ps = script();
    ps[3].extraAttrs = { Number: '12A' };
    expect(resolveResume({ pid: ps[5].id, index: 5 }, ps)!.scene?.number).toBe('2');
    expect(resolveResume({ pid: ps[5].id, index: 5 }, ps, new Map(), { sceneNumbers: true })!.scene?.number).toBe('12A');
  });
});

describe('sorot scene di panel Scenes', () => {
  it('before the first scene nothing is highlighted', () => {
    expect(sceneAt([2, 5, 9], 0)).toBe(-1);
    expect(sceneAt([2, 5, 9], 1)).toBe(-1);
    expect(sceneAt([], 4)).toBe(-1);
  });
  it('on a heading and inside a scene', () => {
    expect(sceneAt([2, 5, 9], 2)).toBe(0);
    expect(sceneAt([2, 5, 9], 4)).toBe(0);
    expect(sceneAt([2, 5, 9], 5)).toBe(1);
    expect(sceneAt([2, 5, 9], 400)).toBe(2);
  });
});
