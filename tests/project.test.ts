import { describe, expect, it } from 'vitest';
import { parseFdx } from '../src/fdx/fdx';
import { ProjectError, backupState, compareWithLocal, looksLikeProject, mergeEdits, parseProject, serializeProject } from '../src/project';
import type { Script } from '../src/model/types';
import type { StoredScript } from '../src/storage/db';

/** One of everything Script can hold. `Required` makes a field added later fail here until it is covered. */
const full: Required<Script> = {
  title: 'Jembatan',
  format: 'film',
  paragraphs: [
    { id: 'a1', type: 'scene', runs: [{ text: 'INT. RUMAH - MALAM' }], card: { title: 'Pulang', color: '#d9534f', edited: true }, story: { act: 'p1' }, extraAttrs: { Number: '12A' }, extraXml: ['<SceneProperties Length="1/8"/>'] },
    { id: 'a2', type: 'dialogue', runs: [{ text: 'Ya ', bold: true }, { text: '囍', extra: { Font: 'X' } }], revision: 2, dualGroup: 1, pages: [{ label: '2A' }, { label: '3', at: { from: 1, text: 'a', before: 'Y', after: ' ' } }], alts: { at: 1, list: [[{ text: 'Tidak' }], []] } },
    { id: 'a3', type: 'scene', runs: [{ text: 'OMITTED' }], omitted: [{ id: 'a3', type: 'scene', runs: [{ text: 'EXT. SUMUR' }] }, { id: 'a4', type: 'action', runs: [{ text: 'Air.' }] }] },
  ],
  titlePage: { fields: { title: 'JEMBATAN', author: 'A' }, edited: true },
  elementOverrides: { action: { left: 1.6 } },
  print: { pageSize: 'a4', header: 'x' },
  revisionMode: { active: true, set: 2 },
  contentTail: ['<x/>'],
  notes: [{ id: 'private', title: 'Catatan pribadi', text: 'rahasia', kind: 'private' }],
  structure: { parts: [{ id: 'p1', level: 'act', title: 'Act 1', target: 25, color: '#2f8fb5' }] },
  beats: [{ id: 'b1', title: 'Pulang', text: 'Dia pulang', part: 'p1', scenes: ['a1'], pages: 3, plot: 'pl' }],
  track: { at: 5, by: 'Ratih', base: [{ id: 'a1', type: 'scene', runs: [{ text: 'INT. LAMA' }] }], log: { a1: { by: 'Bimo', at: 9, of: 'x' } } },
  timeline: { eras: [{ id: 'now', name: 'Sekarang' }, { id: 'e2', name: '2030' }], scenes: { a1: { day: 3, era: 'e2' } } },
  production: {
    tags: [{ id: 't1', cat: 'props', name: 'Gelas', scenes: ['a1'] }],
    cast: { RATIH: { no: 1, actor: 'Sari', phone: '0800' } },
    places: { RUMAH: { name: 'Vila', address: 'Jl. A', parking: 'B', hospital: 'RS C' } },
    scenes: { a1: { note: 'hujan', add: ['BIMO'], drop: ['LINA'], seen: 'x1' } },
    days: [{ id: 'd1', date: '2027-01-05', scenes: ['a1'], note: 'n', sheet: { call: '06:00', wrap: '18:00', people: { RATIH: { pickup: '05:00', makeup: '05:30', set: '06:30' } }, depts: { Kamera: '05:30' }, place: { name: 'Basecamp' }, weather: 'cerah', city: 'Jakarta', sunrise: '05:40', sunset: '18:10', notes: 'bawa jas hujan', sent: { at: 7, plan: 'p', script: 's' } } }],
    off: [0],
    perDay: 32,
    crew: [{ id: 'k1', dept: 'Kamera', role: 'DoP', name: 'Adi', phone: '0811' }],
    company: 'Rumah Film',
    shared: { at: 9, plan: { d1: 'h' } },
  },
  mind: { cards: [{ id: 'm1', text: 'Ide\nkedua', x: -12, y: 40, look: 'title', color: '#3f6fd1', beat: 'b1', scene: 'a1', person: 'RATIH' }, { id: 'm2', text: '囍', x: 300, y: 0, look: 'note' }], lines: [{ id: 'l1', from: 'm1', to: 'm2', label: 'karena itu' }] },
  plots: [{ id: 'pl', name: 'Cerita utama', color: '#2f8fb5' }],
  people: { RATIH: { color: '#3f6fd8', voice: 'X', role: 'main', traits: ['keras'], want: 'pulang' } },
  setups: [{ id: 's1', title: 'Kunci', setup: 'a1' }],
  gone: { lama: 2 },
  healthOk: ['names:A|B'],
  scraps: [{ id: 'sc', at: 4, scene: 'INT. A', paragraphs: [{ id: 'sp', type: 'dialogue', runs: [{ text: 'dibuang' }] }] }],
  comments: [{ id: 'c1', para: 'a2', quote: 'Ya', text: 'kurang', role: 'producer', at: 5, replies: [{ id: 'r1', text: 'siap', at: 6 }] }],
  bookmarks: [{ id: 'm1', para: 'a1', label: 'cek' }],
  highlight: true,
  writing: { days: { '2027-01-01': { w: 320, m: 25 } }, goal: { unit: 'words', amount: 500 } },
  fdxShell: '<FinalDraft/>',
};
const rec: StoredScript = { id: 'r1', title: 'Jembatan', updatedAt: 1000, script: full, shares: [{ to: 'Budi', at: '2027-01-01', watermark: 'X', code: 'ABCD1234' }], folder: 'Film' };

