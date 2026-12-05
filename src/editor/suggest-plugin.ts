import { Plugin, PluginKey, type EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { ElementType } from '../model/types';
import { prefs } from './prefs';
import { docToParagraphs } from './schema';
import { suggest, vocabulary, type ScriptVocabulary, type Suggestion } from './suggest';

// The SmartType popup: shows suggestions while typing a cue, a scene heading or a transition.
// Arrow keys move, Enter or Tab accepts, Esc closes; on touch screens a tap accepts.

interface State {
  items: Suggestion[];
  index: number;
}

const key = new PluginKey<State>('suggest');
const TYPES: ElementType[] = ['character', 'scene', 'transition'];
let vocabCache: { doc: unknown; vocab: ScriptVocabulary } | undefined;

function vocabFor(state: EditorState): ScriptVocabulary {
  // Names and places come from the rest of the script, not from the line being typed.
  const { $from } = state.selection;
  if (vocabCache?.doc !== state.doc) {
    const paras = docToParagraphs(state.doc).filter((_p, i) => i !== $from.index(0));
    vocabCache = { doc: state.doc, vocab: vocabulary(paras) };
  }
  return vocabCache.vocab;
}

function compute(state: EditorState): Suggestion[] {
  const sel = state.selection;
  if (!sel.empty || !prefs().suggestions) return [];
  const { $from } = sel;
  const para = $from.parent;
  const type = para.attrs.type as ElementType;
  if (!TYPES.includes(type) || $from.parentOffset !== para.content.size) return [];
  return suggest(type, para.textContent, vocabFor(state));
}

function accept(view: EditorView, s: Suggestion): void {
  const { $from } = view.state.selection;
  const start = $from.start();
  const end = $from.end();
  const tr = view.state.tr.insertText(s.insert, start + s.from, end).setMeta(key, { close: true });
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

export function suggestPlugin(): Plugin<State> {
  return new Plugin<State>({
    key,
    state: {
      init: () => ({ items: [], index: 0 }),
      apply(tr, prev, _old, next) {
        const meta = tr.getMeta(key) as { close?: boolean; index?: number } | undefined;
        if (meta?.close) return { items: [], index: 0 };
        if (meta?.index !== undefined) return { ...prev, index: meta.index };
        if (tr.docChanged) return { items: compute(next), index: 0 };
        if (tr.selectionSet) return { items: [], index: 0 };
        return prev;
      },
    },
    props: {
      handleKeyDown(view, event) {
        const st = key.getState(view.state);
        if (!st?.items.length) return false;
        const n = st.items.length;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const index = (st.index + (event.key === 'ArrowDown' ? 1 : n - 1)) % n;
          view.dispatch(view.state.tr.setMeta(key, { index }));
          return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          accept(view, st.items[st.index]);
          return true;
        }
        if (event.key === 'Escape') {
          view.dispatch(view.state.tr.setMeta(key, { close: true }));
          return true;
        }
        return false;
      },
    },
    view(view) {
      const box = document.createElement('div');
      box.className = 'suggest';
      box.setAttribute('role', 'listbox');
      box.hidden = true;
      document.body.appendChild(box);
      const render = () => {
        const st = key.getState(view.state);
        if (!st?.items.length || !view.hasFocus()) {
          box.hidden = true;
          return;
        }
        box.replaceChildren(
          ...st.items.map((s, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = s.label;
            b.setAttribute('role', 'option');
            b.className = i === st.index ? 'active' : '';
            b.addEventListener('pointerdown', (e) => e.preventDefault());
            b.addEventListener('click', () => accept(view, s));
            return b;
          }),
        );
        box.hidden = false;
        const c = view.coordsAtPos(view.state.selection.from);
        const vv = window.visualViewport;
        const viewBottom = (vv ? vv.height + vv.offsetTop : window.innerHeight) - 64;
        const h = box.offsetHeight;
        const top = c.bottom + 6 + h > viewBottom ? c.top - h - 6 : c.bottom + 6;
        box.style.top = `${Math.max(8, top)}px`;
        box.style.left = `${Math.max(8, Math.min(c.left, window.innerWidth - box.offsetWidth - 8))}px`;
      };
      const onBlur = () => setTimeout(render, 0);
      view.dom.addEventListener('blur', onBlur);
      return {
        update: render,
        destroy() {
          view.dom.removeEventListener('blur', onBlur);
          box.remove();
        },
      };
    },
  });
}
