// Put one paragraph back as it was in another version (Compare). Each is one undo step.

import type { Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';
import { newId, type Paragraph } from '../model/types';
import { scriptToDoc } from './schema';

const nodeOf = (p: Paragraph): PMNode => scriptToDoc({ title: '', paragraphs: [p] }).child(0);

function find(doc: PMNode, id: string): { pos: number; node: PMNode } | null {
  let hit: { pos: number; node: PMNode } | null = null;
  doc.forEach((node, pos) => {
    if (!hit && node.attrs.id === id) hit = { pos, node };
  });
  return hit;
}

/** The old words and element in the paragraph that stands there now; its id, card and comments stay. */
export function restoreText(state: EditorState, id: string, old: Paragraph): Transaction | null {
  const at = find(state.doc, id);
  if (!at) return null;
  const was = nodeOf(old);
  return state.tr.replaceWith(at.pos, at.pos + at.node.nodeSize, at.node.type.create({ ...at.node.attrs, type: was.attrs.type, rawType: was.attrs.rawType }, was.content));
}

/** A removed paragraph, back behind `after` (null = at the very top). */
export function insertOld(state: EditorState, old: Paragraph, after: string | null): { tr: Transaction; id: string } | null {
  const at = after === null ? null : find(state.doc, after);
  if (after !== null && !at) return null;
  // Its own id when that is free: then comments and links to it work again.
  const id = find(state.doc, old.id) ? newId() : old.id;
  return { tr: state.tr.insert(at ? at.pos + at.node.nodeSize : 0, nodeOf({ ...old, id })), id };
}

/** Take out a paragraph that was added since. */
export function removeAdded(state: EditorState, id: string): Transaction | null {
  const at = find(state.doc, id);
  return !at || state.doc.childCount < 2 ? null : state.tr.delete(at.pos, at.pos + at.node.nodeSize);
}
