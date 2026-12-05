import { baseKeymap, toggleMark } from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { EditorState, Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import { paginate, type Layout } from '../layout/paginate';
import { TOOLBAR_ORDER } from '../model/elements';
import type { ElementType, Paragraph, Script } from '../model/types';
import { autoDetect, enterCommand, setElement, tabCommand } from './commands';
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
        const layout = paginate(paragraphs);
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

export function createEditor(mount: HTMLElement, script: Script, cb: EditorCallbacks): EditorView {
  const elementKeys: Record<string, ReturnType<typeof setElement>> = {};
  TOOLBAR_ORDER.forEach((t, i) => (elementKeys[`Mod-${i + 1}`] = setElement(t)));

  const state = EditorState.create({
    doc: scriptToDoc(script),
    plugins: [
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
      autoDetectPlugin(),
      pagesPlugin(cb),
    ],
  });

  let lastType: ElementType | undefined;
  const view: EditorView = new EditorView(mount, {
    state,
    attributes: { class: 'script', spellcheck: 'true', autocapitalize: 'sentences', 'aria-label': 'Naskah' },
    dispatchTransaction(tr) {
      const next = view.state.apply(tr);
      view.updateState(next);
      if (tr.docChanged) cb.onChange(docToParagraphs(next.doc));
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
