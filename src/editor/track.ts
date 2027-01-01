// Tracked changes shown in the script: new words underlined, removed words struck through where they stood.

import type { Node as PMNode } from 'prosemirror-model';
import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { TrackedChange } from '../model/track';

const key = new PluginKey<DecorationSet>('track');

function gone(text: string, block: boolean, type = ''): HTMLElement {
  const el = document.createElement(block ? 'div' : 'del');
  el.className = block ? `tr-gone tr-${type}` : 'tr-del';
  el.contentEditable = 'false';
  el.textContent = text;
  return el;
}

function build(doc: PMNode, changes: TrackedChange[]): DecorationSet {
  if (!changes.length) return DecorationSet.empty;
  const starts: number[] = [];
  doc.forEach((_n, pos) => void starts.push(pos));
  const out: Decoration[] = [];
  for (const c of changes) {
    if (c.k === 'del') {
      out.push(Decoration.widget(starts[c.para] ?? doc.content.size, () => gone(c.words[0].text, true), { side: -2, key: `td-${c.id}-${c.words[0].text}`, ignoreSelection: true }));
      continue;
    }
    const start = starts[c.para];
    if (start === undefined || doc.child(c.para).attrs.id !== c.id) continue;
    let at = start + 1;
    for (const w of c.words) {
      if (w.k === 'del') out.push(Decoration.widget(at, () => gone(w.text, false), { side: -1, key: `tw-${c.id}-${at - start}-${w.text}`, ignoreSelection: true }));
      else {
        if (w.k === 'add' && w.text) out.push(Decoration.inline(at, at + w.text.length, { class: 'tr-add' }));
        at += w.text.length;
      }
    }
  }
  return DecorationSet.create(doc, out);
}

export function trackPlugin(): Plugin<DecorationSet> {
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, set) {
        const c = tr.getMeta(key) as TrackedChange[] | undefined;
        return c ? build(tr.doc, c) : tr.docChanged && set !== DecorationSet.empty ? set.map(tr.mapping, tr.doc) : set;
      },
    },
    props: { decorations: (s) => key.getState(s) },
  });
}

/** Show these changes (none = nothing marked). Not while an IME composes a word; the next layout comes back here. */
export function showTracked(view: EditorView, changes: TrackedChange[]): void {
  if (view.composing || (!changes.length && key.getState(view.state) === DecorationSet.empty)) return;
  view.dispatch(view.state.tr.setMeta(key, changes).setMeta('addToHistory', false));
}
