import { baseKeymap, toggleMark } from 'prosemirror-commands';
import { history, isHistoryTransaction, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { EditorState, Plugin, PluginKey, TextSelection, type Transaction } from 'prosemirror-state';
import type { Node as PMNode, Slice } from 'prosemirror-model';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import { pageName, paginate, type Layout, type Line } from '../layout/paginate';
import { bandDate, bandOn, hasBand, type BandTexts } from '../model/bands';
import { paperOf } from '../model/elements';
import { newId, type ElementType, type Script } from '../model/types';
import { active, elementCss, setActiveScript } from './active';
import { autoDetect, enterCommand, setElement, tabCommand, toggleCenter, toggleDual, toggleNewPage, upperCaseSelection } from './commands';
import { prefs } from './prefs';
import { suggestPlugin } from './suggest-plugin';
import { findAll } from './find';
import { docToParagraphs, schema, scriptToDoc } from './schema';
import { storyPlugin } from './story';
import { altsPlugin } from './alts';
import { locksPlugin } from './locks';
import { trackPlugin } from './track';
import { marksPlugin } from './marks';
import { speechColors } from '../model/marks';

import { LAID_OUT, namesPlugin } from './names';
import { sawInput, typedWords } from './typed';

export interface EditorCallbacks {
  /** The document changed; `words` = how many words this edit wrote (src/editor/typed.ts). */
  onChange(words: number): void;
  /** The element type under the cursor changed (toolbar highlight). Not called when the editor is created. */
  onCursor(type: ElementType): void;
  /**
   * The cursor moved to another paragraph (any type), or the paragraph it is in moved. For position memory and
   * the Scenes highlight. Not called when the editor is created: the initial selection is not a user movement.
   */
  onParagraph?(): void;
  /** "Lihat" on an omitted scene. */
  onOmitted?(id: string): void;
  /** A new pagination is available. */
  onLayout(layout: Layout): void;
}

const pagesKey = new PluginKey<DecorationSet>('pages');

/** What a page break shows in page view: the rest of the page, (MORE) and the repeated cue. */
interface BreakInfo {
  page: number;
  /** Its number as printed. */
  name: string;
  /** Empty lines left at the bottom of the page before this break. */
  fill: number;
  /** Lines the layout adds at the bottom of the page before / the top of this page: (MORE), NAME (CONT'D). */
  bottom: Line[];
  top: (Line | null)[];
  /** (CONTINUED) on the last line. */
  last?: Line;
  /** Footer of the page before and header of this one. */
  footer?: BandTexts | null;
  header?: BandTexts | null;
  /** For a break inside a paragraph: the paragraph's left edge in inches (the band spans the paper). */
  left?: number;
}

function sceneNumberWidget(n: string, sides: 'both' | 'left' | 'right'): HTMLElement {
  const el = document.createElement('span');
  el.className = 'sn-wrap';
  el.contentEditable = 'false';
  el.setAttribute('aria-hidden', 'true');
  for (const side of ['left', 'right'] as const) {
    if (sides !== 'both' && sides !== side) continue;
    const s = document.createElement('span');
    s.className = `sn sn-${side}`;
    s.textContent = n;
    el.appendChild(s);
  }
  return el;
}

/** Lay out again now (print settings changed without a document change). */
export function relayout(): void {
  relayoutHooks.forEach((f) => f());
}
const relayoutHooks = new Set<() => void>();

function addedLine(l: Line | null, cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  if (!l) return d;
  if (l.sceneNumber) d.appendChild(sceneNumberWidget(l.sceneNumber, active.print.sceneNumberSides ?? 'both'));
  d.append(l.text);
  d.style.marginLeft = `${(l.left * 6).toFixed(2)}em`;
  return d;
}

/** A header or footer line; the sides stand where the PDF puts them (features.css). */
export function bandLine(b: BandTexts, cls: string): HTMLElement {
  const el = document.createElement('span');
  el.className = `band ${cls}`;
  for (const side of ['left', 'center', 'right'] as const) {
    if (!b[side]) continue;
    const s = document.createElement('span');
    s.className = `band-${side}`;
    s.textContent = b[side];
    el.appendChild(s);
  }
  return el;
}

/** Header of the first page and footer of the last one: outside the editor, on the paper itself. */
function paperBands(paper: HTMLElement | null, layout: Layout): void {
  if (!paper) return;
  const pr = active.print;
  paper.dataset.first = `${pageName(layout, 0)}.`;
  const info = { title: active.title, date: bandDate() };
  for (const [cls, b] of [['band-first', bandOn(pr, 'header', 0, { ...info, page: pageName(layout, 0) })], ['band-last', bandOn(pr, 'footer', layout.pages.length - 1, { ...info, page: pageName(layout, layout.pages.length - 1) })]] as const) {
    const old = paper.querySelector(`:scope > .${cls}`);
    const el = b ? bandLine(b, cls) : null;
    if (el) el.setAttribute('aria-hidden', 'true');
    if (!old && !el) continue;
    if (old && el && old.textContent === el.textContent && old.children.length === el.children.length) continue;
    old?.remove();
    if (el) paper.appendChild(el);
  }
}

function pageBreakWidget(info: BreakInfo, inline: boolean): HTMLElement {
  const el = document.createElement(inline ? 'span' : 'div');
  el.className = inline ? 'pagebreak pagebreak-inline' : 'pagebreak';
  el.contentEditable = 'false';
  el.setAttribute('role', 'separator');
  el.setAttribute('aria-label', `Halaman ${info.name}`);
  el.dataset.page = info.name;
  if (inline && info.left !== undefined) el.style.setProperty('--pb-left', `${(info.left * 6).toFixed(2)}em`);
  info.bottom.forEach((l) => el.appendChild(addedLine(l, 'pb-line pb-bottom')));
  const fill = document.createElement('span');
  fill.className = 'pb-fill';
  fill.style.height = `${info.fill}em`;
  el.appendChild(fill);
  if (info.last) el.appendChild(addedLine(info.last, 'pb-line pb-bottom'));
  const gap = document.createElement('span');
  gap.className = 'pb-gap';
  gap.dataset.page = `${info.name}.`;
  if (info.footer) gap.appendChild(bandLine(info.footer, 'band-foot'));
  if (info.header) {
    const line = bandLine(info.header, 'band-head');
    // The right text ends two characters before the page number, as in the PDF.
    line.style.setProperty('--n', String(gap.dataset.page.length + 2));
    gap.appendChild(line);
  }
  el.appendChild(gap);
  info.top.forEach((l) => el.appendChild(addedLine(l, 'pb-line pb-top')));
  return el;
}

/** Decorations marking where each page starts. Computed off the typing path, never mid-IME. */
function pagesPlugin(cb: EditorCallbacks): Plugin<DecorationSet> {
  return new Plugin<DecorationSet>({
    key: pagesKey,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, set) {
        const fresh = tr.getMeta(pagesKey) as DecorationSet | undefined;
        return fresh ?? set.map(tr.mapping, tr.doc);
      },
    },
    props: {
      decorations: (state) => pagesKey.getState(state),
    },
    view(view) {
      let timer: number | undefined;
      let seq = 0;
      let laidOut = false;
      /** The doc each pending layout request was made from. */
      const pending = new Map<number, PMNode>();
      const apply = (doc: PMNode, layout: Layout) => {
        if (view.isDestroyed) return;
        if (view.composing) {
          // Never touch the DOM mid-IME: try again when the word is done.
          timer = window.setTimeout(() => apply(doc, layout), 400);
          return;
        }
        // Typed since: a newer layout is already scheduled by update().
        if (doc !== view.state.doc) return;
        const starts: number[] = [];
        const types: string[] = [];
        doc.forEach((n, pos) => {
          starts.push(pos);
          types.push(n.attrs.type);
        });
        const capacity = paperOf(active.print).lines;
        const words = { title: active.title, date: bandDate() };
        const bands = hasBand(active.print, 'header') || hasBand(active.print, 'footer');
        const decos = layout.breaks.map((b) => {
          const start = starts[b.para];
          const prev = layout.pages[b.page - 2]?.lines ?? [];
          const here = layout.pages[b.page - 1]?.lines ?? [];
          const bottom: Line[] = [];
          // Only the lines the editor does not show: (MORE) and the repeated cue (a double-spaced
          // element's blank synthetic lines are already there as line height).
          for (let k = prev.length - 1; k >= 0 && prev[k]?.synthetic; k--) if (prev[k]!.kind === 'more') bottom.unshift(prev[k]!);
          const top: (Line | null)[] = [];
          const last = prev[prev.length - 1]?.kind === 'continued' ? prev[prev.length - 1]! : undefined;
          // With (CONTINUED) the page is full: the blank lines above it are the rest of the page.
          let blank = 0;
          if (last) for (let k = prev.length - 2; k >= 0 && !prev[k]; k--) blank += 1;
          if (last) for (let k = prev.length - 2 - blank; k >= 0 && prev[k]?.synthetic; k--) if (prev[k]!.kind === 'more') bottom.unshift(prev[k]!);
          for (const [k, l] of here.entries()) {
            if (!l && here[k - 1]?.kind === 'continued') top.push(null);
            else if (!l?.synthetic) break;
            else if (l.text) top.push(l);
          }
          const info: BreakInfo = { page: b.page, name: pageName(layout, b.page - 1), fill: last ? blank : Math.max(0, capacity - prev.length), bottom, top, ...(last ? { last } : {}) };
          let sig = `${info.name}-${info.fill}-${last ? 'c' : ''}-${bottom.map((l) => l.text).join('|')}-${top.map((l) => `${l?.text ?? ''}${l?.sceneNumber ?? ''}`).join('|')}`;
          if (bands) {
            info.footer = bandOn(active.print, 'footer', b.page - 2, { ...words, page: pageName(layout, b.page - 2) });
            info.header = bandOn(active.print, 'header', b.page - 1, { ...words, page: info.name });
            sig += `-${JSON.stringify([info.footer, info.header])}`;
          }
          if (b.offset <= 0) return Decoration.widget(start, () => pageBreakWidget(info, false), { side: -1, key: `pb${sig}-${start}` });
          info.left = active.specs[types[b.para] as ElementType]?.left;
          return Decoration.widget(start + 1 + b.offset, () => pageBreakWidget(info, true), { side: -1, key: `pbi${sig}-${start}-${b.offset}` });
        });
        // Scene numbers in the margins (when the script numbers scenes), like the PDF.
        const pr = active.print;
        if (pr.sceneNumbers) {
          const sides = pr.sceneNumberSides ?? 'both';
          for (const pg of layout.pages) {
            for (const l of pg.lines) {
              if (!l?.sceneNumber || l.kind === 'continued' || starts[l.para] === undefined) continue;
              const n = l.sceneNumber;
              decos.push(Decoration.widget(starts[l.para] + 1, () => sceneNumberWidget(n, sides), { side: -1, key: `sn-${n}-${sides}`, ignoreSelection: true }));
            }
          }
        }
        view.dispatch(view.state.tr.setMeta(pagesKey, DecorationSet.create(doc, decos)).setMeta(LAID_OUT, true).setMeta('addToHistory', false));
        const sheet = view.dom.closest<HTMLElement>('.paper');
        sheet?.classList.toggle('number-first', pr.numberFirstPage === true);
        paperBands(sheet, layout);
        cb.onLayout(layout);
      };
      let worker = layoutWorker();
      const onWorkerFailed = () => {
        worker = null;
        pending.clear();
        schedule(0);
      };
      workerFailed.add(onWorkerFailed);
      const onRelayout = () => schedule(0);
      relayoutHooks.add(onRelayout);
      const onMessage = (e: MessageEvent<{ seq: number; layout: Layout }>) => {
        const doc = pending.get(e.data.seq);
        if (!doc) return;
        pending.delete(e.data.seq);
        if (e.data.seq === seq) apply(doc, e.data.layout);
      };
      worker?.addEventListener('message', onMessage);
      const run = () => {
        timer = undefined;
        if (view.isDestroyed) return;
        if (view.composing) {
          timer = window.setTimeout(run, 400);
          return;
        }
        const doc = view.state.doc;
        const paragraphs = docToParagraphs(doc);
        const opts = { specs: active.specs, print: active.print };
        // The first layout of a script is computed here, so its pages show at once even while the
        // worker script is still downloading (first visit, slow network); later ones go to the worker.
        if (worker && laidOut) {
          seq += 1;
          pending.clear();
          pending.set(seq, doc);
          worker.postMessage({ seq, paragraphs, opts });
        } else {
          laidOut = true;
          apply(doc, paginate(paragraphs, opts));
        }
      };
      const schedule = (delay: number) => {
        if (timer !== undefined) window.clearTimeout(timer);
        timer = window.setTimeout(run, delay);
      };
      schedule(0);
      return {
        update(v, prev) {
          if (v.state.doc !== prev.doc) schedule(350);
        },
        destroy() {
          if (timer !== undefined) window.clearTimeout(timer);
          worker?.removeEventListener('message', onMessage);
          workerFailed.delete(onWorkerFailed);
          relayoutHooks.delete(onRelayout);
        },
      };
    },
  });
}

