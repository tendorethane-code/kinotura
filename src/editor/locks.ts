// Production locks in the editor: pages that keep their start and number, scenes that keep their number, and scenes that
// are omitted but not lost. Locks are attributes of paragraphs, so Undo carries them along with the text.

import type { Node as PMNode } from 'prosemirror-model';
import { isHistoryTransaction } from 'prosemirror-history';
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import { pageName, type Layout } from '../layout/paginate';
import { locate, spanOf } from '../model/anchor';
import { sceneLabel } from '../model/elements';
import { numberBetween } from '../model/numbering';
import { paragraphText, type PageMark, type Paragraph, type PrintSettings } from '../model/types';
import { active } from './active';
import { sceneBlocks } from './scenes';
import { docToParagraphs, schema, scriptToDoc } from './schema';

// ---------- locked pages ----------

interface Live {
  /** Document position just inside the paragraph, at the character the page starts with. */
  pos: number;
  label: string;
  /** Inside the paragraph, not at its beginning. */
  mid: boolean;
}
const lockKey = new PluginKey<Live[]>('locks');
const marksOf = (n: PMNode): PageMark[] => (Array.isArray(n.attrs.pages) ? (n.attrs.pages as PageMark[]) : []);

function offsetOf(text: string, m: PageMark): number {
  const hit = m.at ? locate(text, m.at, undefined) : undefined;
  return Array.isArray(hit) ? hit[0] : 0;
}

function readLive(doc: PMNode): Live[] {
  const out: Live[] = [];
  doc.forEach((n, pos) => {
    for (const m of marksOf(n)) {
      const at = offsetOf(n.textContent, m);
      out.push({ pos: pos + 1 + at, label: m.label, mid: at > 0 });
    }
  });
  return out;
}

export const pagesLocked = (doc: PMNode): boolean => {
  let yes = false;
  doc.forEach((n) => void (yes ||= marksOf(n).length > 0));
  return yes;
};

/** The marks as attributes, where the live places are now. A place found again by its words is left as it is. */
function toAttrs(doc: PMNode, live: Live[]): Map<number, PageMark[]> {
  const out = new Map<number, PageMark[]>();
  for (const l of live) {
    const $p = doc.resolve(Math.min(l.pos, doc.content.size));
    const k = $p.index(0);
    if (k >= doc.childCount) continue; // the end of the script was deleted
    const node = doc.child(k);
    const offset = $p.depth ? $p.parentOffset : 0;
    const text = node.textContent;
    const was = marksOf(node).find((m) => m.label === l.label);
    const keep = was && offsetOf(text, was) === offset && (!was.at || offset > 0);
    const mark: PageMark = keep ? was : { label: l.label, ...(offset > 0 && offset < text.length ? { at: spanOf(text, offset, Math.min(text.length, offset + 24)) } : {}) };
    // The very end of a paragraph: the page starts with the next one.
    if (offset > 0 && offset >= text.length && k + 1 < doc.childCount) out.set(k + 1, [...(out.get(k + 1) ?? []), { label: l.label }]);
    else out.set(k, [...(out.get(k) ?? []), mark]);
  }
  return out;
}

function writeMarks(tr: Transaction, want: Map<number, PageMark[]>): boolean {
  let changed = false;
  tr.doc.forEach((n, pos, k) => {
    const next = want.get(k) ?? null;
    const now = n.attrs.pages ?? null;
    if (next === now || JSON.stringify(next) === JSON.stringify(now)) return;
    tr.setNodeMarkup(pos, undefined, { ...n.attrs, pages: next });
    changed = true;
  });
  return changed;
}

/** Lock every page where it starts in this layout, under the number it has now (A pages included). */
export function lockPages(state: EditorState, layout: Layout): Transaction | null {
  const want = new Map<number, PageMark[]>([[0, [{ label: pageName(layout, 0) }]]]);
  for (const b of layout.breaks) {
    if (b.para >= state.doc.childCount) continue;
    const text = state.doc.child(b.para).textContent;
    const at = b.offset > 0 && b.offset < text.length ? { at: spanOf(text, b.offset, Math.min(text.length, b.offset + 24)) } : {};
    want.set(b.para, [...(want.get(b.para) ?? []), { label: pageName(layout, b.page - 1), ...at }]);
  }
  const tr = state.tr;
  return writeMarks(tr, want) ? tr.setMeta(lockKey, true) : null;
}

