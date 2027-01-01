// The drawer of cut pieces (Laci potongan): lines taken out of the script but not thrown away.

import { Fragment, Slice, type Node as PMNode } from 'prosemirror-model';
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state';
import { newId, paragraphText, type Paragraph, type Scrap } from '../model/types';
import { docToParagraphs, schema, scriptToDoc } from './schema';
import { NOT_TYPED } from './typed';

/** The selected text, or without a selection the line at the cursor. Null when there is nothing to keep. */
export function takeOut(state: EditorState, at = Date.now()): { tr: Transaction; scrap: Scrap } | null {
  const { $from, $to, empty } = state.selection;
  let from = state.selection.from;
  let to = state.selection.to;
  if (empty) {
    from = $from.start(1);
    to = $from.end(1);
  }
  const picked: PMNode[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type !== schema.nodes.para) return false;
    const part = node.cut(Math.max(0, from - pos - 1), Math.min(node.content.size, to - pos - 1));
    if (part.content.size || node.attrs.type === 'scene') picked.push(part);
    return false;
  });
  // Marks of the Story Map and the revision stay with the script; the rest of a line goes along.
  const paragraphs = docToParagraphs(schema.node('doc', null, picked.length ? picked : [schema.node('para')])).map(({ story: _s, revision: _r, ...p }) => p);
  if (!picked.length || !paragraphs.some((p) => paragraphText(p).trim())) return null;
  let heading = '';
  for (let i = 0; i <= (empty ? $from : state.doc.resolve(from)).index(0); i++) if (state.doc.child(i).attrs.type === 'scene') heading = state.doc.child(i).textContent;
  const tr = state.tr;
  const whole = from === state.doc.resolve(from).start(1) && to === state.doc.resolve(to).end(1);
  const a = state.doc.resolve(from).index(0);
  const b = (empty ? $from : $to).index(0);
  if (whole && state.doc.childCount > b - a + 1) tr.delete(state.doc.resolve(from).before(1), state.doc.resolve(to).after(1));
  else tr.delete(from, to);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(tr.mapping.map(from), tr.doc.content.size - 1))));
  return { tr: tr.setMeta(NOT_TYPED, true).scrollIntoView(), scrap: { id: newId(), at, paragraphs, ...(heading.trim() ? { scene: heading.trim() } : {}) } };
}

/** Put the piece back: on the empty line at the cursor, else below the line the cursor is in. */
export function putBack(state: EditorState, paragraphs: Paragraph[]): { tr: Transaction; para: number } {
  const nodes: PMNode[] = [];
  scriptToDoc({ title: '', paragraphs }).forEach((n) => nodes.push(n));
  const $at = state.selection.$head;
  const line = $at.node(1);
  const tr = state.tr;
  const start = line.content.size ? $at.after(1) : $at.before(1);
  tr.replace(start, line.content.size ? start : $at.after(1), new Slice(Fragment.from(nodes), 0, 0));
  tr.setSelection(TextSelection.near(tr.doc.resolve(start + nodes.reduce((n, x) => n + x.nodeSize, 0) - 1), -1));
  return { tr: tr.setMeta(NOT_TYPED, true).scrollIntoView(), para: tr.doc.resolve(start + 1).index(0) };
}
