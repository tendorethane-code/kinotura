// Daftar pemain per scene (Final Draft's Cast List, used by multi-camera shows): who is in the scene, under its heading.

import type { Node as PMNode } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';
import { newId } from '../model/types';
import { NOT_TYPED } from './typed';
import { namesIn } from './rename';
import { schema } from './schema';

export interface CastRow {
  /** Heading paragraph id. */
  scene: string;
  /** Position of the heading, and of the cast paragraph when there is one. */
  head: number;
  at?: number;
  now: string;
  want: string;
}

const split = (t: string) => t.replace(/^\s*\(|\)\s*$/g, '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);

/**
 * Each scene with the list it has and the one it should have: everyone who speaks, in order of appearance. Names the
 * writer added stay (extras without lines) as long as they are not somebody who speaks elsewhere and has left this scene.
 */
export function castRows(doc: PMNode): CastRow[] {
  const speakers = new Set<string>();
  doc.forEach((n) => void (n.attrs.type === 'character' && namesIn(n.textContent).forEach((x) => speakers.add(x))));
  const rows: (CastRow & { names: string[]; text: string })[] = [];
  doc.forEach((n, pos) => {
    if (n.attrs.type === 'scene') return void rows.push({ scene: n.attrs.id as string, head: pos, now: '', want: '', names: [], text: '' });
    const r = rows[rows.length - 1];
    if (!r) return;
    if (n.attrs.type === 'cast' && r.at === undefined) {
      r.at = pos;
      r.now = n.textContent;
    } else if (n.attrs.type === 'character') namesIn(n.textContent).forEach((x) => void (!r.names.includes(x) && r.names.push(x)));
    else if (n.attrs.type === 'action') r.text += ` ${n.textContent.toUpperCase()}`;
  });
  return rows.map(({ names, text, ...r }) => {
    const had = split(r.now);
    const extra = had.filter((x) => !names.includes(x) && (!speakers.has(x) || text.includes(x)));
    // The order the writer gave the list is kept; newcomers go behind.
    const all = [...had.filter((x) => names.includes(x) || extra.includes(x)), ...names.filter((x) => !had.includes(x))];
    return { ...r, want: all.length ? `(${all.join(', ')})` : '' };
  });
}

/** Write or correct every list. One undo step; null when all are right. */
export function writeCast(state: EditorState): Transaction | null {
  const tr = state.tr;
  for (const r of castRows(state.doc).reverse()) {
    if (r.at !== undefined) {
      const node = state.doc.nodeAt(r.at)!;
      if (r.now === r.want) continue;
      if (r.want) tr.replaceWith(r.at + 1, r.at + 1 + node.content.size, schema.text(r.want));
      else tr.delete(r.at, r.at + node.nodeSize);
    } else if (r.want) tr.insert(r.head + state.doc.nodeAt(r.head)!.nodeSize, schema.nodes.para.create({ type: 'cast', id: newId() }, schema.text(r.want)));
  }
  return tr.docChanged ? tr.setMeta(NOT_TYPED, true) : null;
}

export function removeCast(state: EditorState): Transaction | null {
  const tr = state.tr;
  for (const r of castRows(state.doc).reverse()) if (r.at !== undefined) tr.delete(r.at, r.at + state.doc.nodeAt(r.at)!.nodeSize);
  return tr.docChanged ? tr : null;
}
