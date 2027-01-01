import { splitBlock, joinBackward } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state';
import type { DecorationSet } from 'prosemirror-view';
import { describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { enterCommand } from '../src/editor/commands';
import { marksPlugin, movedMarks, setMarks } from '../src/editor/marks';
import { moveScene } from '../src/editor/scenes';
import { scriptToDoc } from '../src/editor/schema';
import { uniqueIdsPlugin } from '../src/editor/view';
import { locate, spanOf } from '../src/model/anchor';
import { makeParagraph, type Bookmark, type Comment, type ElementType, type Paragraph } from '../src/model/types';
import { parseProject } from '../src/project';

const P = (t: ElementType, s: string, id: string): Paragraph => ({ ...makeParagraph(t, s), id });

describe('finding the words of a comment', () => {
  const T = 'Aku tahu. Aku tahu. Aku tahu.';
  it('the second of three equal phrases, also when one is added in front', () => {
    const s = spanOf(T, 10, 18);
    expect(locate(T, s, 'Aku tahu')).toEqual([10, 18]);
    expect(locate(`Nah. ${T}`, s, 'Aku tahu')).toEqual([15, 23]);
  });
  it('says so when two places look the same', () => {
    expect(locate('Ya. Ya. Ya. Ya.', spanOf('Ya. Ya. Ya.', 4, 6), 'Ya')).toBe('unsure');
    expect(locate(T, undefined, 'Aku tahu')).toBe('unsure'); // from before places were kept
    expect(locate('Aku tahu itu.', undefined, 'Aku tahu')).toEqual([0, 8]);
  });
  it('a common word in an entirely different sentence is not it', () => {
    const s = spanOf('Ia berdiri di dekat pintu.', 20, 25);
    expect(locate('Sebuah pintu terbuka lebar', s, 'pintu')).toBe('gone');
    expect(locate('Perlahan ia berdiri di dekat pintu itu.', s, 'pintu')).toEqual([29, 34]);
  });
  it('words cut short and then back are taken whole again', () => {
    const s = spanOf('Lampu neon', 0, 10);
    expect(locate('Lampu neon berkedip.', s, 'neon berkedip')).toEqual([0, 10]); // the quote does not cover them
    expect(locate('Lampu neon berkedip.', s, 'Lampu neon berkedip')).toEqual([0, 19]);
  });
});

/** The editor with a comment in it, followed the way src/comments.ts does. */
function follow(ps: Paragraph[], comments: Comment[], bookmarks: Bookmark[] = []) {
  setActiveScript({ format: 'film' });
  const plugin = marksPlugin();
  const view = { composing: false, state: EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }), plugins: [history({ newGroupDelay: -1 }), uniqueIdsPlugin(), plugin] }), dispatch(tr: Transaction) { this.state = this.state.apply(tr); } };
  let c = comments;
  let b = bookmarks;
  /** What happens after every layout and before every save. */
  const settle = () => {
    const at = movedMarks(view.state);
    const on = <T extends { id: string }>(x: T): T => ({ ...x, ...at.get(x.id) });
    c = c.map(on);
    b = b.map(on);
    setMarks(view as never, { comments: c, bookmarks: b });
  };
  setMarks(view as never, { comments: c, bookmarks: b });
  const at = (para: number, off: number) => {
    let p = 0;
    for (let i = 0; i < para; i++) p += view.state.doc.child(i).nodeSize;
    return p + 1 + off;
  };
  return {
    view, settle, at,
    run: (cmd: (s: EditorState, d: (tr: Transaction) => void) => boolean) => cmd(view.state, (tr) => view.dispatch(tr)),
    cursor: (para: number, off: number) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at(para, off)))),
    marked: () => (plugin.getState(view.state)!.set as DecorationSet).find().filter((d) => d.to > d.from).map((d) => `${view.state.doc.resolve(d.from).index(0)}:${d.from - at(view.state.doc.resolve(d.from).index(0), 0)}:${view.state.doc.textBetween(d.from, d.to)}`),
    comment: () => c[0],
    bookmark: () => b[0],
    texts: () => { const o: string[] = []; view.state.doc.forEach((n) => o.push(n.textContent)); return o; },
  };
}
const words = (p: Paragraph, text: string, from: number, to: number): Comment => ({ id: 'k', para: p.id, quote: text.slice(from, to), span: spanOf(text, from, to), text: 'x', at: 1 });
const KEY = 'Ia mengambil kunci. Ratih menyembunyikan kunci.';

