// Comments, bookmarks and character colours in the editor, as decorations: the document itself never changes.
// Without any of them this costs nothing. They move along with typing and are placed anew with each layout.

import type { Node as PMNode } from 'prosemirror-model';
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import { icon } from '../icons';
import { locate, spanOf, type Span } from '../model/anchor';
import { roleOf, speechColors } from '../model/marks';
import type { Bookmark, Comment, ElementType, Person } from '../model/types';
import { active, setSpeechColors } from './active';

export interface MarksConfig {
  comments: Comment[];
  bookmarks: Bookmark[];
  /** Given when the speeches of characters with a colour are to be highlighted. */
  people?: Record<string, Person>;
  /** Comment being read: shown stronger. */
  current?: string;
}
const NONE: MarksConfig = { comments: [], bookmarks: [] };
/** What a comment or bookmark hangs on, as positions in the document: they follow every edit through its mapping. */
interface Spot {
  from: number;
  to: number;
  /** About the paragraph as a whole. */
  whole: boolean;
}
interface MarksState {
  cfg: MarksConfig;
  set: DecorationSet;
  spots: Map<string, Spot>;
}
const key = new PluginKey<MarksState>('marks');
const isEmpty = (c: MarksConfig) => !c.comments.length && !c.bookmarks.length && !c.people;

/** Dispatched on the editor when a marker in the margin is pressed; detail = { comment } or { bookmark } (ids). */
export const MARK_EVENT = 'kinotura-mark';

function marker(type: ElementType, comments: Comment[], bookmark: Bookmark | undefined): HTMLElement {
  const el = document.createElement('span');
  el.className = 'mk-wrap';
  el.contentEditable = 'false';
  const spec = active.specs[type];
  // Right margin of the paper (7.9in), whatever this element's own edges are.
  el.style.setProperty('--mk-left', `${((7.9 - spec.left) * 6).toFixed(2)}em`);
  el.style.setProperty('--mk-gap', String(Math.max(0, (7.5 - spec.right) / 6)));
  const add = (cls: string, html: string, label: string, detail: object, color?: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = `mk ${cls}`;
    b.innerHTML = html;
    b.title = label;
    b.setAttribute('aria-label', label);
    if (color) b.style.setProperty('--c', color);
    // Pressing it must not move the cursor or bring the keyboard up.
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => b.dispatchEvent(new CustomEvent(MARK_EVENT, { bubbles: true, detail })));
    el.appendChild(b);
  };
  if (bookmark) add('mk-b', icon('bookmark'), bookmark.label ? `Penanda: ${bookmark.label}` : 'Penanda', { bookmark: bookmark.id });
  if (comments.length) add('mk-c', `${icon('comment')}${comments.length > 1 ? `<i>${comments.length}</i>` : ''}`, comments.length > 1 ? `${comments.length} komentar` : 'Komentar', { comment: comments[0].id }, roleOf(comments[0].role).color);
  return el;
}

function build(doc: PMNode, cfg: MarksConfig): DecorationSet {
  if (isEmpty(cfg)) return DecorationSet.empty;
  const open = new Map<string, Comment[]>();
  for (const c of cfg.comments) if (!c.done) open.set(c.para, [...(open.get(c.para) ?? []), c]);
  const marks = new Map(cfg.bookmarks.map((b) => [b.para, b]));
  const ps: { type: string; text: string }[] = [];
  if (cfg.people) doc.forEach((n) => ps.push({ type: n.attrs.type, text: n.attrs.type === 'character' ? n.textContent : '' }));
  const colors = speechColors(ps, cfg.people);
  const decos: Decoration[] = [];
  doc.forEach((n, pos, i) => {
    const color = colors.get(i);
    // On the words, not the whole line box: a cue's box runs on to the right margin.
    if (color && n.content.size) decos.push(Decoration.inline(pos + 1, pos + 1 + n.content.size, { class: 'hl', style: `--hl:${color}` }));
    const id = n.attrs.id as string;
    const here = open.get(id) ?? [];
    const bm = marks.get(id);
    if (!here.length && !bm) return;
    for (const c of here) {
      // Offsets in the text are offsets in the node only while it holds nothing but text, which is always so here.
      const r = c.quote ? locate(n.textContent, c.span, c.quote) : 'gone';
      if (typeof r !== 'string') decos.push(Decoration.inline(pos + 1 + r[0], pos + 1 + r[1], { class: `cm-hit${c.id === cfg.current ? ' now' : ''}`, style: `--c:${roleOf(c.role).color}` }));
    }
    const sig = `${n.attrs.type}|${bm?.id ?? ''}|${bm?.label ?? ''}|${here.map((c) => c.id + (c.role ?? '')).join()}`;
    decos.push(Decoration.widget(pos + 1, () => marker(n.attrs.type, here, bm), { side: -1, key: `mk-${id}-${sig}`, ignoreSelection: true, stopEvent: () => true }));
  });
  return DecorationSet.create(doc, decos);
}

