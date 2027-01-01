import { splitBlock } from 'prosemirror-commands';
import { history, undo } from 'prosemirror-history';
import { Slice } from 'prosemirror-model';
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { scriptToDoc } from '../src/editor/schema';
import { NOT_TYPED, TypedCount, sawInput, typedWords } from '../src/editor/typed';
import { makeParagraph } from '../src/model/types';

function editor(...lines: string[]) {
  let state = EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: lines.map((l) => makeParagraph('action', l)) }), plugins: [history({ newGroupDelay: -1 })] });
  const total = new TypedCount();
  const send = (tr: Transaction) => {
    const next = state.apply(tr);
    const n = typedWords(tr, state.doc, next.doc);
    total.add(n);
    state = next;
    return n;
  };
  const end = () => state.doc.content.size - 1;
  /** One character at a time at the end, as a keyboard does. */
  const type = (t: string) => { for (const c of t) send(state.tr.insertText(c, end())); };
  const back = (n: number) => { for (let i = 0; i < n; i++) send(state.tr.delete(end() - 1, end())); };
  return { send, type, back, end, total, get state() { return state; } };
}
const many = (n: number) => Array.from({ length: n }, (_, i) => `kata${i}`).join(' ');

describe('words that were written', () => {
  it('85 words without a pause count in full', () => {
    const e = editor('');
    e.type(many(85));
    expect(e.total.take()).toBe(85);
  });
  it('15 typed words and a pasted page: 15', () => {
    const e = editor('');
    e.type(many(15));
    e.send(e.state.tr.insertText(` ${many(100)}`, e.end()).setMeta('uiEvent', 'paste'));
    expect(e.total.take()).toBe(15);
  });
  it('a short paste, a drop, cut, Undo and what the app changes itself: none', () => {
    const e = editor('Satu dua.');
    expect(e.send(e.state.tr.insertText(` ${many(45)}`, e.end()).setMeta('uiEvent', 'paste'))).toBe(0);
    expect(e.send(e.state.tr.insertText(' tiga', e.end()).setMeta('uiEvent', 'drop'))).toBe(0);
    expect(e.send(e.state.tr.delete(1, 5).setMeta('uiEvent', 'cut'))).toBe(0);
    undo(e.state, (tr) => expect(e.send(tr)).toBe(0));
    expect(e.send(e.state.tr.insertText('PAK ', 1).setMeta(NOT_TYPED, true))).toBe(0);
    expect(e.send(e.state.tr.insertText(` ${many(61)}`, e.end()))).toBe(0);
    expect(e.total.take()).toBe(0);
  });
  it('a paste that only shows in beforeinput; dictation is writing', async () => {
    const e = editor('');
    sawInput('insertFromPaste');
    expect(e.send(e.state.tr.insertText('tiga kata tempelan', 1))).toBe(0);
    await new Promise((r) => setTimeout(r, 60));
    sawInput('insertFromDictation');
    sawInput('insertCompositionText');
    expect(e.send(e.state.tr.insertText(` ${many(40)}`, e.end()))).toBe(40);
  });
  it('a typo fixed is not a second word; a line rewritten is work', () => {
    const e = editor('');
    e.type('halo dunai');
    e.back(5);
    e.type('dunia');
    expect(e.total.take()).toBe(2);
    e.back(5); // taken back after a save
    e.total.take();
    e.type('dunia');
    expect(e.total.take()).toBe(0);
    e.send(e.state.tr.delete(1, e.end()));
    e.type('dua kata');
    expect(e.total.take()).toBe(2);
  });
  it('Enter in the middle of a line writes nothing, in the middle of a word makes two', () => {
    const e = editor('satu dua');
    const enter = (at: number) => { e.send(e.state.tr.setSelection(TextSelection.create(e.state.doc, at))); splitBlock(e.state, (tr) => e.total.add(typedWords(tr, e.state.doc, tr.doc))); return e.total.take(); };
    expect([enter(6), enter(3)]).toEqual([0, 1]);
  });
  it('1,000 random edits: the same as counting the whole script before and after', () => {
    let seed = 5;
    const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const words = (e: ReturnType<typeof editor>) => { let n = 0; e.state.doc.forEach((p) => (n += p.textContent.match(/\S+/g)?.length ?? 0)); return n; };
    const e = editor('aa aa aa', 'a', '', 'aa a aa');
    for (let i = 0; i < 1000; i++) {
      const size = e.state.doc.content.size;
      const a = TextSelection.near(e.state.doc.resolve(r(size))).from;
      const b = TextSelection.near(e.state.doc.resolve(r(size))).from;
      const was = words(e);
      const [lo, hi] = [Math.min(a, b), Math.min(Math.max(a, b), Math.min(a, b) + r(6))];
      const tr = r(3) ? e.state.tr.insertText(['a', ' ', 'a a', ' a'][r(4)], lo, r(2) ? lo : hi) : r(2) ? e.state.tr.replace(lo, lo, Slice.empty) : e.state.tr.split(lo);
      const n = e.send(tr);
      expect(n, `suntingan ${i}`).toBe(words(e) - was);
    }
  });
});
