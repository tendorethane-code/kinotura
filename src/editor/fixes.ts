// What "Betulkan" does in Cek kesehatan naskah. Each is one transaction, so one Undo takes it back.

import type { EditorState, Transaction } from 'prosemirror-state';
import type { ElementType } from '../model/types';
import { renameCharacter } from './rename';
import { schema } from './schema';
import { NOT_TYPED } from './typed';

export type Fix =
  | { do: 'rename'; from: string; to: string }
  /** New text per paragraph id. */
  | { do: 'texts'; texts: [string, string][] }
  | { do: 'type'; ids: string[]; type: ElementType }
  /** Empty lines; one that has words by now stays. */
  | { do: 'remove'; ids: string[] };

export function applyFix(state: EditorState, fix: Fix): Transaction | null {
  if (fix.do === 'rename') return renameCharacter(state, fix.from, fix.to, { mentions: false, headings: false })?.setMeta(NOT_TYPED, true) ?? null;
  const tr = state.tr;
  const texts = new Map(fix.do === 'texts' ? fix.texts : []);
  const ids = new Set(fix.do === 'texts' ? texts.keys() : fix.ids);
  let left = state.doc.childCount;
  state.doc.forEach((node, pos) => {
    const id = node.attrs.id as string;
    if (!ids.has(id)) return;
    const at = tr.mapping.map(pos);
    if (fix.do === 'type') tr.setNodeMarkup(at, undefined, { ...node.attrs, type: fix.type, rawType: null });
    else if (fix.do === 'remove') {
      if (!node.content.size && left > 1) {
        tr.delete(at, at + node.nodeSize);
        left--;
      }
    } else {
      // Only what differs is replaced, so bold or underlined words around it stay as they are.
      const was = node.textContent;
      const now = texts.get(id)!;
      let a = 0;
      while (a < was.length && a < now.length && was[a] === now[a]) a++;
      let z = 0;
      while (z < was.length - a && z < now.length - a && was[was.length - 1 - z] === now[now.length - 1 - z]) z++;
      const from = at + 1 + a;
      const to = at + 1 + was.length - z;
      const piece = now.slice(a, now.length - z);
      const marks = state.doc.nodeAt(pos + 1 + Math.min(a, Math.max(0, was.length - 1)))?.marks ?? [];
      if (piece) tr.replaceWith(from, to, schema.text(piece, marks));
      else if (to > from) tr.delete(from, to);
    }
  });
  return tr.docChanged ? tr.setMeta(NOT_TYPED, true) : null;
}
