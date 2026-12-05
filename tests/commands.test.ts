import { EditorState, TextSelection, type Command } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { autoDetect, enterCommand, setElement, tabCommand } from '../src/editor/commands';
import { docToParagraphs, schema, scriptToDoc } from '../src/editor/schema';
import { uniqueIdsPlugin } from '../src/editor/view';
import { makeParagraph, paragraphText, type ElementType } from '../src/model/types';

function stateWith(paras: [ElementType, string][]): EditorState {
  const doc = scriptToDoc({ title: 't', paragraphs: paras.map(([t, s]) => makeParagraph(t, s)) });
  const state = EditorState.create({ doc, schema });
  // Cursor at the end of the last paragraph.
  return state.apply(state.tr.setSelection(TextSelection.atEnd(state.doc)));
}

function run(state: EditorState, cmd: Command): EditorState {
  let next = state;
  cmd(state, (tr) => (next = state.apply(tr)));
  return next;
}

const types = (s: EditorState) => docToParagraphs(s.doc).map((p) => p.type);

describe('Enter', () => {
  it('follows the element after a character cue with dialogue', () => {
    const s = run(stateWith([['character', 'RAKA']]), enterCommand);
    expect(types(s)).toEqual(['character', 'dialogue']);
    expect(s.selection.$from.parent.attrs.type).toBe('dialogue');
  });

  it('turns an empty character line back into action', () => {
    const s = run(stateWith([['character', '']]), enterCommand);
    expect(types(s)).toEqual(['action']);
  });

  it('recognises an all-caps action line as a character cue', () => {
    const s = run(stateWith([['action', 'SARI (V.O.)']]), enterCommand);
    expect(types(s)).toEqual(['character', 'dialogue']);
  });

  it('recognises a scene heading on Enter even before autoDetect ran', () => {
    const s = run(stateWith([['action', 'INT. RUANG 4 - MALAM']]), enterCommand);
    expect(types(s)).toEqual(['scene', 'action']);
  });

  it('gives every new paragraph its own id', () => {
    const s = run(run(stateWith([['scene', 'INT. A - MALAM']]), enterCommand), enterCommand);
    const ids = docToParagraphs(s.doc).map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Tab and element buttons', () => {
  it('cycles action → character → transition', () => {
    let s = stateWith([['action', '']]);
    s = run(s, tabCommand());
    expect(types(s)).toEqual(['character']);
    s = run(s, tabCommand());
    expect(types(s)).toEqual(['transition']);
    s = run(s, tabCommand(true));
    expect(types(s)).toEqual(['character']);
  });

  it('puts the cursor inside () for a new parenthetical', () => {
    const s = run(stateWith([['dialogue', '']]), setElement('parenthetical'));
    expect(paragraphText(docToParagraphs(s.doc)[0])).toBe('()');
    expect(s.selection.$from.parentOffset).toBe(1);
  });
});

describe('autoDetect', () => {
  it('makes "INT. " and "EKST. " scene headings', () => {
    for (const t of ['INT. ', 'ext. ', 'EKST. ', 'INT./EXT. ']) {
      const s = stateWith([['action', t]]);
      const tr = autoDetect(s);
      expect(tr && types(s.apply(tr))).toEqual(['scene']);
    }
  });

  it('makes "POTONG KE:" a transition and leaves normal action alone', () => {
    const s = stateWith([['action', 'POTONG KE:']]);
    expect(types(s.apply(autoDetect(s)!))).toEqual(['transition']);
    expect(autoDetect(stateWith([['action', 'Internet mati lagi.']]))).toBeUndefined();
  });
});

describe('uniqueIdsPlugin', () => {
  it('gives pasted copies and id-less paragraphs their own id, keeping the original', () => {
    const doc = schema.node('doc', null, [
      schema.node('para', { type: 'scene', id: 'asli' }, schema.text('INT. A - MALAM')),
      schema.node('para', { type: 'scene', id: 'asli' }, schema.text('INT. A - MALAM')),
      schema.node('para', { type: 'action', id: '' }, schema.text('Tempel.')),
    ]);
    let s = EditorState.create({ doc, schema, plugins: [uniqueIdsPlugin()] });
    s = s.apply(s.tr.insertText('!', 2));
    const ids = docToParagraphs(s.doc).map((p) => p.id);
    expect(ids[0]).toBe('asli');
    expect(new Set(ids).size).toBe(3);
    expect(ids.every(Boolean)).toBe(true);
  });
});

describe('WriterDuet-style detection', () => {
  it('"BUDI:" + Enter becomes a cue without the colon, then dialogue', () => {
    const s = run(stateWith([['action', 'BUDI (V.O.):']]), enterCommand);
    expect(docToParagraphs(s.doc).map((p) => `${p.type}:${paragraphText(p)}`)).toEqual(['character:BUDI (V.O.)', 'dialogue:']);
    expect(s.selection.$from.parent.attrs.type).toBe('dialogue');
  });

  it('"(" at the start of a dialogue line becomes a parenthetical with the cursor inside', () => {
    const s0 = stateWith([['character', 'SARI'], ['dialogue', '(']]);
    const s = s0.apply(autoDetect(s0)!);
    expect(docToParagraphs(s.doc).map((p) => `${p.type}:${paragraphText(p)}`)).toEqual(['character:SARI', 'parenthetical:()']);
    expect(s.selection.$from.parentOffset).toBe(1);
  });

  it('leaves "(" alone in action that is not part of a speech', () => {
    expect(autoDetect(stateWith([['scene', 'INT. A - MALAM'], ['action', '(']]))).toBeUndefined();
  });
});

