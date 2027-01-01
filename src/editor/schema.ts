import { Schema, type Node as PMNode, type Mark } from 'prosemirror-model';
import { BASE } from '../model/elements';
import { active } from './active';
import { revisionSet } from '../model/revisions';
import { newId, type ElementType, type Paragraph, type Run, type Script } from '../model/types';

// One block node type ("para") whose `type` attribute is the screenplay element. Changing an
// element is then a cheap attribute change, and every paragraph keeps a stable id.

export const schema = new Schema({
  nodes: {
    doc: { content: 'para+' },
    para: {
      content: 'text*',
      marks: '_',
      attrs: {
        type: { default: 'action' },
        id: { default: '' },
        rawType: { default: null },
        extraAttrs: { default: null },
        extraXml: { default: null },
        dualGroup: { default: null },
        dualWrapper: { default: null },
        extraBefore: { default: null },
        childOrder: { default: null },
        revision: { default: null },
        card: { default: null },
        // Story Map mark. Deliberately not written to the DOM: a pasted scene must not bring a second "Act 2 starts
        // here" along, and a scene that is cut hands its mark to the next one (src/editor/story.ts).
        story: { default: null },
        // Locked pages and omitted scenes (src/editor/locks.ts): not in the DOM either, a copy must not bring them along.
        pages: { default: null },
        omitted: { default: null },
        alts: { default: null },
      },
      // id and FDX data are written to the DOM too, so cut/paste inside the editor (moving a scene)
      // keeps them. Duplicates from copy/paste are renumbered by uniqueIdsPlugin.
      parseDOM: [
        {
          tag: 'p',
          getAttrs: (dom) => {
            const el = dom as HTMLElement;
            const type = el.dataset.type && el.dataset.type in BASE ? el.dataset.type : 'action';
            let fdx: Record<string, unknown> = {};
            try {
              fdx = el.dataset.fdx ? JSON.parse(el.dataset.fdx) : {};
            } catch {
              fdx = {};
            }
            return {
              type,
              id: el.dataset.id ?? '',
              rawType: fdx.rawType ?? null,
              extraAttrs: fdx.extraAttrs ?? null,
              extraXml: fdx.extraXml ?? null,
              dualGroup: fdx.dualGroup ?? null,
              dualWrapper: fdx.dualWrapper ?? null,
              extraBefore: fdx.extraBefore ?? null,
              childOrder: fdx.childOrder ?? null,
              revision: el.dataset.rev ? Number(el.dataset.rev) : null,
              card: fdx.card ?? null,
            };
          },
        },
      ],
      toDOM: (node) => {
        const { type, id, rawType, extraAttrs, extraXml, dualGroup, dualWrapper, extraBefore, childOrder, revision, card } = node.attrs;
        const align = extraAttrs?.Alignment?.toLowerCase();
        const newPage = extraAttrs?.StartsNewPage?.toLowerCase() === 'yes';
        const attrs: Record<string, string> = {
          class: `el el-${type}${dualGroup ? ' el-dual' : ''}${newPage ? ' el-newpage' : ''}`,
          'data-type': type,
          'data-label': (active.specs[type as ElementType] ?? BASE.general).label,
          'data-id': id,
          ...(type === 'character' || type === 'transition' ? { spellcheck: 'false' } : {}), // names, fixed terms
        };
        if (align === 'center' || align === 'right' || align === 'left') attrs.style = `text-align:${align}`;
        if (revision) {
          attrs['data-rev'] = String(revision);
          attrs.style = `${attrs.style ? attrs.style + ';' : ''}--rev:${revisionSet(revision)?.color ?? '#888'}`;
        }
        if (card?.color) attrs.style = `${attrs.style ? attrs.style + ';' : ''}--card:${card.color}`;
        if (rawType || extraAttrs || extraXml || dualGroup || dualWrapper || extraBefore || childOrder || card) {
          attrs['data-fdx'] = JSON.stringify({ rawType, extraAttrs, extraXml, dualGroup, dualWrapper, extraBefore, childOrder, card });
        }
        return ['p', attrs, 0];
      },
    },
    text: {},
  },
  marks: {
    strong: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }], toDOM: () => ['strong', 0] },
    em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
    underline: { parseDOM: [{ tag: 'u' }], toDOM: () => ['u', 0] },
    strike: {
      attrs: { token: { default: '' } },
      parseDOM: [{ tag: 's', getAttrs: (d) => ({ token: (d as HTMLElement).dataset.token ?? '' }) }, { tag: 'del' }, { tag: 'strike' }],
      toDOM: (m) => ['s', m.attrs.token ? { 'data-token': m.attrs.token } : {}, 0],
    },
    /** FDX <Text> attributes Kinotura does not interpret, kept for round-trip. */
    fdx: {
      attrs: { extra: { default: '' } },
      excludes: '',
      // The attributes travel with the text through copy/paste inside the editor.
      parseDOM: [
        {
          tag: 'span[data-fdx-run]',
          getAttrs: (dom) => {
            const raw = (dom as HTMLElement).getAttribute('data-fdx-run') ?? '';
            return { extra: safeJson(raw) && raw.startsWith('{') ? raw : '' };
          },
        },
      ],
      toDOM: (mark) => ['span', { class: 'fdx-run', 'data-fdx-run': mark.attrs.extra }, 0],
    },
  },
});