let sharedWorker: Worker | null | undefined;
const workerFailed = new Set<() => void>();
/** One pagination worker for the app; null where workers are unavailable (then layout runs inline). */
function layoutWorker(): Worker | null {
  if (sharedWorker !== undefined) return sharedWorker;
  try {
    sharedWorker = new Worker(new URL('../layout/paginate.worker.ts', import.meta.url), { type: 'module' });
    // Loaded but failing (network, old browser without module workers, a crash): lay out inline.
    sharedWorker.addEventListener('error', () => {
      sharedWorker?.terminate();
      sharedWorker = null;
      workerFailed.forEach((f) => f());
    });
  } catch {
    sharedWorker = null;
  }
  return sharedWorker;
}

/** Turns "INT. " into a scene heading etc. Runs after the transaction, never during composition. */
function autoDetectPlugin(): Plugin {
  return new Plugin({
    view(view) {
      const check = () => {
        if (view.isDestroyed || view.composing) return;
        const tr = autoDetect(view.state);
        if (tr) view.dispatch(tr);
      };
      const onEnd = () => setTimeout(check, 0);
      view.dom.addEventListener('compositionend', onEnd);
      return {
        update(v, prev) {
          if (v.state.doc !== prev.doc) setTimeout(check, 0);
        },
        destroy() {
          view.dom.removeEventListener('compositionend', onEnd);
        },
      };
    },
  });
}