/** Take locks off: all of them, those of A pages, or one page's. */
export function unlockPages(state: EditorState, which: (label: string) => boolean = () => true): Transaction | null {
  const want = new Map<number, PageMark[]>();
  state.doc.forEach((n, _pos, k) => {
    const left = marksOf(n).filter((m) => !which(m.label));
    if (left.length) want.set(k, left);
  });
  const tr = state.tr;
  return writeMarks(tr, want) ? tr.setMeta(lockKey, true) : null;
}
export const isAPage = (label: string): boolean => /[A-Z]/i.test(label);

// ---------- locked scene numbers ----------

const numberOf = (n: PMNode): string | undefined => (n.attrs.extraAttrs as Record<string, string> | null)?.Number || undefined;
const withNumber = (n: PMNode, number: string | undefined) => {
  const { Number: _old, ...rest } = (n.attrs.extraAttrs ?? {}) as Record<string, string>;
  const next = number ? { ...rest, Number: number } : rest;
  return { ...n.attrs, extraAttrs: Object.keys(next).length ? next : null };
};

/** Give every scene the number it shows now, for good. */
export function lockNumbers(state: EditorState, print: PrintSettings): Transaction {
  const tr = state.tr;
  let n = 0;
  state.doc.forEach((node, pos) => {
    if (node.attrs.type !== 'scene') return;
    n += 1;
    if (!numberOf(node)) tr.setNodeMarkup(pos, undefined, withNumber(node, sceneLabel({ extraAttrs: node.attrs.extraAttrs ?? undefined }, n, { ...print, sceneNumbers: true })));
  });
  return tr;
}

export function setSceneNumber(state: EditorState, id: string, number: string): Transaction | null {
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    if (node.attrs.id === id && node.attrs.type === 'scene' && numberOf(node) !== (number || undefined)) tr = state.tr.setNodeMarkup(pos, undefined, withNumber(node, number || undefined));
  });
  return tr;
}

/** Scenes without a number, or with one that another scene already had, get a new one between their neighbours. */
function numberNew(old: PMNode, state: EditorState): Transaction | null {
  const scenes: { pos: number; node: PMNode; number?: string }[] = [];
  state.doc.forEach((node, pos) => void (node.attrs.type === 'scene' && scenes.push({ pos, node, number: numberOf(node) })));
  const count = new Map<string, number>();
  for (const s of scenes) if (s.number) count.set(s.number, (count.get(s.number) ?? 0) + 1);
  if (scenes.every((s) => s.number && count.get(s.number) === 1)) return null;
  const holder = new Map<string, string>();
  old.forEach((n) => void (n.attrs.type === 'scene' && numberOf(n) && holder.set(numberOf(n)!, n.attrs.id as string)));
  const used = new Set<string>();
  // The one that had it before keeps it; of two newcomers the first.
  for (const s of scenes) if (s.number && holder.get(s.number) === s.node.attrs.id) used.add(s.number);
  for (const s of scenes) {
    if (!s.number || holder.get(s.number) === s.node.attrs.id) continue;
    if (used.has(s.number)) s.number = undefined;
    else used.add(s.number);
  }
  const tr = state.tr;
  scenes.forEach((s, k) => {
    if (s.number) return;
    s.number = numberBetween(scenes[k - 1]?.number, scenes.slice(k + 1).find((x) => x.number)?.number, used);
    used.add(s.number);
    tr.setNodeMarkup(s.pos, undefined, withNumber(s.node, s.number));
  });
  return tr.docChanged ? tr : null;
}

// ---------- omitted scenes ----------

export const OMITTED = 'OMITTED';

