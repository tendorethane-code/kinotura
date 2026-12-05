import { baseKeymap, toggleMark } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { EditorState, Plugin, PluginKey, TextSelection, type Transaction } from 'prosemirror-state';
import type { Node as PMNode, Slice } from 'prosemirror-model';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import { paginate, type Layout } from '../layout/paginate';
import { newId, type ElementType, type Paragraph, type Script } from '../model/types';
import { active, elementCss, setActiveScript } from './active';
import { autoDetect, enterCommand, setElement, tabCommand } from './commands';
import { prefs } from './prefs';
import { suggestPlugin } from './suggest-plugin';
import { docToParagraphs, schema, scriptToDoc } from './schema';

export interface EditorCallbacks {
  /** The document changed (typing, element change...). */
  onChange(paragraphs: Paragraph[]): void;
  /** Selection or element under the cursor changed. */
  onCursor(type: ElementType): void;
  /** A new pagination is available. */
  onLayout(layout: Layout, paragraphs: Paragraph[]): void;
}

const pagesKey = new PluginKey<DecorationSet>('pages');

function pageBreakWidget(page: number, inline: boolean): HTMLElement {
  const el = document.createElement(inline ? 'span' : 'div');
  el.className = inline ? 'pagebreak pagebreak-inline' : 'pagebreak';
  el.contentEditable = 'false';
  el.setAttribute('aria-label', `Halaman ${page}`);
  el.dataset.page = String(page);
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
      const run = () => {
        timer = undefined;
        if (view.isDestroyed) return;
        if (view.composing) {
          timer = window.setTimeout(run, 400);
          return;
        }
        const paragraphs = docToParagraphs(view.state.doc);
        const layout = paginate(paragraphs, { specs: active.specs, print: active.print });
        const starts: number[] = [];
        view.state.doc.forEach((_n, pos) => starts.push(pos));
        const decos = layout.breaks.map((b) => {
          const start = starts[b.para];
          return b.offset <= 0
            ? Decoration.widget(start, () => pageBreakWidget(b.page, false), { side: -1, key: `pb${b.page}-${start}` })
            : Decoration.widget(start + 1 + b.offset, () => pageBreakWidget(b.page, true), { side: -1, key: `pbi${b.page}-${start}-${b.offset}` });
        });
        view.dispatch(view.state.tr.setMeta(pagesKey, DecorationSet.create(view.state.doc, decos)).setMeta('addToHistory', false));
        cb.onLayout(layout, paragraphs);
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
        },
      };
    },
  });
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
    appendTransaction(trs, _old, state) {
      if (!trs.some((t) => t.docChanged)) return null;
      const seen = new Set<string>();
      let maxGroup = 0;
      state.doc.forEach((n) => (maxGroup = Math.max(maxGroup, Number(n.attrs.dualGroup) || 0)));
      const regroup = new Map<number, number>();
      let tr: Transaction | null = null;
      state.doc.forEach((node, pos) => {
        let id = node.attrs.id as string;
        const attrs = { ...node.attrs };
        let changed = false;
        if (!id || seen.has(id)) {
          if (id && attrs.dualGroup) {
            // A duplicate inside a dual dialogue: this copy belongs to a new group.
            if (!regroup.has(attrs.dualGroup)) regroup.set(attrs.dualGroup, ++maxGroup);
            attrs.dualGroup = regroup.get(attrs.dualGroup);
          }
          id = newId();
          attrs.id = id;
          changed = true;
        }
        seen.add(id);
        if (changed) {
          tr ??= state.tr;
          tr.setNodeMarkup(pos, undefined, attrs).setMeta('addToHistory', false);
        }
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
  view.dispatch(tr.scrollIntoView());
  return true;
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
        ...elementKeys,
      }),
      keymap(baseKeymap),
      uniqueIdsPlugin(),
      autoDetectPlugin(),
      pagesPlugin(cb),
    ],
  });

  let lastType: ElementType | undefined;
  const view: EditorView = new EditorView(mount, {
    state,
    attributes: { class: 'script', spellcheck: 'true', autocapitalize: 'sentences', 'aria-label': 'Naskah' },
    handlePaste: (v, _e, slice) => pasteWholeParagraphs(v, slice),
    dispatchTransaction(tr) {
      const next = view.state.apply(tr);
      view.updateState(next);
      if (tr.docChanged) cb.onChange(docToParagraphs(next.doc));
      if (prefs().typewriter && (tr.docChanged || tr.selectionSet)) requestAnimationFrame(() => centerCaret(view));
      const type = next.selection.$from.parent.attrs.type as ElementType;
      if (type !== lastType) {
        lastType = type;
        cb.onCursor(type);
      }
    },
  });
  cb.onCursor(view.state.selection.$from.parent.attrs.type);
  return view;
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
  view.focus();
}

export { undo, redo };
