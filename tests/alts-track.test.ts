// Versions of a line that wait beside it, and tracked changes: accept and refuse, one by one or all, give exact text.

import { history, undo } from 'prosemirror-history';
import { EditorState, type Transaction } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { addVersion, altsPlugin, dropVersion, useVersion, versionsOf } from '../src/editor/alts';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { uniqueIdsPlugin } from '../src/editor/view';
import { serializeFdx } from '../src/fdx/fdx';
import { serializeFountain } from '../src/fountain/fountain';
import { paginate } from '../src/layout/paginate';
import { acceptChange, signChanges, startTracking, trackedChanges } from '../src/model/track';
import { makeParagraph, paragraphText, type Paragraph } from '../src/model/types';

const list = ['INT. A - MALAM', 'Ratih duduk.', 'RATIH', 'Aku tahu semuanya.', 'Hening.'].map((t, i) => ({ ...makeParagraph((['scene', 'action', 'character', 'dialogue', 'action'] as const)[i], t), id: `p${i}` }));
const mk = (ps: Paragraph[] = list) => EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: ps }), schema, plugins: [history({ newGroupDelay: -1 }), uniqueIdsPlugin(), altsPlugin()] });
const ps = (s: EditorState) => docToParagraphs(s.doc);
const go = (s: EditorState, tr: Transaction | null) => s.apply(tr!);
const at = (s: EditorState, id: string) => {
  let out = 0;
  s.doc.forEach((n, pos) => void (n.attrs.id === id && (out = pos + 1)));
  return out;
};
const texts = (s: EditorState, id: string) => versionsOf(s.doc, id)!.list.map((r) => r.map((x) => x.text).join(''));

describe('versions of a line', () => {
  it('are written, chosen, edited and dropped without losing one', () => {
    let s = go(mk(), addVersion(mk(), 'p3'));
    expect(paragraphText(ps(s)[3])).toBe('');
    s = s.apply(s.tr.insertText('Aku sudah dengar.', at(s, 'p3')));
    expect(texts(s, 'p3')).toEqual(['Aku tahu semuanya.', 'Aku sudah dengar.']);
    s = go(s, useVersion(s, 'p3', 0));
    expect(paragraphText(ps(s)[3])).toBe('Aku tahu semuanya.');
    // Words typed in the one in use belong to it, also after changing over.
    s = s.apply(s.tr.insertText('Ya. ', at(s, 'p3')));
    s = go(s, useVersion(s, 'p3', 1));
    expect(texts(s, 'p3')).toEqual(['Ya. Aku tahu semuanya.', 'Aku sudah dengar.']);
    s = go(s, dropVersion(s, 'p3', 1));
    expect(paragraphText(ps(s)[3])).toBe('Ya. Aku tahu semuanya.');
    expect(ps(s)[3].alts).toBeUndefined();
    undo(s, (t) => (s = s.apply(t)));
    expect(texts(s, 'p3')).toEqual(['Ya. Aku tahu semuanya.', 'Aku sudah dengar.']);
    expect(useVersion(s, 'p3', 7)).toBeNull();
  });
  it('stay with the first half when the line is split, and never leave Kinotura in .fdx, Fountain or on the page', () => {
    let s = go(mk(), addVersion(mk(), 'p3'));
    s = s.apply(s.tr.insertText('Satu dua.', at(s, 'p3')));
    const split = s.apply(s.tr.split(at(s, 'p3') + 4));
    expect(ps(split).filter((p) => p.alts)).toHaveLength(1);
    const out = { title: 't', paragraphs: ps(s) };
    for (const t of [serializeFdx(out), serializeFountain(out), JSON.stringify(paginate(ps(s)))]) expect(t).not.toContain('tahu semuanya');
  });
});

describe('tracked changes', () => {
  const t0 = startTracking(list, 'Bimo', 1);
  const text = (x: Paragraph[]) => x.map((p) => `${p.type}:${paragraphText(p)}`).join('\n');
  const now: Paragraph[] = [list[0], { ...list[1], runs: [{ text: 'Ratih berdiri.' }] }, { ...makeParagraph('action', 'Baris baru.'), id: 'n1' }, { ...list[3], type: 'action' }, list[4]];

  it('lists what changed, where, in the order of the script', () => {
    expect(trackedChanges(t0, list)).toEqual([]);
    expect(trackedChanges(t0, now).map((c) => [c.k, c.id, c.para, c.type?.[1]])).toEqual([['mod', 'p1', 1, undefined], ['add', 'n1', 2, undefined], ['del', 'p2', 3, undefined], ['mod', 'p3', 3, 'action']]);
  });
  it('accepted one by one, the old version becomes the new one', () => {
    for (let round = 0; round < 24; round++) {
      let t = t0;
      let left = trackedChanges(t, now).map((c) => c.id);
      while (left.length) {
        t = acceptChange(t, now, left[(round * 7 + left.length) % left.length]);
        const next = trackedChanges(t, now).map((c) => c.id);
        expect(next).toHaveLength(left.length - 1);
        left = next;
      }
      expect(text(t.base)).toBe(text(now));
    }
  });
  it('remembers who changed what; a change somebody else made keeps their name', () => {
    const a = signChanges(t0, now, 'Ratih', 100);
    expect(trackedChanges(a, now).every((c) => c.by === 'Ratih' && c.at === 100)).toBe(true);
    expect(signChanges(a, now, 'Bimo', 200)).toBe(a);
    const later = now.map((p) => (p.id === 'n1' ? { ...p, runs: [{ text: 'Baris Bimo.' }] } : p));
    const b = signChanges(a, later, 'Bimo', 200);
    expect(Object.fromEntries(trackedChanges(b, later).map((c) => [c.id, c.by]))).toEqual({ p1: 'Ratih', n1: 'Bimo', p2: 'Ratih', p3: 'Ratih' });
  });
});