describe('comments while the script is edited', () => {
  const start = () => { const p = P('action', KEY, 'a'); return follow([P('scene', 'INT. A', 's'), p, P('action', 'Diam.', 'z')], [words(p, KEY, 41, 46)], [{ id: 'm', para: 'z' }]); };

  it('the second of two equal words stays the one', () => {
    const e = start();
    e.settle();
    expect(e.marked()).toEqual(['1:41:kunci']);
    e.view.dispatch(e.view.state.tr.insertText('Satu kunci. ', e.at(1, 0)));
    e.settle();
    expect(e.marked()).toEqual(['1:53:kunci']);
  });

  it('Enter before the words takes the comment along, joining brings it back, Undo and Redo too', () => {
    const e = start();
    e.cursor(1, 20);
    e.run(splitBlock);
    e.settle();
    expect(e.marked()).toEqual(['2:21:kunci']);
    const moved = e.comment().para;
    expect(moved).not.toBe('a');
    e.cursor(2, 0);
    e.run(joinBackward);
    e.settle();
    expect([e.comment().para, e.marked()]).toEqual(['a', ['1:41:kunci']]);
    e.run(undo); e.settle();
    expect([e.comment().para, e.marked()]).toEqual([moved, ['2:21:kunci']]);
    e.run(undo); e.settle();
    expect([e.comment().para, e.marked()]).toEqual(['a', ['1:41:kunci']]);
    e.run(redo); e.settle();
    expect(e.marked()).toEqual(['2:21:kunci']);
  });

  it('Enter inside the words keeps the part before it; Undo makes it whole again', () => {
    const e = start();
    e.cursor(1, 43);
    e.run(splitBlock);
    e.settle();
    expect(e.marked()).toEqual(['1:41:ku']);
    expect(e.comment().quote).toBe('kunci');
    e.run(undo); e.settle();
    expect(e.marked()).toEqual(['1:41:kunci']);
  });

  it('Enter with the app\'s own command at the start of a line: a comment on the whole line goes with its words', () => {
    const p = P('action', KEY, 'a');
    const e = follow([P('action', 'Awal.', 'q'), p], [{ id: 'k', para: 'a', text: 'x', at: 1 }], [{ id: 'm', para: 'a' }]);
    e.cursor(1, 0);
    e.run(enterCommand);
    e.settle();
    const i = e.texts().indexOf(KEY);
    expect(e.view.state.doc.child(i).attrs.id).toBe(e.comment().para);
    expect(e.bookmark().para).toBe(e.comment().para);
  });

  it('a bookmark on a line that is joined to the one before stays on those words', () => {
    const e = start();
    e.cursor(2, 0);
    e.run(joinBackward);
    e.settle();
    expect(e.bookmark().para).toBe('a');
    e.run(undo); e.settle();
    expect(e.bookmark().para).toBe('z');
  });

  it('editing inside the words keeps them marked, and what was written about stays known', () => {
    const e = start();
    e.view.dispatch(e.view.state.tr.insertText('ci-kun', e.at(1, 43)));
    e.settle();
    expect(e.marked()).toEqual(['1:41:kuci-kunnci']);
    expect(e.comment().quote).toBe('kunci');
    e.run(undo); e.settle();
    expect(e.marked()).toEqual(['1:41:kunci']);
  });

  it('other text pasted over the line: nothing is marked, even with the same word in it; Undo brings it back', () => {
    const e = start();
    e.view.dispatch(e.view.state.tr.insertText('Di meja ada kunci mobil', e.at(1, 0), e.at(1, KEY.length)));
    e.settle();
    expect(e.marked()).toEqual([]);
    e.run(undo); e.settle();
    expect(e.marked()).toEqual(['1:41:kunci']);
  });

  it('deleted and undone; a moved scene; a copy above or below the original', () => {
    const e = start();
    e.view.dispatch(e.view.state.tr.delete(e.at(1, 0) - 1, e.at(2, 0) - 1));
    e.settle();
    expect(e.marked()).toEqual([]);
    e.run(undo); e.settle();
    expect(e.marked()).toEqual(['1:41:kunci']);

    const p = P('action', KEY, 'a');
    const f = follow([P('scene', 'INT. A', 's'), p, P('scene', 'INT. B', 't'), P('action', 'Kosong.', 'u')], [words(p, KEY, 41, 46)]);
    f.view.dispatch(moveScene(f.view.state, 0, 1)!);
    f.settle();
    expect([f.comment().para, f.marked()]).toEqual(['a', ['3:41:kunci']]);
    const copy = f.view.state.doc.child(3);
    f.view.dispatch(f.view.state.tr.insert(0, copy));
    f.settle();
    expect([f.comment().para, f.marked()]).toEqual(['a', ['4:41:kunci']]);
    f.view.dispatch(f.view.state.tr.insert(f.view.state.doc.content.size, copy));
    f.settle();
    expect(f.marked()).toEqual(['4:41:kunci']);
  });

  it('2,000 random edits with Undo and Redo: a mark is always on words that are there', () => {
    let seed = 11;
    const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 40; round++) {
      const e = start();
      for (let k = 0; k < 50; k++) {
        const n = r(e.view.state.doc.childCount);
        const size = e.view.state.doc.child(n).content.size;
        const what = r(7);
        if (what < 2) e.view.dispatch(e.view.state.tr.insertText(['kunci ', 'x', 'Ratih '][r(3)], e.at(n, r(size + 1))));
        else if (what === 2) { e.cursor(n, r(size + 1)); e.run(splitBlock); }
        else if (what === 3) { e.cursor(n, 0); e.run(joinBackward); }
        else if (what === 4 && size > 3) { const a = r(size - 2); e.view.dispatch(e.view.state.tr.delete(e.at(n, a), e.at(n, a + 1 + r(3)))); }
        else if (what === 5) e.run(undo);
        else if (what === 6) e.run(redo);
        if (r(3)) e.settle();
      }
      e.settle();
      const c = e.comment();
      const ids: string[] = [];
      e.view.state.doc.forEach((q) => ids.push(q.attrs.id));
      expect(new Set(ids).size).toBe(ids.length);
      if (e.marked().length) {
        expect(e.marked()).toHaveLength(1);
        const [i, a, t] = e.marked()[0].split(':');
        expect([c.para, c.span!.from, c.span!.text]).toEqual([ids[+i], +a, t]);
      }
    }
  });
});

