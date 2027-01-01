import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackLayer } from '../src/back';
import { PendingWrites } from '../src/pending';

describe('pending writes (notes, title page, cards)', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('writes once after the pause, with the newest value', () => {
    const out: string[] = [];
    const p = new PendingWrites(400);
    p.schedule('a', () => out.push('satu'));
    vi.advanceTimersByTime(300);
    p.schedule('a', () => out.push('dua'));
    vi.advanceTimersByTime(399);
    expect(out).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(out).toEqual(['dua']);
    vi.advanceTimersByTime(5000);
    expect(out).toEqual(['dua']);
  });

  it('typing in a second field does not cancel the first', () => {
    const out: string[] = [];
    const p = new PendingWrites(400);
    p.schedule('a', () => out.push('a'));
    p.schedule('b', () => out.push('b'));
    vi.advanceTimersByTime(400);
    expect(out).toEqual(['a', 'b']);
  });

  it('flush writes everything now and only once, also when a write flushes again', () => {
    const out: string[] = [];
    const p = new PendingWrites(400);
    p.schedule('a', () => {
      out.push('a');
      p.flush();
    });
    p.schedule('b', () => out.push('b'));
    p.flush();
    expect(out.sort()).toEqual(['a', 'b']);
    vi.advanceTimersByTime(1000);
    expect(out.length).toBe(2);
  });

  it('cancel drops the write of a deleted note', () => {
    const write = vi.fn();
    const p = new PendingWrites(400);
    p.schedule('a', write);
    p.cancel('a');
    p.flush();
    vi.advanceTimersByTime(1000);
    expect(write).not.toHaveBeenCalled();
  });
});

describe('Back closes the top layer', () => {
  const setup = () => {
    const made: { onclose: (() => void) | null; destroy: ReturnType<typeof vi.fn> }[] = [];
    const close = vi.fn();
    const layer = new BackLayer(close, () => {
      const w = { onclose: null, destroy: vi.fn() };
      made.push(w);
      return w;
    });
    return { made, close, layer };
  };
  it('one watcher per opening, closed once by Back', () => {
    const { made, close, layer } = setup();
    close.mockImplementation(() => layer.closed()); // what Cards and the drawer do
    layer.set(true);
    layer.set(true);
    expect(made.length).toBe(1);
    made[0].onclose!();
    expect(close).toHaveBeenCalledTimes(1);
    expect(made[0].destroy).not.toHaveBeenCalled();
    layer.set(true);
    expect(made.length).toBe(2);
  });
  it('closing with the ✕ button releases the watcher and does not close twice', () => {
    const { made, close, layer } = setup();
    layer.opened();
    layer.closed();
    layer.closed();
    expect(made[0].destroy).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });
  it('does nothing where the browser has no CloseWatcher', () => {
    const close = vi.fn();
    const layer = new BackLayer(close, () => undefined);
    layer.opened();
    layer.closed();
    expect(close).not.toHaveBeenCalled();
  });
});
