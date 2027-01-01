import { TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state';
import { looksLikeCharacterCue, looksLikeSceneHeading, looksLikeTransition } from '../model/elements';
import { active } from './active';
import { prefs } from './prefs';
import { newId, type ElementType } from '../model/types';
import { schema } from './schema';

function currentPara(state: EditorState) {
  const { $from } = state.selection;
  return { node: $from.parent, start: $from.before(), offset: $from.parentOffset };
}

/** Give the paragraph a new element type; an empty parenthetical gets "()" with the cursor inside. */
export function applyType(tr: Transaction, start: number, type: ElementType): Transaction {
  const node = tr.doc.nodeAt(start);
  if (!node) return tr;
  tr.setNodeMarkup(start, undefined, { ...node.attrs, type, rawType: null });
  if (type === 'parenthetical' && node.content.size === 0) {
    tr.insertText('()', start + 1);
    tr.setSelection(TextSelection.create(tr.doc, start + 2));
  }
  return tr;
}

export function setElement(type: ElementType): Command {
  return (state, dispatch) => {
    const { start, node } = currentPara(state);
    if (node.attrs.type === type) return true;
    if (dispatch) dispatch(applyType(state.tr, start, type).scrollIntoView());
    return true;
  };
}

/**
 * Enter. At the end of a paragraph it starts the element that normally follows (Character →
 * Dialogue, Scene Heading → Action...). On an empty Character/Dialogue/Parenthetical/Transition it
 * turns the line into Action, like Final Draft. An all-caps action line becomes a character cue.
 */
export const enterCommand: Command = (state, dispatch) => {
  const sel = state.selection;
  if (!sel.empty) return false;
  const { node, start, offset } = currentPara(state);
  let type = node.attrs.type as ElementType;
  const text = node.textContent;

  // Two columns: an empty line changes sides, so several audio lines can stand beside one picture.
  if (text.length === 0 && (type === 'video' || type === 'audio')) {
    if (dispatch) dispatch(applyType(state.tr, start, type === 'video' ? 'audio' : 'video'));
    return true;
  }
  if (text.length === 0 && type !== 'action' && type !== 'scene') {
    if (dispatch) dispatch(applyType(state.tr, start, 'action'));
    return true;
  }

  const tr = state.tr;
  const atEnd = offset === node.content.size;
  // Recognise the line before leaving it: fast typing or a paste can beat the autoDetect pass.
  let detected: ElementType | undefined;
  // "BUDI:" + Enter: a character cue written with a colon; the colon goes, dialogue follows.
  const colonCue = /^(\p{Lu}[\p{Lu}\d .'’()\-]{0,37}?)\s*:\s*$/u.exec(text);
  if (prefs().autodetect && atEnd && (type === 'action' || type === 'character') && !isCentered(type, node.attrs.extraAttrs) && colonCue && !looksLikeSceneHeading(text)) {
    tr.insertText(colonCue[1], start + 1, start + 1 + node.content.size);
    tr.setNodeMarkup(start, undefined, { ...node.attrs, type: 'character' });
    const splitAt = tr.mapping.map(start + 1 + node.content.size);
    tr.split(splitAt, 1, [{ type: schema.nodes.para, attrs: { type: 'dialogue', id: newId() } }]);
    tr.setSelection(TextSelection.create(tr.doc, splitAt + 2));
    if (dispatch) dispatch(tr.scrollIntoView());
    return true;
  }
  // A centred line (THE END, a title card) is what the writer made it, never a cue.
  if (prefs().autodetect && (type === 'action' || type === 'general') && !isCentered(type, node.attrs.extraAttrs)) {
    if (active.profile.sceneAutoDetect && looksLikeSceneHeading(text)) detected = 'scene';
    else if (looksLikeTransition(text)) detected = 'transition';
    else if (atEnd && type === 'action' && looksLikeCharacterCue(text)) detected = 'character';
  }
  if (detected) {
    tr.setNodeMarkup(start, undefined, { ...node.attrs, type: detected });
    type = detected;
  }
  let nextType: ElementType = atEnd ? active.specs[type].next : type;
  // A parenthetical typed as "(...)" ends at its closing bracket: continue with dialogue.
  if (!atEnd && type === 'parenthetical' && text.endsWith(')') && offset === node.content.size - 1) {
    nextType = 'dialogue';
    tr.setSelection(TextSelection.create(tr.doc, start + 1 + node.content.size));
  }
  const at = tr.selection.from;
  tr.split(at, 1, [{ type: schema.nodes.para, attrs: { type: nextType, id: newId() } }]);
  if (dispatch) dispatch(tr.scrollIntoView());
  return true;
};

/** Tab: on an empty paragraph, cycle the element (Action → Character → Transition...). */
export function tabCommand(reverse = false): Command {
  return (state, dispatch) => {
    const { node, start } = currentPara(state);
    const type = node.attrs.type as ElementType;
    const specs = active.specs;
    const order = active.profile.toolbar;
    const back = order.find((k) => specs[k].tab === type);
    let next: ElementType = reverse ? back ?? 'action' : specs[type].tab;
    // Stay within the elements this format uses.
    if (!order.includes(next)) next = order[(order.indexOf(type) + 1) % order.length] ?? 'action';
    if (dispatch) dispatch(applyType(state.tr, start, next));
    return true;
  };
}

/**
 * After typing, recognise what the writer meant: "INT. " / "EXT. " / "EKST. " at the start of an
 * action line makes it a scene heading, "CUT TO:" / "POTONG KE:" makes it a transition.
 * Returns undefined when nothing changes.
 */
export function autoDetect(state: EditorState): Transaction | undefined {
  if (!prefs().autodetect) return undefined;
  const { node, start } = currentPara(state);
  const text = node.textContent;
  // "(" typed at the start of a dialogue line (or of an action line inside a speech): parenthetical.
  if (text === '(' && state.selection.empty) {
    const $start = state.doc.resolve(start);
    const prev = $start.index(0) > 0 ? state.doc.child($start.index(0) - 1).attrs.type : undefined;
    const inSpeech = node.attrs.type === 'dialogue' || (node.attrs.type === 'action' && ['character', 'dialogue', 'parenthetical'].includes(prev));
    if (inSpeech) {
      const tr = state.tr.setNodeMarkup(start, undefined, { ...node.attrs, type: 'parenthetical' }).insertText(')', start + 2);
      return tr.setSelection(TextSelection.create(tr.doc, start + 2));
    }
  }
  if ((node.attrs.type !== 'action' && node.attrs.type !== 'general') || isCentered(node.attrs.type, node.attrs.extraAttrs)) return undefined;
  let type: ElementType | undefined;
  if (active.profile.sceneAutoDetect && looksLikeSceneHeading(text)) type = 'scene';
  else if (looksLikeTransition(text)) type = 'transition';
  if (!type) return undefined;
  return state.tr.setNodeMarkup(start, undefined, { ...node.attrs, type });
}

const SPEECH_PART = ['dialogue', 'parenthetical', 'lyrics'];

/** Paragraph index range [from, to) of the speech (cue + dialogue/parentheticals) at index i, if any. */
function speechAt(doc: EditorState['doc'], i: number): [number, number] | undefined {
  let c = i;
  while (c >= 0 && SPEECH_PART.includes(doc.child(c).attrs.type)) c -= 1;
  if (c < 0 || doc.child(c).attrs.type !== 'character') return undefined;
  let end = c + 1;
  while (end < doc.childCount && SPEECH_PART.includes(doc.child(end).attrs.type)) end += 1;
  return i < end ? [c, end] : undefined;
}

/**
 * Dual dialogue (Final Draft: Format > Dual Dialogue, Cmd+D): the speech at the cursor and the one
 * right after it (or before it) are printed side by side. In a dual dialogue it undoes it.
 */
export const toggleDual: Command = (state, dispatch) => {
  const doc = state.doc;
  const i = state.selection.$from.index(0);
  const group = doc.child(i).attrs.dualGroup;
  const tr = state.tr;
  const setGroup = (from: number, to: number, g: number | null) => {
    let pos = 0;
    for (let k = 0; k < from; k++) pos += doc.child(k).nodeSize;
    for (let k = from; k < to; k++) {
      const n = doc.child(k);
      tr.setNodeMarkup(pos, undefined, { ...n.attrs, dualGroup: g, dualWrapper: g === null ? null : n.attrs.dualWrapper });
      pos += n.nodeSize;
    }
  };
  if (group) {
    let from = i;
    let to = i + 1;
    while (from > 0 && doc.child(from - 1).attrs.dualGroup === group) from -= 1;
    while (to < doc.childCount && doc.child(to).attrs.dualGroup === group) to += 1;
    if (dispatch) {
      setGroup(from, to, null);
      dispatch(tr);
    }
    return true;
  }
  const here = speechAt(doc, i);
  if (!here) return false;
  let pair: [number, number] | undefined;
  if (here[1] < doc.childCount && doc.child(here[1]).attrs.type === 'character') pair = [here[0], speechAt(doc, here[1])![1]];
  else if (here[0] > 0) {
    const before = speechAt(doc, here[0] - 1);
    if (before && !doc.child(before[0]).attrs.dualGroup) pair = [before[0], here[1]];
  }
  if (!pair) return false;
  if (doc.child(pair[1] - 1).attrs.dualGroup || [...Array(pair[1] - pair[0]).keys()].some((k) => doc.child(pair![0] + k).attrs.dualGroup)) return false;
  let max = 0;
  doc.forEach((n) => (max = Math.max(max, Number(n.attrs.dualGroup) || 0)));
  if (dispatch) {
    setGroup(pair[0], pair[1], max + 1);
    dispatch(tr);
  }
  return true;
};

/** The selected text in capitals (styles kept). With no selection: the word at the cursor. */
export const upperCaseSelection: Command = (state, dispatch) => {
  let { from, to } = state.selection;
  if (from === to) {
    const $p = state.selection.$from;
    const text = $p.parent.textContent;
    let a = $p.parentOffset;
    let b = a;
    while (a > 0 && /\S/.test(text[a - 1])) a--;
    while (b < text.length && /\S/.test(text[b])) b++;
    if (a === b) return false;
    from = $p.start() + a;
    to = $p.start() + b;
  }
  const tr = state.tr;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return;
    const a = Math.max(from, pos);
    const b = Math.min(to, pos + node.nodeSize);
    const slice = node.text!.slice(a - pos, b - pos);
    const up = slice.toUpperCase();
    // Same length only (ß → SS would move every position after it): keep such characters as they are.
    const safe = up.length === slice.length ? up : [...slice].map((c) => (c.toUpperCase().length === 1 ? c.toUpperCase() : c)).join('');
    if (safe !== slice) tr.replaceWith(a, b, state.schema.text(safe, node.marks));
  });
  if (!tr.docChanged) return false;
  if (dispatch) dispatch(tr);
  return true;
};

/** Final Draft "Starts New Page" on the paragraph at the cursor (on/off). */
export const toggleNewPage: Command = (state, dispatch) => {
  let { node, start } = currentPara(state);
  // Inside a speech the page break belongs to its cue (pagination keeps a speech together).
  if (SPEECH_PART.includes(node.attrs.type)) {
    const i = state.selection.$from.index(0);
    const sp = speechAt(state.doc, i);
    if (sp) {
      start = 0;
      for (let k = 0; k < sp[0]; k++) start += state.doc.child(k).nodeSize;
      node = state.doc.child(sp[0]);
    }
  }
  const attrs = { ...(node.attrs.extraAttrs ?? {}) } as Record<string, string>;
  const on = attrs.StartsNewPage?.toLowerCase() === 'yes';
  if (on) delete attrs.StartsNewPage;
  else attrs.StartsNewPage = 'Yes';
  if (dispatch) dispatch(state.tr.setNodeMarkup(start, undefined, { ...node.attrs, extraAttrs: Object.keys(attrs).length ? attrs : null }));
  return true;
};

/** True when this paragraph is printed in the middle of the page (its own Alignment, or its element's). */
export function isCentered(type: ElementType, extraAttrs: Record<string, string> | null | undefined): boolean {
  const own = extraAttrs?.Alignment?.toLowerCase();
  return own ? own === 'center' : active.specs[type]?.align === 'center';
}

/**
 * Centre the paragraph(s) at the cursor (THE END, a title card), or put them back. Uses the .fdx Alignment attribute,
 * so Final Draft and the PDF show the same. A cue or transition nobody speaks under ("THE END" + Enter used to become
 * a Character) turns into Action first: those elements have their own narrow column, so their middle is not the page's.
 */
export const toggleCenter: Command = (state, dispatch) => {
  const from = state.selection.$from.index(0);
  const to = state.selection.$to.index(0);
  const on = !isCentered(state.doc.child(from).attrs.type, state.doc.child(from).attrs.extraAttrs);
  const tr = state.tr;
  state.doc.forEach((node, pos, i) => {
    if (i < from || i > to) return;
    let type = node.attrs.type as ElementType;
    const next = i + 1 < state.doc.childCount ? (state.doc.child(i + 1).attrs.type as ElementType) : undefined;
    const spoken = type === 'character' && next !== undefined && SPEECH_PART.includes(next);
    if (on && !spoken && (type === 'character' || type === 'transition')) type = 'action';
    const attrs = { ...(node.attrs.extraAttrs ?? {}) } as Record<string, string>;
    delete attrs.Alignment;
    const byElement = active.specs[type]?.align === 'center';
    if (on !== byElement) attrs.Alignment = on ? 'Center' : 'Left';
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, type, rawType: type === node.attrs.type ? node.attrs.rawType : null, extraAttrs: Object.keys(attrs).length ? attrs : null });
  });
  if (!tr.docChanged) return false;
  if (dispatch) dispatch(tr.scrollIntoView());
  return true;
};

/** Scenes that carry a fixed number from the imported file (.fdx Number). */
export function fixedSceneNumbers(doc: import('prosemirror-model').Node): number {
  let n = 0;
  doc.forEach((node) => {
    if (node.attrs.type === 'scene' && node.attrs.extraAttrs?.Number) n++;
  });
  return n;
}

/** "Nomori ulang": drop the fixed numbers so every scene is numbered from the "Mulai dari" setting. One undo step. */
export const clearSceneNumbers: Command = (state, dispatch) => {
  const tr = state.tr;
  state.doc.forEach((node, pos) => {
    const ex = node.attrs.extraAttrs as Record<string, string> | null;
    if (node.attrs.type !== 'scene' || !ex?.Number) return;
    const { Number: _drop, ...rest } = ex;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, extraAttrs: Object.keys(rest).length ? rest : null });
  });
  if (!tr.docChanged) return false;
  if (dispatch) dispatch(tr);
  return true;
};