describe('two paragraphs with one id in a damaged project file', () => {
  const file = (comments: unknown[], more = {}) => parseProject(JSON.stringify({ kinotura: 1, scripts: [{ id: 'r', title: 'T', script: { title: 'T', paragraphs: [P('scene', 'INT. A', 'p'), P('action', 'Pertama saja.', 'p'), P('action', 'Kedua berbeda.', 'p'), P('action', 'Biasa.', 'q')], comments, bookmarks: [{ id: 'm', para: 'p' }, { id: 'n', para: 'q' }], ...more } }] }))[0].script;
  it('a comment goes to the one that has its words; without that it has no place rather than a wrong one', () => {
    const s = file([{ id: 'a', para: 'p', quote: 'Kedua', text: 'x', at: 1 }, { id: 'b', para: 'p', text: 'y', at: 1 }, { id: 'c', para: 'q', text: 'z', at: 1 }]);
    expect(s.comments!.map((c) => c.para)).toEqual([s.paragraphs[2].id, '', 'q']);
    expect(s.bookmarks!.map((b) => b.para)).toEqual(['', 'q']);
  });
  it('beats and setups lose only the link that is unclear', () => {
    const s = file([], { beats: [{ id: 'b', title: 'B', scenes: ['p', 'q'] }], setups: [{ id: 's', title: 'S', setup: 'p', payoff: 'q' }] });
    expect(s.beats![0].scenes).toEqual(['q']);
    expect(s.setups![0]).toEqual({ id: 's', title: 'S', payoff: 'q' });
  });
  it('a damaged place is dropped, the comment stays', () => {
    expect(file([{ id: 'a', para: 'q', quote: 'Biasa', text: 'x', at: 1, span: { from: 'x' } }]).comments![0]).toEqual({ id: 'a', para: 'q', quote: 'Biasa', text: 'x', at: 1 });
  });
});