/**
 * Every paragraph gets a non-empty id that no other paragraph has (paste can bring copies). A copied
 * dual dialogue also gets its own group, so it does not merge with the original on save.
 */
export function uniqueIdsPlugin(): Plugin {
  return new Plugin({
    appendTransaction(trs, old, state) {
      if (!trs.some((t) => t.docChanged)) return null;
      // Cheap pass first (runs on every keystroke): only ids, no copies.
      const seen = new Set<string>();
      let bad = false;
      state.doc.forEach((n) => {
        const id = n.attrs.id as string;
        if (!id || seen.has(id)) bad = true;
        else seen.add(id);
      });
      if (!bad) return null;
      seen.clear();
      let maxGroup = 0;
      state.doc.forEach((n) => (maxGroup = Math.max(maxGroup, Number(n.attrs.dualGroup) || 0)));
      const regroup = new Map<number, number>();
      // A copy pasted above the original must not take its id: comments, beats and links belong to the original.
      const original = new Map<string, number>();
      old.doc.forEach((node, pos) => {
        let at = pos + 1;
        for (const t of trs) at = t.mapping.map(at, 1);
        const now = state.doc.resolve(Math.min(at, state.doc.content.size)).node(1);
        if (node.attrs.id && !original.has(node.attrs.id as string) && now?.attrs.id === node.attrs.id) original.set(node.attrs.id as string, at);
      });
      let tr: Transaction | null = null;
      state.doc.forEach((node, pos) => {
        let id = node.attrs.id as string;
        const own = original.get(id);
        if (id && !seen.has(id) && (own === undefined || (own > pos && own < pos + node.nodeSize))) {
          seen.add(id);
          return;
        }
        const attrs = { ...node.attrs };
        if (id && attrs.dualGroup) {
          // A duplicate inside a dual dialogue: this copy belongs to a new group.
          if (!regroup.has(attrs.dualGroup)) regroup.set(attrs.dualGroup, ++maxGroup);
          attrs.dualGroup = regroup.get(attrs.dualGroup);
        }
        id = newId();
        attrs.id = id;
        // The other versions of a line, and the text of an omitted scene, stay with the original.
        attrs.alts = null;
        attrs.omitted = null;
        seen.add(id);
        tr ??= state.tr;
        tr.setNodeMarkup(pos, undefined, attrs).setMeta('addToHistory', false);
      });
      return tr;
    },
  });
}

