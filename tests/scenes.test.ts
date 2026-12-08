// Scene cards: moving whole scenes, card fields through the editor and .fdx.

import { history, undo } from 'prosemirror-history';
import { EditorState, type Transaction } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { setActiveScript } from '../src/editor/active';
import { moveScene, sceneBlocks, setSceneCard } from '../src/editor/scenes';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { revisionPlugin, uniqueIdsPlugin } from '../src/editor/view';
import { parseFdx, serializeFdx } from '../src/fdx/fdx';
import { makeParagraph, paragraphText, type ElementType } from '../src/model/types';

const P = (t: ElementType, s: string) => makeParagraph(t, s);
const script = () => [
  P('transition', 'FADE IN:'),
  P('scene', 'INT. A — PAGI'),
  P('action', 'Aksi A.'),
  P('scene', 'INT. B — SIANG'),
  P('character', 'BUDI'),
  P('dialogue', 'Halo.'),
  P('scene', 'INT. C — SORE'),
  P('action', 'Aksi C.'),
];
const state = () => EditorState.create({ doc: scriptToDoc({ title: 't', paragraphs: script() }), schema, plugins: [history(), uniqueIdsPlugin(), revisionPlugin()] });
const texts = (s: EditorState) => docToParagraphs(s.doc).map(paragraphText);
const run = (s: EditorState, tr: Transaction | null) => s.apply(tr!);

describe('scene blocks', () => {
  it('a scene runs from its heading to the next heading', () => {
    const b = sceneBlocks(state().doc);
    expect(b.map((x) => x.para)).toEqual([1, 3, 6]);
  });

  it('moves a scene down, up, and to the end; Ctrl+Z puts it back', () => {
    const s0 = state();
    const s1 = run(s0, moveScene(s0, 0, 1));
    expect(texts(s1)).toEqual(['FADE IN:', 'INT. B — SIANG', 'BUDI', 'Halo.', 'INT. A — PAGI', 'Aksi A.', 'INT. C — SORE', 'Aksi C.']);
    const s2 = run(s0, moveScene(s0, 2, 0));
    expect(texts(s2)).toEqual(['FADE IN:', 'INT. C — SORE', 'Aksi C.', 'INT. A — PAGI', 'Aksi A.', 'INT. B — SIANG', 'BUDI', 'Halo.']);
    const s3 = run(s0, moveScene(s0, 0, 2));
    expect(texts(s3).slice(-2)).toEqual(['INT. A — PAGI', 'Aksi A.']);
    let back = s3;
    undo(back, (tr) => (back = back.apply(tr)));
    expect(texts(back)).toEqual(texts(s0));
    expect(moveScene(s0, 1, 1)).toBeNull();
  });

  it('keeps paragraph ids (and FDX data) when moving; moving is not a revision', () => {
    setActiveScript({ revisionMode: { active: true, set: 2 } });
    const s0 = state();
    const ids = docToParagraphs(s0.doc).map((p) => p.id).sort();
    const s1 = run(s0, moveScene(s0, 0, 2));
    const after = docToParagraphs(s1.doc);
    expect(after.map((p) => p.id).sort()).toEqual(ids);
    expect(after.every((p) => !p.revision)).toBe(true);
    setActiveScript({ revisionMode: { active: false, set: 2 } });
  });
});

describe('scene cards', () => {
  it('edits a card without marking a revision and round-trips it through .fdx', () => {
    setActiveScript({ revisionMode: { active: true, set: 2 } });
    const s0 = state();
    const id = docToParagraphs(s0.doc)[3].id;
    const s1 = run(s0, setSceneCard(s0, id, { title: 'Budi datang', summary: 'Budi menyapa.\nTidak ada yang menjawab.', color: '#3f6fd1' }));
    const ps = docToParagraphs(s1.doc);
    expect(ps[3].card).toEqual({ title: 'Budi datang', summary: 'Budi menyapa.\nTidak ada yang menjawab.', color: '#3f6fd1', edited: true });
    expect(ps[3].revision).toBeUndefined();
    const xml = serializeFdx({ title: 't', paragraphs: ps });
    expect(xml).toContain('<SceneProperties Title="Budi datang" Color="#3F3F6F6FD1D1"><Summary><Paragraph Type="Action"><Text>Budi menyapa.</Text></Paragraph><Paragraph Type="Action"><Text>Tidak ada yang menjawab.</Text></Paragraph></Summary></SceneProperties><Text>INT. B — SIANG</Text>');
    const back = parseFdx(xml).script.paragraphs[3];
    expect(back.card).toEqual({ title: 'Budi datang', summary: 'Budi menyapa.\nTidak ada yang menjawab.', color: '#3f6fd1' });
    setActiveScript({ revisionMode: { active: false, set: 2 } });
  });

  it('leaves an imported SceneProperties untouched unless the card is edited; edits keep its other data', () => {
    const file = `<?xml version="1.0" encoding="UTF-8"?>
<FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Scene Heading"><SceneProperties Length="2/8" Page="1" Title=""><SceneArcBeats><CharacterArcBeat Name="ANI"/></SceneArcBeats></SceneProperties><Text>INT. A - PAGI</Text></Paragraph></Content></FinalDraft>`;
    const { script: sc } = parseFdx(file);
    expect(sc.paragraphs[0].card).toBeUndefined();
    expect(serializeFdx(sc)).toContain('<SceneProperties Length="2/8" Page="1" Title=""><SceneArcBeats><CharacterArcBeat Name="ANI"/></SceneArcBeats></SceneProperties>');
    const edited = { ...sc, paragraphs: [{ ...sc.paragraphs[0], card: { summary: 'Ani bangun.', edited: true } }] };
    expect(serializeFdx(edited)).toContain('<SceneProperties Length="2/8" Page="1" Title=""><SceneArcBeats><CharacterArcBeat Name="ANI"/></SceneArcBeats><Summary><Paragraph Type="Action"><Text>Ani bangun.</Text></Paragraph></Summary></SceneProperties>');
  });

  it('keeps an imported Summary (attributes, styles, unknown children) when only the colour or title changes', () => {
    const file = `<?xml version="1.0" encoding="UTF-8"?>
<FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Scene Heading"><SceneProperties Color="#FFFF00000000" Title="Lama"><Summary Kind="x"><Paragraph Type="Action" Alignment="Left"><Text Style="Bold">Ani</Text><Text> bangun.</Text></Paragraph><Note/></Summary></SceneProperties><Text>INT. A - PAGI</Text></Paragraph></Content></FinalDraft>`;
    const { script: sc } = parseFdx(file);
    expect(sc.paragraphs[0].card).toEqual({ title: 'Lama', color: '#ff0000', summary: 'Ani bangun.' });
    const recolored = { ...sc, paragraphs: [{ ...sc.paragraphs[0], card: { ...sc.paragraphs[0].card, color: '#3f6fd1', edited: true } }] };
    const out = serializeFdx(recolored);
    expect(out).toContain('<Summary Kind="x"><Paragraph Type="Action" Alignment="Left"><Text Style="Bold">Ani</Text><Text> bangun.</Text></Paragraph><Note/></Summary>');
    expect(out).toContain('Color="#3F3F6F6FD1D1"');
    expect(out).toContain('Title="Lama"');
    // Untouched colour keeps its spelling.
    const retitled = { ...sc, paragraphs: [{ ...sc.paragraphs[0], card: { ...sc.paragraphs[0].card, title: 'Baru', edited: true } }] };
    expect(serializeFdx(retitled)).toContain('<SceneProperties Color="#FFFF00000000" Title="Baru">');
  });
});