describe('.kinotura project file', () => {
  it('gives back every field exactly, private notes and share history included', () => {
    expect(parseProject(serializeProject([{ ...rec, backup: { at: 1, updatedAt: 1 } }]))).toEqual([rec]);
  });

  it('is recognised by name or by content, and .fdx is not', () => {
    const text = serializeProject([rec]);
    expect(looksLikeProject('x.kinotura', text)).toBe(true);
    expect(looksLikeProject('x.kinotura.json', text)).toBe(true);
    expect(looksLikeProject('unduhan', text)).toBe(true);
    expect(looksLikeProject('x.fdx', '<?xml version="1.0"?><FinalDraft/>')).toBe(false);
  });

  it('refuses a cut-off file, another JSON and a newer version, with a message', () => {
    const text = serializeProject([rec]);
    for (const bad of [text.slice(0, -40), '{}', '[]', '{"kinotura":1,"scripts":[]}', '{"kinotura":1,"scripts":[{}]}', text.replace('"kinotura":1', '"kinotura":99')]) expect(() => parseProject(bad)).toThrow(ProjectError);
  });

  it('survives damaged or hostile contents', () => {
    const s = { ...full, format: 3, notes: 'x', structure: { parts: 'x' }, beats: [null, { id: 'b', scenes: 'x' }], people: { A: 1, B: { traits: { length: 1 } } }, print: [], writing: { days: { x: 1, '2027-01-01': { w: 'a' } }, goal: { unit: 'words' } }, paragraphs: [null, 5, { runs: 'x' }, { id: 'z', type: '__proto__', runs: [{ text: 'ok' }, null, { text: 4 }] }, { id: 'z', type: 'action', runs: [] }] };
    const [r] = parseProject(JSON.stringify({ kinotura: 1, scripts: [{ id: 'r', title: 'T', script: s }] }));
    expect(r.script.paragraphs).toHaveLength(2);
    expect(r.script.paragraphs[0]).toMatchObject({ type: 'general', runs: [{ text: 'ok' }] });
    expect(r.script.paragraphs[1].id).not.toBe('z');
    expect(r.script.notes).toBeUndefined();
    expect(r.script.structure).toBeUndefined();
    expect(r.script.print).toBeUndefined();
    expect(r.script.writing).toEqual({ days: {} });
    expect(r.script.beats).toEqual([{ id: 'b', title: '' }]);
    expect(r.script.people).toEqual({ B: {} });
  });

  it('keeps an imported .fdx whole on its way through the project file', () => {
    const fdx = parseFdx('<?xml version="1.0"?><FinalDraft DocumentType="Script" Version="5"><Content><Paragraph Type="Action" Foo="1"><Text Font="Z">Halo</Text><Unknown a="1"/></Paragraph></Content><Extra/></FinalDraft>', 'x').script;
    expect(parseProject(serializeProject([{ id: 'x', title: fdx.title, updatedAt: 1, script: fdx }]))[0].script).toEqual(JSON.parse(JSON.stringify(fdx)));
  });

  it('compares with the copy on this device', () => {
    expect(compareWithLocal(rec, undefined)).toBe('new');
    expect(compareWithLocal(rec, rec)).toBe('same');
    expect(compareWithLocal(rec, { ...rec, updatedAt: 999 })).toBe('file-newer');
    expect(compareWithLocal(rec, { ...rec, updatedAt: 1001 })).toBe('local-newer');
  });

  it('two devices: older, newer, or both changed, whatever their clocks say', () => {
    const at = (edits: Record<string, number>, updatedAt: number, title = 'x') => ({ ...rec, edits, updatedAt, script: { ...full, title } });
    const local = at({ hp: 4, ipad: 2 }, 50);
    expect(compareWithLocal(at({ hp: 4, ipad: 3 }, 10, 'y'), local)).toBe('file-newer'); // its clock runs behind
    expect(compareWithLocal(at({ hp: 3, ipad: 2 }, 99, 'y'), local)).toBe('local-newer'); // and ahead
    expect(compareWithLocal(at({ hp: 3, ipad: 3 }, 99, 'y'), local)).toBe('both');
    expect(compareWithLocal(at({ hp: 3, ipad: 3 }, 99), local)).toBe('same');
    expect(compareWithLocal(at({ hp: 4, ipad: 2 }, 50, 'y'), local)).toBe('differs');
    expect(compareWithLocal({ ...at({}, 99, 'y'), edits: undefined }, local)).toBe('file-newer'); // from before the counting
    expect(mergeEdits({ hp: 4, ipad: 2 }, { ipad: 3, laptop: 1 })).toEqual({ hp: 4, ipad: 3, laptop: 1 });
    const back = parseProject(serializeProject([{ ...local, by: { id: 'hp', name: 'HP Android' }, exports: { pdf: { at: 1, text: 'x' } } }]))[0];
    expect(back).toMatchObject({ edits: { hp: 4, ipad: 2 }, by: { id: 'hp', name: 'HP Android' } });
    expect(back.exports).toBeUndefined();
  });

  it('reminds only when work would really be lost', () => {
    const day = 24 * 3600 * 1000;
    expect(backupState({ updatedAt: 1 }, 2, day)).toBe('never');
    expect(backupState({ updatedAt: 1 }, 5, day)).toBe('due');
    expect(backupState({ updatedAt: 5, backup: { at: 5, updatedAt: 5 } }, 90, 400 * day)).toBe('fresh');
    expect(backupState({ updatedAt: 6, backup: { at: 5, updatedAt: 5 } }, 90, 2 * day)).toBe('changed');
    expect(backupState({ updatedAt: 6, backup: { at: 5, updatedAt: 5 } }, 90, 8 * day)).toBe('due');
  });
});
