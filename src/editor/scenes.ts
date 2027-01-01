// Scenes as blocks of paragraphs, for the scene cards: move a whole scene, edit its card.

import type { Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';
import { newId, type SceneCard } from '../model/types';
import { schema } from './schema';
import { marksAfterMove, sceneHeadings, writeMarks } from './story';

export interface SceneBlock {
  /** Paragraph index of the heading. */
  para: number;
  /** Document positions: the heading's start and the end of the scene's last paragraph. */
  from: number;
  to: number;
}

/** Every scene: from its heading to just before the next heading (or the end). */
export function sceneBlocks(doc: PMNode): SceneBlock[] {
  const out: SceneBlock[] = [];
  doc.forEach((node, pos, i) => {
    if (node.attrs.type === 'scene') {
      if (out.length) out[out.length - 1].to = pos;
      out.push({ para: i, from: pos, to: doc.content.size });
    }
  });
  return out;
}

/**
 * Move scene `from` so it becomes scene number `to` (0-based, in the final order). One transaction,
 * so Ctrl+Z puts it back. Paragraphs before the first heading (FADE IN:) stay where they are.
 */
export function moveScene(state: EditorState, from: number, to: number): Transaction | null {
  const blocks = sceneBlocks(state.doc);
  if (from === to || !blocks[from] || to < 0 || to >= blocks.length) return null;
  const b = blocks[from];
  const slice = state.doc.slice(b.from, b.to);
  const tr = state.tr;
  tr.delete(b.from, b.to);
  const after = sceneBlocks(tr.doc);
  const at = to >= after.length ? tr.doc.content.size : after[to].from;
  tr.insert(at, slice.content);
  // Story Map: an act stays where it starts when its first scene is moved away (same step, so Undo restores both).
  const list = sceneHeadings(state.doc);
  if (list.some((h) => h.story)) writeMarks(tr, marksAfterMove(list, from, to));
  return tr.scrollIntoView();
}

/** Other words for the heading with this paragraph id. Null when nothing changes. */
export function setHeading(state: EditorState, id: string, text: string): Transaction | null {
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    if (tr || node.attrs.id !== id || node.textContent === text) return;
    const marks = node.firstChild?.marks ?? [];
    tr = text ? state.tr.replaceWith(pos + 1, pos + 1 + node.content.size, schema.text(text, marks)) : state.tr.delete(pos + 1, pos + 1 + node.content.size);
  });
  return tr;
}

/** Set (or clear) the card of the scene whose heading has this paragraph id. */
export function setSceneCard(state: EditorState, id: string, card: SceneCard): Transaction | null {
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    if (tr || node.attrs.id !== id) return;
    const clean: SceneCard = {};
    if (card.title?.trim()) clean.title = card.title.trim();
    if (card.summary?.trim()) clean.summary = card.summary.replace(/\s+$/, '');
    if (card.color) clean.color = card.color;
    clean.edited = true;
    tr = state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, card: clean });
  });
  return tr;
}

/**
 * Write a new scene (heading, then an empty action line) in front of the scene with index `before`, or at the end.
 * Returns the transaction and the new heading's paragraph id and index.
 */
export function insertScene(state: EditorState, before: number, heading: string, card?: SceneCard): { tr: Transaction; id: string; para: number } {
  const blocks = sceneBlocks(state.doc);
  const id = newId();
  const nodes = [
    schema.nodes.para.create({ type: 'scene', id, card: card ?? null }, heading ? schema.text(heading) : null),
    schema.nodes.para.create({ type: 'action', id: newId() }),
  ];
  const tr = state.tr;
  const only = state.doc.childCount === 1 ? state.doc.child(0) : null;
  if (only && !only.content.size) {
    // An empty script: its one blank line becomes the scene.
    tr.replaceWith(0, state.doc.content.size, nodes);
    return { tr, id, para: 0 };
  }
  const at = before < blocks.length ? blocks[before].from : state.doc.content.size;
  tr.insert(at, nodes);
  return { tr, id, para: before < blocks.length ? blocks[before].para : state.doc.childCount };
}