/** Take the scene with this heading out of the script, leaving its number and OMITTED. The text stays in the heading. */
export function omitScene(state: EditorState, id: string): Transaction | null {
  const b = sceneBlocks(state.doc).find((x) => state.doc.child(x.para).attrs.id === id);
  if (!b) return null;
  const head = state.doc.child(b.para);
  if (head.attrs.omitted) return null;
  const kept = docToParagraphs(state.doc.cut(b.from, b.to)).map(({ pages: _p, story: _s, ...p }) => p as Paragraph);
  const tr = state.tr;
  const end = b.from + head.nodeSize;
  if (b.to > end) tr.delete(end, b.to);
  tr.replaceWith(b.from + 1, b.from + 1 + head.content.size, schema.text(OMITTED));
  return tr.setNodeMarkup(b.from, undefined, { ...head.attrs, omitted: kept });
}

/** Put an omitted scene back as it was. Its number stays. */
export function restoreScene(state: EditorState, id: string): Transaction | null {
  let tr: Transaction | null = null;
  state.doc.forEach((node, pos) => {
    const kept = node.attrs.omitted as Paragraph[] | null;
    if (tr || node.attrs.id !== id || !kept?.length) return;
    const back: PMNode[] = [];
    scriptToDoc({ title: '', paragraphs: kept }).forEach((n) => void back.push(n));
    const head = schema.nodes.para.create({ ...back[0].attrs, id, extraAttrs: node.attrs.extraAttrs, pages: node.attrs.pages, story: node.attrs.story }, back[0].content);
    tr = state.tr.replaceWith(pos, pos + node.nodeSize, [head, ...back.slice(1)]);
  });
  return tr;
}

export const omittedText = (ps: Paragraph[]): string => (ps[0] ? paragraphText(ps[0]) : '');

// ---------- the plugin ----------

export function locksPlugin(o: { composing?: () => boolean; openOmitted?: (id: string) => void } = {}): Plugin<Live[]> {
  let view: EditorView | undefined;
  const composing = () => (o.composing ? o.composing() : !!view?.composing);
  return new Plugin<Live[]>({
    key: lockKey,
    state: {
      init: (_c, state) => readLive(state.doc),
      apply(tr, live) {
        if (tr.getMeta(lockKey) || (tr.docChanged && isHistoryTransaction(tr))) return readLive(tr.doc);
        if (!tr.docChanged || !live.length) return live;
        return live.map((l) => ({ ...l, pos: tr.mapping.map(l.pos, l.mid ? 1 : -1) }));
      },
    },
    view(v) {
      view = v;
      const sync = () => setTimeout(() => !v.isDestroyed && !v.composing && lockKey.getState(v.state)?.length && v.dispatch(v.state.tr.setMeta('locks-sync', true).setMeta('addToHistory', false)), 0);
      v.dom.addEventListener('compositionend', sync);
      return { destroy: () => v.dom.removeEventListener('compositionend', sync) };
    },
    appendTransaction(trs, old, state) {
      // Undo and redo bring the marks and numbers back themselves. Attributes redraw a paragraph: never mid-IME.
      if (!trs.some((t) => t.docChanged || t.getMeta('locks-sync')) || trs.some((t) => isHistoryTransaction(t) || t.getMeta(lockKey)) || composing()) return null;
      const live = lockKey.getState(state)!;
      const numbers = active.print.numbersLocked ? numberNew(old.doc, state) : null;
      if (!live.length) return numbers;
      const tr = numbers ?? state.tr;
      return writeMarks(tr, toAttrs(state.doc, live)) || numbers ? tr : null;
    },
    props: {
      decorations(state) {
        const out: Decoration[] = [];
        state.doc.forEach((n, pos) => {
          if (!n.attrs.omitted || n.attrs.type !== 'scene') return;
          const id = n.attrs.id as string;
          out.push(
            Decoration.widget(
              pos + n.nodeSize - 1,
              () => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'omit-open';
                b.contentEditable = 'false';
                b.textContent = 'Lihat';
                b.setAttribute('aria-label', 'Lihat scene yang dihapus');
                b.addEventListener('pointerdown', (e) => e.preventDefault());
                b.addEventListener('click', () => o.openOmitted?.(id));
                return b;
              },
              { side: 1, key: `om-${id}`, ignoreSelection: true, stopEvent: () => true },
            ),
          );
        });
        return out.length ? DecorationSet.create(state.doc, out) : null;
      },
    },
  });
}
