// Story Map marks in the editor. The act or sequence that starts at a scene is an attribute of that scene heading, so
// Undo restores it together with the text. A mark is a boundary, not a property of the scene: when its scene is moved
// or deleted, the next scene of the same part takes it over, in the same undo step.

import type { Node as PMNode } from 'prosemirror-model';
import { isHistoryTransaction } from 'prosemirror-history';
import { Plugin, type EditorState, type Transaction } from 'prosemirror-state';
import type { StoryMark } from '../model/types';

type Level = keyof StoryMark;
const LEVELS: Level[] = ['act', 'seq'];

interface Heading {
  id: string;
  story: StoryMark | null;
}

const markOf = (n: PMNode): StoryMark | null => (n.attrs.story as StoryMark | null) ?? null;

export function sceneHeadings(doc: PMNode): Heading[] {
  const out: Heading[] = [];
  doc.forEach((n) => {
    if (n.attrs.type === 'scene') out.push({ id: n.attrs.id as string, story: markOf(n) });
  });
  return out;
}

/**
 * The scene that takes over `level` when scene `i` leaves: the next one that stays, unless a new part (of the same
 * level, or an act for a sequence) starts first. Then the part is left without a scene.
 */
export function heir(list: Heading[], i: number, level: Level, stays: (id: string) => boolean): string | null {
  for (let j = i + 1; j < list.length; j++) {
    const m = list[j].story;
    if (m?.[level] || (level === 'seq' && m?.act)) return null;
    if (stays(list[j].id)) return list[j].id;
  }
  return null;
}

/** Apply new marks (by paragraph id; null = none) to the document in `tr`. Returns whether anything changed. */
export function writeMarks(tr: Transaction, marks: Map<string, StoryMark | null>): boolean {
  let changed = false;
  tr.doc.forEach((n, pos) => {
    const want = marks.get(n.attrs.id as string);
    if (want === undefined) return;
    const clean = want && (want.act || want.seq) ? { ...(want.act ? { act: want.act } : {}), ...(want.seq ? { seq: want.seq } : {}) } : null;
    if (JSON.stringify(clean) === JSON.stringify(markOf(n))) return;
    tr.setNodeMarkup(pos, undefined, { ...n.attrs, story: clean });
    changed = true;
  });
  return changed;
}

/** Marks after scene `id` is taken out of the order and put back elsewhere (see moveScene). */
export function marksAfterMove(list: Heading[], from: number, to: number): Map<string, StoryMark | null> {
  const out = new Map<string, StoryMark | null>();
  const get = (id: string) => out.get(id) ?? list.find((h) => h.id === id)?.story ?? {};
  const moved = list[from];
  if (moved.story) {
    out.set(moved.id, null);
    for (const lv of LEVELS) {
      const id = moved.story[lv];
      const next = id ? heir(list, from, lv, () => true) : null;
      if (id && next) out.set(next, { ...get(next), [lv]: id });
    }
  }
  // Moved to the very top of a script whose first scene opens a part: it joins that part instead of standing before it.
  if (to === 0 && from !== 0 && list[0].story) {
    out.set(moved.id, { ...list[0].story });
    out.set(list[0].id, null);
  }
  return out;
}

/** Let part `partId` start at scene `sceneId` (null = no starting scene). */
export function placePart(state: EditorState, level: Level, partId: string, sceneId: string | null): Transaction | null {
  return placeParts(state, [{ level, part: partId, scene: sceneId }]);
}

export function placeParts(state: EditorState, places: { level: Level; part: string; scene: string | null }[]): Transaction | null {
  const marks = new Map<string, StoryMark | null>();
  const now = new Map<string, StoryMark>();
  state.doc.forEach((n) => now.set(n.attrs.id as string, markOf(n) ?? {}));
  const get = (id: string) => marks.get(id) ?? now.get(id) ?? {};
  for (const { level, part, scene } of places) {
    for (const id of now.keys()) if (get(id)[level] === part) marks.set(id, { ...get(id), [level]: undefined });
    if (scene && now.has(scene)) marks.set(scene, { ...get(scene), [level]: part });
  }
  const tr = state.tr;
  return writeMarks(tr, marks) ? tr : null;
}

/** Remove the marks of these parts. */
export function clearParts(state: EditorState, ids: string[]): Transaction | null {
  const marks = new Map<string, StoryMark | null>();
  state.doc.forEach((n) => {
    const m = markOf(n);
    if (!m) return;
    const left: StoryMark = { act: m.act && ids.includes(m.act) ? undefined : m.act, seq: m.seq && ids.includes(m.seq) ? undefined : m.seq };
    if (left.act !== m.act || left.seq !== m.seq) marks.set(n.attrs.id as string, left);
  });
  const tr = state.tr;
  return marks.size && writeMarks(tr, marks) ? tr : null;
}

/** Keeps the marks right while the script is edited: a deleted heading hands over, a duplicated one is cleaned. */
export function storyPlugin(): Plugin {
  return new Plugin({
    appendTransaction(trs, old, state) {
      // Undo and redo restore the marks themselves.
      if (!trs.some((t) => t.docChanged) || trs.some((t) => isHistoryTransaction(t))) return null;
      const had = new Map<string, { level: Level; holder: string }>();
      old.doc.forEach((n) => {
        const m = markOf(n);
        if (m) for (const lv of LEVELS) if (m[lv]) had.set(`${lv}:${m[lv]}`, { level: lv, holder: n.attrs.id as string });
      });
      if (!had.size) return null;
      const holders = new Map<string, string[]>();
      state.doc.forEach((n) => {
        const m = markOf(n);
        if (m) for (const lv of LEVELS) if (m[lv]) holders.set(`${lv}:${m[lv]}`, [...(holders.get(`${lv}:${m[lv]}`) ?? []), n.attrs.id as string]);
      });
      const marks = new Map<string, StoryMark | null>();
      const now = new Map<string, StoryMark>();
      const get = (id: string) => marks.get(id) ?? now.get(id) ?? {};
      let list: Heading[] | undefined;
      for (const [key, { level, holder }] of had) {
        const ids = holders.get(key) ?? [];
        if (ids.length === 1) continue;
        if (!now.size) state.doc.forEach((n) => now.set(n.attrs.id as string, markOf(n) ?? {}));
        const part = key.slice(key.indexOf(':') + 1);
        if (ids.length > 1) {
          const keep = ids.includes(holder) ? holder : ids[0];
          for (const id of ids) if (id !== keep) marks.set(id, { ...get(id), [level]: undefined });
          continue;
        }
        // Cleared on purpose (Story Map), the scene itself is still there.
        if (now.has(holder)) continue;
        list ??= sceneHeadings(old.doc);
        const i = list.findIndex((h) => h.id === holder);
        const next = i < 0 ? null : heir(list, i, level, (id) => now.has(id));
        if (next) marks.set(next, { ...get(next), [level]: part });
      }
      if (!marks.size) return null;
      const tr = state.tr;
      return writeMarks(tr, marks) ? tr : null;
    },
  });
}