/**
 * Pasting paragraphs cut from Kinotura onto an empty line puts them in whole, with their element,
 * id and FDX data (a moved scene keeps its Final Draft scene properties). ProseMirror would merge
 * the first one into the empty line and keep that line's attributes instead. Text from elsewhere
 * (no ids) is left to the default paste.
 */
function pasteWholeParagraphs(view: EditorView, slice: Slice): boolean {
  const { $from, empty } = view.state.selection;
  if (!empty || $from.parent.content.size > 0) return false;
  const nodes: PMNode[] = [];
  slice.content.forEach((n) => nodes.push(n));
  if (!nodes.length || nodes.some((n) => n.type !== schema.nodes.para) || !nodes[0].attrs.id) return false;
  if (slice.openEnd > 0 && nodes.length > 1 && nodes[nodes.length - 1].content.size === 0) nodes.pop();
  const start = $from.before();
  const tr = view.state.tr.replaceWith(start, $from.after(), nodes);
  const end = start + nodes.reduce((n, node) => n + node.nodeSize, 0);
  tr.setSelection(TextSelection.near(tr.doc.resolve(end - 1), -1));
  view.dispatch(tr.scrollIntoView().setMeta('paste', true).setMeta('uiEvent', 'paste'));
  return true;
}

/** Same paragraph content and attributes, ignoring the revision mark itself. */
function sameParagraph(a: PMNode, b: PMNode): boolean {
  if (!a.content.eq(b.content)) return false;
  for (const k of Object.keys(a.attrs)) {
    if (k === 'revision' || k === 'card' || k === 'story' || k === 'pages' || k === 'alts') continue; // a card note or a Story Map mark or a page lock is not a script revision
    if (JSON.stringify(a.attrs[k]) !== JSON.stringify(b.attrs[k])) return false;
  }
  return true;
}

/** Removes per-run RevisionIDs kept from an imported .fdx: the paragraph now has one revision. */
function stripRunRevisions(node: PMNode): PMNode['content'] | null {
  let changed = false;
  const kids: PMNode[] = [];
  node.forEach((t) => {
    const marks = t.marks.map((m) => {
      if (m.type !== schema.marks.fdx || !m.attrs.extra) return m;
      let extra: Record<string, string>;
      try {
        extra = JSON.parse(m.attrs.extra);
      } catch {
        return m;
      }
      if (!('RevisionID' in extra)) return m;
      changed = true;
      delete extra.RevisionID;
      return Object.keys(extra).length ? schema.marks.fdx.create({ extra: JSON.stringify(extra) }) : null;
    });
    kids.push(t.mark(marks.filter((m): m is NonNullable<typeof m> => m !== null)));
  });
  return changed ? schema.nodes.para.create(node.attrs, kids).content : null;
}

/**
 * Revision mode: every paragraph whose text, styling or element changed gets the current revision
 * set, the way Final Draft marks revised lines with an asterisk. Paragraphs are compared by id with
 * the state before the change, so an element change or bold on/off counts, and a paragraph that was
 * only next to an edit (Enter at its end) does not. Undo/redo restore the marks with the text.
 */
