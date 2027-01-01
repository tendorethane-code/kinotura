// How many words one edit wrote. Judged edit by edit, where its origin is known, and not from the size of the script
// between two saves: fast typing and dictation count in full, a paste does not, however short it is.

import { isHistoryTransaction } from 'prosemirror-history';
import type { Node as PMNode } from 'prosemirror-model';
import type { Transaction } from 'prosemirror-state';

/** Set on a transaction the app makes by itself (rename, replace all, putting an older version back). */
export const NOT_TYPED = 'kinotura-not-typed';

/**
 * A paste that does not say so: some phone keyboards hand over their clipboard as if it were typed. More words than
 * this in a single edit are not taken for writing (dictation arrives in shorter pieces).
 */
export const TYPED_AT_ONCE = 60;

const PASTES = /^insertFrom(?!Dictation|Composition)/;
let pastedAt = -Infinity;
/** Report `beforeinput`, for browsers that paste without a paste event. */
export function sawInput(inputType: string): void {
  if (PASTES.test(inputType)) pastedAt = performance.now();
}

const count = (doc: PMNode, from: number, to: number): number => {
  let n = 0;
  doc.forEach((p, pos) => {
    if (pos < to && pos + p.nodeSize > from) n += p.textContent.match(/\S+/g)?.length ?? 0;
  });
  return n;
};

/** Words in the paragraphs this edit touched, after it minus before it. */
function change(before: PMNode, after: PMNode): number {
  const start = before.content.findDiffStart(after.content);
  const end = before.content.findDiffEnd(after.content);
  if (start === null || !end) return 0;
  // With repeated letters the two searches can overlap.
  const over = Math.max(0, start - Math.min(end.a, end.b));
  return count(after, start - 1, end.b + over + 1) - count(before, start - 1, end.a + over + 1);
}

/** Words written by this edit; negative when words were taken back. 0 for a paste, Undo and the app's own changes. */
export function typedWords(tr: Transaction, before: PMNode, after: PMNode): number {
  const ui = tr.getMeta('uiEvent') as string | undefined;
  if (!tr.docChanged || ui === 'paste' || ui === 'drop' || ui === 'cut' || tr.getMeta(NOT_TYPED) || isHistoryTransaction(tr)) return 0;
  if (performance.now() - pastedAt < 50) return 0;
  const n = change(before, after);
  return n > TYPED_AT_ONCE ? 0 : n;
}

/** Adds up what was written until it is stored. */
export class TypedCount {
  private sum = 0;

  /** Backspacing a word and typing it again is one word; a passage deleted at once takes nothing away. */
  add(words: number): void {
    if (words >= -1) this.sum += words;
  }

  /** Words since the last call, never less than 0. A word taken back just now is still owed by the next ones. */
  take(): number {
    const n = Math.max(0, this.sum);
    this.sum = Math.max(-2, Math.min(0, this.sum));
    return n;
  }

  reset(): void {
    this.sum = 0;
  }
}
