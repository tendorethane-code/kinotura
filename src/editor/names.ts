// Names are not spelling mistakes: wherever a character of this script is mentioned, the browser's spell checker is told
// to look away. Decorations only; the document never changes. Only around what is on the screen: a mark on every mention
// of a long script (2,200 in 120 pages) made each keystroke 11 ms slower.

import type { Node as PMNode } from 'prosemirror-model';
import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import { namesIn } from './rename';

interface Seen {
  /** First and last paragraph to mark. */
  range: [number, number];
  set: DecorationSet;
}
const key = new PluginKey<Seen>('names');
/** Set on the transaction that brings a new layout: the names are looked up again in it, without an update of their own. */
export const LAID_OUT = 'kinotura-laid-out';
/** Paragraphs beyond the edges of the screen that are marked along. */
const AROUND = 16;

/** The words of every name that speaks, longest first: "PAK BUDI" gives BUDI and PAK. */
export function nameWords(doc: PMNode): string[] {
  const out = new Set<string>();
  // The same few cues stand there hundreds of times: each is taken apart once.
  const cues = new Set<string>();
  doc.forEach((p) => {
    if (p.attrs.type === 'character' && p.firstChild) cues.add(p.childCount === 1 ? p.firstChild.text! : p.textContent);
  });
  for (const c of cues) for (const n of namesIn(c)) for (const w of n.split(/[^\p{L}'’-]+/u)) if (w.length >= 3) out.add(w);
  return [...out].sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
}

/** Where they are mentioned in a text, with a capital; the ending may be Indonesian or English (Ratihlah, Budi's). */
export function mentionsOf(text: string, words: string[]): [number, number][] {
  if (!words.length || !text) return [];
  return find(text, pattern(words));
}
let last: { of: string; re: RegExp } | undefined;
function pattern(words: string[]): RegExp {
  const of = words.join('|');
  if (last?.of !== of) last = { of, re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:nya|lah|kah|pun|ku|mu|['’]s)?(?![\\p{L}\\p{N}])`, 'giu') };
  return last.re;
}
function find(text: string, re: RegExp): [number, number][] {
  const out: [number, number][] = [];
  for (const m of text.matchAll(re)) if (/^\p{Lu}/u.test(m[0])) out.push([m.index, m.index + m[0].length]);
  return out;
}

/** Paragraph nodes never change, so what was found in one holds until the names do. */
let seen = new WeakMap<PMNode, [number, number][]>();
let seenFor = '';

function build(doc: PMNode, [first, until]: [number, number]): DecorationSet {
  const words = nameWords(doc);
  if (!words.length) return DecorationSet.empty;
  const re = pattern(words);
  if (seenFor !== last!.of) {
    seen = new WeakMap();
    seenFor = last!.of;
  }
  const decos: Decoration[] = [];
  doc.forEach((p, pos, i) => {
    if (i < first || i > until || p.attrs.type === 'character' || !p.content.size) return; // a cue is not checked at all (schema.ts)
    let hits = seen.get(p);
    if (!hits) seen.set(p, (hits = find(p.textContent, re)));
    for (const [a, b] of hits) decos.push(Decoration.inline(pos + 1 + a, pos + 1 + b, { spellcheck: 'false' }));
  });
  return DecorationSet.create(doc, decos);
}

/** The paragraphs on the screen and a little beyond. */
function visible(view: EditorView): [number, number] {
  const box = (view.dom.closest('.desk') ?? view.dom).getBoundingClientRect();
  const x = view.dom.getBoundingClientRect().left + 20;
  const at = (y: number, otherwise: number) => {
    const p = view.posAtCoords({ left: x, top: y });
    return p ? view.state.doc.resolve(p.pos).index(0) : otherwise;
  };
  const caret = view.state.selection.$head.index(0);
  return [Math.max(0, at(box.top + 4, caret) - AROUND), at(box.bottom - 4, caret) + AROUND];
}

export function namesPlugin(): Plugin<Seen> {
  return new Plugin<Seen>({
    key,
    state: {
      // Nothing yet: the first layout brings them.
      init: () => ({ range: [0, 2 * AROUND], set: DecorationSet.empty }),
      apply(tr, s) {
        const range = (tr.getMeta(key) as [number, number] | undefined) ?? (tr.getMeta(LAID_OUT) ? s.range : undefined);
        if (range) return { range, set: build(tr.doc, range) };
        return tr.docChanged ? { range: s.range, set: s.set.map(tr.mapping, tr.doc) } : s;
      },
    },
    props: { decorations: (state) => key.getState(state)?.set },
    view(view) {
      const desk = view.dom.closest('.desk');
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onScroll = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const now = key.getState(view.state)?.range;
          if (view.isDestroyed || !now) return;
          const [a, b] = visible(view);
          // Still inside what is marked: nothing to do.
          if ((a + AROUND / 2 < now[0] || b - AROUND / 2 > now[1]) && !view.composing) view.dispatch(view.state.tr.setMeta(key, [a, b]).setMeta('addToHistory', false));
        }, 120);
      };
      desk?.addEventListener('scroll', onScroll, { passive: true });
      return {
        destroy() {
          clearTimeout(timer);
          desk?.removeEventListener('scroll', onScroll);
        },
      };
    },
  });
}