export function revisionPlugin(opts: { composing?: () => boolean } = {}): Plugin {
  let viewRef: EditorView | undefined;
  /**
   * Paragraphs changed while an IME was composing, with their content before the composition
   * (null = new paragraph). Marked when the word is done, and only if they still differ: a
   * cancelled composition (text back as it was) leaves no mark.
   */
  const pending = new Map<string, PMNode | null>();
  const composing = () => (opts.composing ? opts.composing() : !!viewRef?.composing);
  return new Plugin({
    key: revisionKey,
    /** For tests: what is waiting for compositionend. */
    pending,
    view(view) {
      viewRef = view;
      const onEnd = () =>
        setTimeout(() => {
          if (view.isDestroyed || view.composing || !pending.size) return;
          const tr = flushRevisionMarks(view.state, pendingChanged(view.state.doc, pending));
          // Same undo step as the word just typed (prosemirror-history merges appended transactions).
          if (tr) view.dispatch(tr.setMeta('appendedTransaction', tr));
        }, 0);
      view.dom.addEventListener('compositionend', onEnd);
      return { destroy: () => view.dom.removeEventListener('compositionend', onEnd) };
    },
    appendTransaction(trs, oldState, state) {
      const rm = active.revision;
      if (!rm?.active) return null;
      const edits = trs.filter((t) => t.docChanged && !t.getMeta('revisionMark') && !isHistoryTransaction(t));
      if (!edits.length) return null;
      const ids = revisedIds(oldState.doc, state.doc, rm.set);
      if (!ids.size) return null;
      // Changing a paragraph's attributes re-renders it, which breaks a word an IME (phone
      // keyboards, Japanese/Chinese input) is still composing: wait for compositionend.
      if (composing()) {
        for (const id of ids) {
          if (pending.has(id)) continue;
          let was: PMNode | null = null;
          oldState.doc.forEach((n) => {
            if (!was && n.attrs.id === id) was = n;
          });
          pending.set(id, was);
        }
        return null;
      }
      return flushRevisionMarks(state, ids);
    },
  });
}

const revisionKey = new PluginKey('revision');

/** Ids of the paragraphs a change from `before` to `after` revises (not yet marked with `set`). */
function revisedIds(before: PMNode, after: PMNode, set: number): Set<string> {
  const out = new Set<string>();
  let byId: Map<string, PMNode> | undefined;
  const oldById = () => {
    if (!byId) {
      byId = new Map();
      before.forEach((n) => { if (!byId!.has(n.attrs.id)) byId!.set(n.attrs.id, n); });
    }
    return byId;
  };
  const seen = new Set<string>();
  after.forEach((node, _pos, i) => {
    const id = node.attrs.id as string;
    const dup = !id || seen.has(id);
    seen.add(id);
    if (node.attrs.revision === set && !hasRunRevisions(node)) return;
    if (i < before.childCount && before.child(i) === node) return;
    const old = dup ? undefined : oldById().get(id);
    if (old ? sameParagraph(old, node) : node.content.size === 0) return;
    if (id) out.add(id);
  });
  // Final Draft: "Any lines from which text has been deleted will have a revision mark" (user
  // guide 13, Revision Mode). A paragraph removed whole marks the one now in its place.
  const now = new Map<string, PMNode>();
  after.forEach((n) => now.set(n.attrs.id, n));
  const kids: PMNode[] = [];
  before.forEach((n) => kids.push(n));
  kids.forEach((n, i) => {
    if (now.has(n.attrs.id) || n.content.size === 0) return;
    // Joined into the paragraph before it (Backspace at the start): moved, not deleted.
    const prev = kids.slice(0, i).reverse().find((k) => now.has(k.attrs.id));
    if (prev && now.get(prev.attrs.id)!.textContent.includes(n.textContent)) return;
    const near = kids.slice(i + 1).find((k) => now.has(k.attrs.id)) ?? prev;
    if (near && now.get(near.attrs.id)!.attrs.revision !== set) out.add(near.attrs.id);
  });
  return out;
}

/** Ids of pending paragraphs that really changed since the composition began (and clears `pending`). */
export function pendingChanged(doc: PMNode, pending: Map<string, PMNode | null>): Set<string> {
  const out = new Set<string>();
  doc.forEach((n) => {
    if (!pending.has(n.attrs.id)) return;
    const was = pending.get(n.attrs.id);
    if (was ? !sameParagraph(was, n) : n.content.size > 0) out.add(n.attrs.id);
  });
  pending.clear();
  return out;
}

/** Mark these paragraphs with the active revision set (and drop their per-run RevisionIDs). */
export function flushRevisionMarks(state: EditorState, ids: Set<string>): Transaction | null {
  const rm = active.revision;
  if (!rm?.active || !ids.size) {
    ids.clear();
    return null;
  }
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    if (!ids.has(node.attrs.id)) return;
    if (node.attrs.revision === rm.set && !hasRunRevisions(node)) return;
    tr ??= state.tr.setMeta('revisionMark', true);
    const content = stripRunRevisions(node);
    if (content) tr.replaceWith(pos, pos + node.nodeSize, schema.nodes.para.create({ ...node.attrs, revision: rm.set }, content));
    else tr.setNodeMarkup(pos, undefined, { ...node.attrs, revision: rm.set });
  });
  ids.clear();
  return tr;
}