function runToNode(run: Run): PMNode | null {
  if (!run.text) return null;
  const marks: Mark[] = [];
  if (run.bold) marks.push(schema.marks.strong.create());
  if (run.italic) marks.push(schema.marks.em.create());
  if (run.underline) marks.push(schema.marks.underline.create());
  if (run.strike) marks.push(schema.marks.strike.create({ token: run.strikeToken ?? '' }));
  if (run.extra) marks.push(schema.marks.fdx.create({ extra: JSON.stringify(run.extra) }));
  return schema.text(run.text, marks);
}

export function scriptToDoc(script: Script): PMNode {
  const paras = script.paragraphs.length ? script.paragraphs : [{ id: newId(), type: 'scene' as const, runs: [] }];
  return schema.node(
    'doc',
    null,
    paras.map((p) =>
      schema.node(
        'para',
        {
          type: p.type,
          id: p.id,
          rawType: p.rawType ?? null,
          extraAttrs: p.extraAttrs ?? null,
          extraXml: p.extraXml ?? null,
          dualGroup: p.dualGroup ?? null,
          dualWrapper: p.dualWrapper ?? null,
          extraBefore: p.extraBefore ?? null,
          childOrder: p.childOrder ?? null,
          revision: p.revision ?? null,
          card: p.card ?? null,
          story: p.story ?? null,
          pages: p.pages ?? null,
          omitted: p.omitted ?? null,
          alts: p.alts ?? null,
        },
        p.runs.map(runToNode).filter((n): n is PMNode => n !== null),
      ),
    ),
  );
}

export function docToParagraphs(doc: PMNode): Paragraph[] {
  const out: Paragraph[] = [];
  doc.forEach((node) => {
    const runs: Run[] = [];
    node.forEach((t) => {
      const run: Run = { text: t.text ?? '' };
      for (const m of t.marks) {
        if (m.type === schema.marks.strong) run.bold = true;
        else if (m.type === schema.marks.em) run.italic = true;
        else if (m.type === schema.marks.underline) run.underline = true;
        else if (m.type === schema.marks.strike) {
          run.strike = true;
          if (m.attrs.token) run.strikeToken = m.attrs.token;
        }
        else if (m.type === schema.marks.fdx && m.attrs.extra) {
          const extra = safeJson(m.attrs.extra);
          if (extra && typeof extra === 'object') run.extra = extra as Record<string, string>;
        }
      }
      const prev = runs[runs.length - 1];
      if (prev && sameStyle(prev, run)) prev.text += run.text;
      else runs.push(run);
    });
    const a = node.attrs;
    const p: Paragraph = { id: a.id || newId(), type: a.type, runs };
    if (a.rawType) p.rawType = a.rawType;
    if (a.extraAttrs) p.extraAttrs = a.extraAttrs;
    if (a.extraXml) p.extraXml = a.extraXml;
    if (a.dualGroup) p.dualGroup = a.dualGroup;
    if (a.dualWrapper) p.dualWrapper = a.dualWrapper;
    if (a.extraBefore) p.extraBefore = a.extraBefore;
    if (a.childOrder) p.childOrder = a.childOrder;
    if (a.revision) p.revision = a.revision;
    if (a.card) p.card = a.card;
    if (a.story) p.story = a.story;
    if (a.pages) p.pages = a.pages;
    if (a.omitted) p.omitted = a.omitted;
    if (a.alts) p.alts = a.alts;
    out.push(p);
  });
  return out;
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function sameStyle(a: Run, b: Run): boolean {
  return (
    !!a.bold === !!b.bold &&
    !!a.italic === !!b.italic &&
    !!a.underline === !!b.underline &&
    !!a.strike === !!b.strike &&
    (a.strikeToken ?? '') === (b.strikeToken ?? '') &&
    JSON.stringify(a.extra ?? null) === JSON.stringify(b.extra ?? null)
  );
}
