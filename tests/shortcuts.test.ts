import { describe, expect, it } from 'vitest';
import { PROFILES } from '../src/model/elements';
import { shortcutGroups } from '../src/shortcuts';

describe('keyboard shortcut sheet', () => {
  it('element keys follow the format toolbar (same rule as the editor keymap), at most nine', () => {
    for (const f of Object.values(PROFILES)) {
      const els = shortcutGroups(f.toolbar, (t) => t, false)[0].items.filter((i) => i.keys[0] === 'Ctrl');
      expect(els.map((i) => i.what)).toEqual(f.toolbar.slice(0, 9));
      expect(els.map((i) => i.keys[1])).toEqual(f.toolbar.slice(0, 9).map((_, k) => String(k + 1)));
    }
  });
  it('uses ⌘ on a Mac', () => {
    expect(shortcutGroups(['scene'], (t) => t, true)[1].items[0].keys).toEqual(['⌘', 'B']);
  });
});
