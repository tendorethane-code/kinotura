// Scenes as blocks of paragraphs, for the scene cards: move a whole scene, edit its card.

import type { Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';
import type { SceneCard } from '../model/types';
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
