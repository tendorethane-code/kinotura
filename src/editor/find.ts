import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state';
import type { Node as PMNode } from 'prosemirror-model';

// Find & replace over the script. Matches never cross paragraph boundaries.

export interface Match {
  from: number;
  to: number;
  para: number;
}

export function findAll(doc: PMNode, query: string, caseSensitive = false): Match[] {
  if (!query) return [];
  const q = caseSensitive ? query : query.toLocaleLowerCase();
  const out: Match[] = [];
  let i = 0;
  doc.forEach((node, pos) => {
    const text = caseSensitive ? node.textContent : node.textContent.toLocaleLowerCase();
    for (let at = text.indexOf(q); at >= 0; at = text.indexOf(q, at + Math.max(1, q.length))) {
      out.push({ from: pos + 1 + at, to: pos + 1 + at + query.length, para: i });
    }
    i += 1;
  });
  return out;
}

/** Select the first match after the cursor (wrapping around). Returns undefined when none. */
export function selectNext(state: EditorState, query: string, caseSensitive = false, backwards = false): Transaction | undefined {
  const matches = findAll(state.doc, query, caseSensitive);
  if (!matches.length) return undefined;
  const { from, to } = state.selection;
  const m = backwards
    ? [...matches].reverse().find((x) => x.from < from) ?? matches[matches.length - 1]
    : matches.find((x) => x.from >= to) ?? matches[0];
  return state.tr.setSelection(TextSelection.create(state.doc, m.from, m.to)).scrollIntoView();
}

/** Replace the selection if it is a match, then select the next one. */
export function replaceCurrent(state: EditorState, query: string, replacement: string, caseSensitive = false): Transaction | undefined {
  const { from, to } = state.selection;
  const selected = state.doc.textBetween(from, to);
  const isMatch = caseSensitive ? selected === query : selected.toLocaleLowerCase() === query.toLocaleLowerCase();
  if (!isMatch || from === to) return selectNext(state, query, caseSensitive);
  const tr = state.tr.insertText(replacement, from, to);
  const next = findAll(tr.doc, query, caseSensitive).find((x) => x.from >= from + replacement.length);
  if (next) tr.setSelection(TextSelection.create(tr.doc, next.from, next.to));
  return tr.scrollIntoView();
}

export function replaceAll(state: EditorState, query: string, replacement: string, caseSensitive = false): { tr: Transaction; count: number } {
  const matches = findAll(state.doc, query, caseSensitive);
  const tr = state.tr;
  for (const m of [...matches].reverse()) tr.insertText(replacement, m.from, m.to);
  return { tr, count: matches.length };
}
