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
  if (prefs().autodetect && atEnd && (type === 'action' || type === 'character') && colonCue && !looksLikeSceneHeading(text)) {
    tr.insertText(colonCue[1], start + 1, start + 1 + node.content.size);
    tr.setNodeMarkup(start, undefined, { ...node.attrs, type: 'character' });
    const splitAt = tr.mapping.map(start + 1 + node.content.size);
    tr.split(splitAt, 1, [{ type: schema.nodes.para, attrs: { type: 'dialogue', id: newId() } }]);
    tr.setSelection(TextSelection.create(tr.doc, splitAt + 2));
    if (dispatch) dispatch(tr.scrollIntoView());
    return true;
  }
  if (prefs().autodetect && (type === 'action' || type === 'general')) {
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
  if (node.attrs.type !== 'action' && node.attrs.type !== 'general') return undefined;
  let type: ElementType | undefined;
  if (active.profile.sceneAutoDetect && looksLikeSceneHeading(text)) type = 'scene';
  else if (looksLikeTransition(text)) type = 'transition';
  if (!type) return undefined;
  return state.tr.setNodeMarkup(start, undefined, { ...node.attrs, type });
}