/** True when some run still carries its own RevisionID from an imported .fdx. */
function hasRunRevisions(node: PMNode): boolean {
  let found = false;
  node.forEach((t) => {
    for (const m of t.marks) if (m.type === schema.marks.fdx && m.attrs.extra.includes('"RevisionID"')) found = true;
  });
  return found;
}

interface FindState {
  query: string;
  caseSensitive: boolean;
}
const findKey = new PluginKey<FindState>('find');

/** Highlights every match of the find bar, and the selected one more strongly. */
function findPlugin(): Plugin<FindState> {
  return new Plugin<FindState>({
    key: findKey,
    state: {
      init: () => ({ query: '', caseSensitive: false }),
      apply: (tr, prev) => (tr.getMeta(findKey) as FindState | undefined) ?? prev,
    },
    props: {
      decorations(state) {
        const f = findKey.getState(state);
        if (!f?.query) return null;
        const { from, to } = state.selection;
        const decos = findAll(state.doc, f.query, f.caseSensitive).map((m) =>
          Decoration.inline(m.from, m.to, { class: m.from === from && m.to === to ? 'find-hit find-current' : 'find-hit' }),
        );
        return DecorationSet.create(state.doc, decos);
      },
    },
  });
}

export function setFindHighlight(view: EditorView, query: string, caseSensitive: boolean): void {
  view.dispatch(view.state.tr.setMeta(findKey, { query, caseSensitive }).setMeta('addToHistory', false));
}

// ---------- dual dialogue: side by side unless the cursor is in it ----------

interface DualGroupRange {
  from: number;
  to: number;
  /** Paragraph nodes with their positions. */
  paras: { node: PMNode; pos: number }[];
}

function dualGroups(doc: PMNode): DualGroupRange[] {
  const out: DualGroupRange[] = [];
  let cur: DualGroupRange | null = null;
  let g: unknown = null;
  doc.forEach((node, pos) => {
    const dg = node.attrs.dualGroup;
    if (dg && dg === g && cur) {
      cur.paras.push({ node, pos });
      cur.to = pos + node.nodeSize;
      return;
    }
    cur = null;
    g = dg;
    if (dg) {
      cur = { from: pos, to: pos + node.nodeSize, paras: [{ node, pos }] };
      out.push(cur);
    }
  });
  // Side by side needs two speeches (two cues).
  return out.filter((r) => r.paras.filter((p) => p.node.attrs.type === 'character').length === 2 && r.paras[0].node.attrs.type === 'character');
}

const dualColors = (r: DualGroupRange): Map<number, string> => speechColors(r.paras.map(({ node }) => ({ type: node.attrs.type, text: node.textContent })), active.people);

function dualWidget(view: EditorView, r: DualGroupRange): HTMLElement {
  const el = document.createElement('div');
  el.className = 'dual-view';
  el.contentEditable = 'false';
  el.title = 'Dialog berdampingan: ketuk untuk mengedit (Ctrl+D untuk membatalkan)';
  const cols = [document.createElement('div'), document.createElement('div')];
  cols.forEach((c) => (c.className = 'dual-col'));
  let col = -1;
  const colors = dualColors(r);
  r.paras.forEach(({ node }, k) => {
    if (node.attrs.type === 'character') col = Math.min(1, col + 1);
    const p = document.createElement('div');
    p.className = `d-el d-${node.attrs.type}`;
    p.textContent = node.textContent;
    const c = colors.get(k);
    if (c) {
      p.classList.add('hl');
      p.style.setProperty('--hl', c);
    }
    cols[Math.max(0, col)].appendChild(p);
  });
  cols.forEach((c) => el.appendChild(c));
  const enter = (e: Event) => {
    e.preventDefault();
    const pos = r.paras[0].pos + 1 + r.paras[0].node.content.size;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, Math.min(pos, view.state.doc.content.size))));
    view.focus();
  };
  el.addEventListener('mousedown', enter);
  el.addEventListener('touchend', enter);
  return el;
}

/** Shown above a dual dialogue while it is being edited (stacked): what it is and how to leave. */
function dualEditBar(view: EditorView, r: DualGroupRange): HTMLElement {
  const el = document.createElement('div');
  el.className = 'dual-bar';
  el.contentEditable = 'false';
  const label = document.createElement('span');
  label.textContent = 'Dialog berdampingan · sedang diedit (dicetak dua kolom)';
  const done = document.createElement('button');
  done.type = 'button';
  done.textContent = 'Selesai';
  const split = document.createElement('button');
  split.type = 'button';
  split.textContent = 'Pisahkan';
  el.append(label, done, split);
  const press = (e: Event, fn: () => void) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };
  const finish = () => {
    // Caret to the end of the paragraph after the dual dialogue (or of the last one).
    const end = Math.min(r.to, view.state.doc.content.size);
    const $after = view.state.doc.resolve(end);
    const next = $after.nodeAfter;
    const pos = next ? end + 1 + next.content.size : end - 1;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)).scrollIntoView());
    focusEditor(view);
  };
  done.addEventListener('pointerdown', (e) => press(e, finish));
  split.addEventListener('pointerdown', (e) =>
    press(e, () => {
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, r.from + 1)));
      toggleDual(view.state, view.dispatch);
      focusEditor(view);
    }),
  );
  return el;
}