/** Where everything stands at this moment, by what is stored with it. */
function spotsOf(doc: PMNode, cfg: MarksConfig, before: Map<string, Spot>): Map<string, Spot> {
  const out = new Map<string, Spot>();
  const on = new Map<string, (Comment | Bookmark)[]>();
  for (const x of [...cfg.comments, ...cfg.bookmarks]) on.set(x.para, [...(on.get(x.para) ?? []), x]);
  if (!on.size) return out;
  doc.forEach((n, pos) => {
    for (const x of on.get(n.attrs.id as string) ?? []) {
      if ('quote' in x && x.quote) {
        const r = locate(n.textContent, x.span, x.quote);
        if (typeof r !== 'string') out.set(x.id, { from: pos + 1 + r[0], to: pos + 1 + r[1], whole: false });
        continue;
      }
      // Once joined to another line it stays on its own part of it, so Undo of the join finds the line again.
      const was = before.get(x.id);
      if (was?.whole && was.from > pos && was.to < pos + n.nodeSize) out.set(x.id, was);
      else if (n.content.size) out.set(x.id, { from: pos + 1, to: pos + 1 + n.content.size, whole: true });
    }
  });
  return out;
}

/** Typing at the edge of the words does not make them longer; once all of them are gone the spot is given up. */
function follow(spots: Map<string, Spot>, tr: Transaction): Map<string, Spot> {
  if (!spots.size) return spots;
  const out = new Map<string, Spot>();
  for (const [id, s] of spots) {
    const from = tr.mapping.map(s.from, 1);
    const to = tr.mapping.map(s.to, -1);
    if (from < to) out.set(id, { ...s, from, to });
  }
  return out;
}

export interface Moved {
  para: string;
  /** Given for comments on words. */
  span?: Span;
}
/**
 * Where the words of each comment and bookmark ended up through the edits since the last setMarks: another paragraph
 * after Enter or after joining two lines, other words when they were edited. Those whose words are gone are left out:
 * what is stored with them still finds the words when Undo brings them back.
 */
export function movedMarks(state: EditorState): Map<string, Moved> {
  const at = new Map<string, Moved>();
  for (const [id, x] of key.getState(state)?.spots ?? []) {
    const $from = state.doc.resolve(x.from);
    const node = $from.node(1);
    if (!node?.attrs.id) continue;
    if (x.whole) {
      at.set(id, { para: node.attrs.id as string });
      continue;
    }
    // Enter in the middle of the words: the comment stays with the part before it.
    const a = $from.parentOffset;
    const b = Math.min(node.content.size, a + x.to - x.from);
    if (node.textContent.slice(a, b).trim()) at.set(id, { para: node.attrs.id as string, span: spanOf(node.textContent, a, b) });
  }
  return at;
}

export function marksPlugin(): Plugin<MarksState> {
  return new Plugin({
    key,
    state: {
      init: () => ({ cfg: NONE, set: DecorationSet.empty, spots: new Map() }),
      apply(tr, s) {
        const cfg = tr.getMeta(key) as MarksConfig | undefined;
        if (cfg) return { cfg, set: build(tr.doc, cfg), spots: spotsOf(tr.doc, cfg, follow(s.spots, tr)) };
        return tr.docChanged && (s.set !== DecorationSet.empty || s.spots.size) ? { cfg: s.cfg, set: s.set.map(tr.mapping, tr.doc), spots: follow(s.spots, tr) } : s;
      },
    },
    props: { decorations: (state: EditorState) => key.getState(state)?.set },
  });
}

/** Show these marks. False while an IME composes a word: the next layout comes back here. */
export function setMarks(view: EditorView, cfg: MarksConfig): boolean {
  if (view.composing) return false;
  const now = key.getState(view.state)?.cfg ?? NONE;
  setSpeechColors(cfg.people);
  if (!isEmpty(cfg) || !isEmpty(now)) view.dispatch(view.state.tr.setMeta(key, cfg).setMeta('addToHistory', false));
  return true;
}
