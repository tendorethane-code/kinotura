// Versi lain: several ways to say one line, kept with the line. One of them stands in the script; the others wait in the
// paragraph's own data and never reach the PDF or .fdx.

import type { Node as PMNode } from 'prosemirror-model';
import { Plugin, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { Alternates, Run } from '../model/types';
import { NOT_TYPED } from './typed';
import { docToParagraphs, schema, scriptToDoc } from './schema';

export const ALT_EVENT = 'kinotura-alts';

const altsOf = (n: PMNode): Alternates | null => {
  const a = n.attrs.alts as Alternates | null;
  return a && Array.isArray(a.list) && a.list.length > 1 && a.at >= 0 && a.at < a.list.length ? a : null;
};
const runsOf = (n: PMNode): Run[] => docToParagraphs(schema.node('doc', null, [n]))[0].runs;
const contentOf = (runs: Run[]) => scriptToDoc({ title: '', paragraphs: [{ id: 'x', type: 'action', runs }] }).child(0).content;

function find(doc: PMNode, id: string): { node: PMNode; pos: number } | null {
  let hit: { node: PMNode; pos: number } | null = null;
  doc.forEach((node, pos) => void (!hit && node.attrs.id === id && (hit = { node, pos })));
  return hit;
}

/** All versions of a line, the one in the script with the words it has now. */
export function versionsOf(doc: PMNode, id: string): Alternates | null {
  const hit = find(doc, id);
  if (!hit) return null;
  const a = altsOf(hit.node);
  const now = runsOf(hit.node);
  return a ? { at: a.at, list: a.list.map((r, i) => (i === a.at ? now : r)) } : { at: 0, list: [now] };
}

function write(state: EditorState, id: string, next: Alternates): Transaction | null {
  const hit = find(state.doc, id);
  if (!hit) return null;
  const node = schema.nodes.para.create({ ...hit.node.attrs, alts: next.list.length > 1 ? next : null }, contentOf(next.list[next.at]));
  return state.tr.replaceWith(hit.pos, hit.pos + hit.node.nodeSize, node).setMeta(NOT_TYPED, true);
}

/** Put version `k` in the script. */
export function useVersion(state: EditorState, id: string, k: number): Transaction | null {
  const v = versionsOf(state.doc, id);
  return v && v.list[k] && k !== v.at ? write(state, id, { ...v, at: k }) : null;
}

/** A new, empty version in the script; what stood there is kept. */
export function addVersion(state: EditorState, id: string): Transaction | null {
  const v = versionsOf(state.doc, id);
  return v && write(state, id, { at: v.list.length, list: [...v.list, []] });
}

export function dropVersion(state: EditorState, id: string, k: number): Transaction | null {
  const v = versionsOf(state.doc, id);
  if (!v || v.list.length < 2 || !v.list[k]) return null;
  const list = v.list.filter((_, i) => i !== k);
  return write(state, id, { at: k === v.at ? Math.min(k, list.length - 1) : v.at - (k < v.at ? 1 : 0), list });
}

export function altsPlugin(): Plugin<DecorationSet> {
  const build = (doc: PMNode): DecorationSet => {
    const out: Decoration[] = [];
    doc.forEach((n, pos) => {
      const a = altsOf(n);
      if (!a) return;
      const id = n.attrs.id as string;
      const type = n.attrs.type as string;
      out.push(
        Decoration.widget(
          pos + 1,
          () => {
            const el = document.createElement('span');
            el.className = `alt-chip alt-${type}`;
            el.contentEditable = 'false';
            const add = (text: string, label: string, detail: object) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.textContent = text;
              b.setAttribute('aria-label', label);
              b.title = label;
              b.addEventListener('pointerdown', (e) => e.preventDefault());
              b.addEventListener('click', () => b.dispatchEvent(new CustomEvent(ALT_EVENT, { bubbles: true, detail: { id, ...detail } })));
              el.appendChild(b);
            };
            add('‹', 'Versi sebelumnya', { to: (a.at + a.list.length - 1) % a.list.length });
            add(`${a.at + 1}/${a.list.length}`, 'Semua versi baris ini', {});
            add('›', 'Versi berikutnya', { to: (a.at + 1) % a.list.length });
            return el;
          },
          { side: -1, key: `alt-${id}-${type}-${a.at}-${a.list.length}`, ignoreSelection: true, stopEvent: () => true },
        ),
      );
    });
    return out.length ? DecorationSet.create(doc, out) : DecorationSet.empty;
  };
  return new Plugin<DecorationSet>({
    state: {
      init: (_c, s) => build(s.doc),
      apply: (tr, set) => (tr.docChanged ? build(tr.doc) : set),
    },
    props: {
      decorations(state) {
        return this.getState(state);
      },
    },
  });
}