/**
 * Marks the paragraph with the caret, so the element name shows only on that empty line (not on every
 * empty line). The class changes only when the caret moves to another paragraph, never while typing.
 */
function cursorParaPlugin(): Plugin {
  return new Plugin({
    props: {
      decorations(state) {
        if (!state.selection.empty) return null;
        const $p = state.selection.$from;
        if ($p.depth < 1) return null;
        const start = $p.before(1);
        return DecorationSet.create(state.doc, [Decoration.node(start, start + $p.node(1).nodeSize, { class: 'cursor-para' })]);
      },
    },
  });
}

/** Final Draft shows dual dialogue side by side and stacks it while you edit it: same here. */
function dualPlugin(): Plugin {
  return new Plugin({
    props: {
      decorations(state) {
        const groups = dualGroups(state.doc);
        if (!groups.length) return null;
        const { from, to } = state.selection;
        const decos: Decoration[] = [];
        for (const r of groups) {
          if (from <= r.to && to >= r.from) {
            for (const p of r.paras) decos.push(Decoration.node(p.pos, p.pos + p.node.nodeSize, { class: 'dual-editing' }));
            decos.push(Decoration.widget(r.from, (view) => dualEditBar(view, r), { side: -1, key: `dualbar-${r.from}`, ignoreSelection: true, stopEvent: () => true }));
            continue;
          }
          const sig = r.paras.map((p) => `${p.node.attrs.type}:${p.node.textContent}`).join('|') + (active.people ? [...dualColors(r).values()].join() : '');
          decos.push(Decoration.widget(r.from, (view) => dualWidget(view, r), { side: -1, key: `dual-${r.from}-${sig}`, ignoreSelection: true }));
          for (const p of r.paras) decos.push(Decoration.node(p.pos, p.pos + p.node.nodeSize, { class: 'dual-hidden' }));
        }
        return DecorationSet.create(state.doc, decos);
      },
    },
  });
}

const readingKey = new PluginKey<number | null>('reading');

/** Highlights the paragraph being read aloud. */
function readingPlugin(): Plugin<number | null> {
  return new Plugin<number | null>({
    key: readingKey,
    state: {
      init: () => null,
      apply: (tr, prev) => (tr.getMeta(readingKey) !== undefined ? (tr.getMeta(readingKey) as number | null) : prev),
    },
    props: {
      decorations(state) {
        const idx = readingKey.getState(state);
        if (idx === null || idx === undefined || idx >= state.doc.childCount) return null;
        let pos = 0;
        for (let i = 0; i < idx; i++) pos += state.doc.child(i).nodeSize;
        return DecorationSet.create(state.doc, [Decoration.node(pos, pos + state.doc.child(idx).nodeSize, { class: 'reading' })]);
      },
    },
  });
}

export function setReading(view: EditorView, index: number | null): void {
  view.dispatch(view.state.tr.setMeta(readingKey, index).setMeta('addToHistory', false));
  if (index !== null) {
    const dom = view.dom.children[index] as HTMLElement | undefined;
    dom?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

export function createEditor(mount: HTMLElement, script: Script, cb: EditorCallbacks): EditorView {
  setActiveScript(script);
  let style = document.getElementById('kinotura-elements');
  if (!style) {
    style = document.createElement('style');
    style.id = 'kinotura-elements';
    document.head.appendChild(style);
  }
  style.textContent = elementCss(active.specs);
  document.body.dataset.format = active.profile.id;

  const elementKeys: Record<string, ReturnType<typeof setElement>> = {};
  active.profile.toolbar.slice(0, 9).forEach((t, i) => (elementKeys[`Mod-${i + 1}`] = setElement(t)));

  const state = EditorState.create({
    doc: scriptToDoc(script),
    plugins: [
      suggestPlugin(),
      history(),
      keymap({
        Enter: enterCommand,
        Tab: tabCommand(false),
        'Shift-Tab': tabCommand(true),
        'Mod-z': undo,
        'Mod-y': redo,
        'Shift-Mod-z': redo,
        'Mod-b': toggleMark(schema.marks.strong),
        'Mod-i': toggleMark(schema.marks.em),
        'Mod-u': toggleMark(schema.marks.underline),
        'Shift-Mod-x': toggleMark(schema.marks.strike),
        'Mod-d': toggleDual,
        'Mod-e': toggleCenter,
        ...elementKeys,
      }),
      keymap(baseKeymap),
      uniqueIdsPlugin(),
      storyPlugin(),
      altsPlugin(),
      trackPlugin(),
      locksPlugin({ openOmitted: cb.onOmitted }),
      revisionPlugin(),
      dualPlugin(),
      cursorParaPlugin(),
      readingPlugin(),
      findPlugin(),
      marksPlugin(),
      ...(prefs().spellcheck ? [namesPlugin()] : []),
      autoDetectPlugin(),
      pagesPlugin(cb),
    ],
  });

  // Seeded with the initial state: the first real transaction reports only actual changes (GPT review: the old
  // synchronous initial callback ran before the caller had stored the new view, so it read the previous editor).
  let lastType = state.selection.$from.parent.attrs.type as ElementType;
  let lastPara = cursorParagraph(state);
  const view: EditorView = new EditorView(mount, {
    state,
    // autocomplete off: iPadOS shows its password/card/location AutoFill bar over the page otherwise (UNVERIFIED on device).
    attributes: { class: 'script', spellcheck: String(prefs().spellcheck), autocapitalize: 'sentences', autocomplete: 'off', 'aria-label': 'Naskah', role: 'textbox', 'aria-multiline': 'true' },
    // Keep the caret clear of the element toolbar and zoom bar at the bottom of the screen.
    scrollMargin: { top: 24, bottom: 110, left: 24, right: 24 },
    scrollThreshold: { top: 24, bottom: 110, left: 24, right: 24 },
    handlePaste: (v, _e, slice) => pasteWholeParagraphs(v, slice),
    handleDOMEvents: {
      beforeinput(_v, e) {
        sawInput(e.inputType);
        return false;
      },
    },
    dispatchTransaction(tr) {
      const before = view.state.doc;
      const next = view.state.apply(tr);
      view.updateState(next);
      if (tr.docChanged) cb.onChange(typedWords(tr, before, next.doc));
      if (prefs().typewriter && (tr.docChanged || tr.selectionSet)) requestAnimationFrame(() => centerCaret(view));
      const type = next.selection.$from.parent.attrs.type as ElementType;
      if (type !== lastType) {
        lastType = type;
        cb.onCursor(type);
      }
      if (tr.selectionSet || tr.docChanged) {
        const para = cursorParagraph(next);
        if (para.index !== lastPara.index || para.id !== lastPara.id) {
          lastPara = para;
          cb.onParagraph?.();
        }
      }
    },
  });
  return view;
}

/** Index and id of the paragraph holding the cursor. */
export function cursorParagraph(state: EditorState): { index: number; id: string } {
  const index = state.selection.$head.index(0);
  return { index, id: (state.doc.maybeChild(index)?.attrs.id as string) ?? '' };
}

/** Typewriter mode: scroll so the line being typed sits a little above the middle of the screen. */
function centerCaret(view: EditorView): void {
  if (view.isDestroyed || !view.hasFocus()) return;
  const desk = view.dom.closest('.desk') as HTMLElement | null;
  if (!desk) return;
  const caret = view.coordsAtPos(view.state.selection.head);
  const box = desk.getBoundingClientRect();
  const vv = window.visualViewport;
  const visible = Math.min(box.height, (vv ? vv.height : window.innerHeight) - box.top);
  desk.scrollTop += caret.top - (box.top + visible * 0.42);
}

export function setElementInView(view: EditorView, type: ElementType): void {
  setElement(type)(view.state, view.dispatch);
  focusEditor(view);
}

/**
 * Focus the editor, but on a touch screen only when it already has focus: programmatic focus brought the on-screen
 * keyboard up after every jump, panel close or script open (owner: "jangan otomatis muncul terus"). On a touch
 * screen the keyboard comes up when the writer taps the text.
 */
export function focusEditor(view: EditorView): void {
  if (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !view.hasFocus()) return;
  view.focus();
}

/** Put the cursor at the start of the n-th paragraph and scroll it into view. */
export function jumpToParagraph(view: EditorView, index: number): void {
  let target = 0;
  let i = 0;
  view.state.doc.forEach((_n, pos) => {
    if (i++ === index) target = pos + 1;
  });
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, target)));
  const dom = view.domAtPos(target).node as HTMLElement;
  (dom.nodeType === 1 ? dom : dom.parentElement)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  focusEditor(view);
}

/** Toolbar buttons: style and history commands on the editor. */
export function runEdit(view: EditorView, what: 'bold' | 'italic' | 'underline' | 'strike' | 'undo' | 'redo' | 'caps' | 'newpage' | 'center'): void {
  if (what === 'caps' || what === 'newpage' || what === 'center') {
    (what === 'caps' ? upperCaseSelection : what === 'center' ? toggleCenter : toggleNewPage)(view.state, view.dispatch);
    focusEditor(view);
    return;
  }
  const cmd =
    what === 'bold' ? toggleMark(schema.marks.strong) : what === 'italic' ? toggleMark(schema.marks.em) : what === 'underline' ? toggleMark(schema.marks.underline) : what === 'strike' ? toggleMark(schema.marks.strike) : what === 'undo' ? undo : redo;
  cmd(view.state, view.dispatch);
  focusEditor(view);
}

export function toggleDualInView(view: EditorView): boolean {
  const ok = toggleDual(view.state, view.dispatch);
  focusEditor(view);
  return ok;
}

export { undo, redo };
