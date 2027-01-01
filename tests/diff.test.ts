import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { docToParagraphs, scriptToDoc } from '../src/editor/schema';
import { insertOld, removeAdded, restoreText } from '../src/editor/restore';
import { diffScripts, diffWords, likeness, matchLists, summarize } from '../src/model/diff';
import { makeParagraph, paragraphText, type ElementType, type Paragraph } from '../src/model/types';

const P = (t: ElementType, s: string): Paragraph => makeParagraph(t, s);
const text = (ps: Paragraph[]) => ps.map((p) => `${p.type}:${paragraphText(p)}`);
/** Applying the changes to the old version must give the new one, and the other way round. */
function check(a: Paragraph[], b: Paragraph[]) {
  const c = diffScripts(a, b);
  expect(c.filter((x) => x.a !== undefined).map((x) => x.a)).toEqual(a.map((_, i) => i));
  expect(c.filter((x) => x.b !== undefined).map((x) => x.b)).toEqual(b.map((_, i) => i));
  for (const x of c) {
    if (x.k === 'same') expect(text([a[x.a!]])).toEqual(text([b[x.b!]]));
    if (x.k === 'mod') {
      expect(x.words!.filter((w) => w.k !== 'add').map((w) => w.text).join('')).toBe(paragraphText(a[x.a!]));
      expect(x.words!.filter((w) => w.k !== 'del').map((w) => w.text).join('')).toBe(paragraphText(b[x.b!]));
    }
  }
  return c;
}

const A = [P('scene', 'INT. RUMAH - MALAM'), P('action', 'Ratih duduk di kursi tua, menatap jendela.'), P('character', 'RATIH'), P('dialogue', 'Siapa di sana?'), P('scene', 'EXT. JALAN - PAGI'), P('action', 'Jalanan kosong dan basah oleh hujan.'), P('character', 'RATIH'), P('dialogue', 'Tunggu!')];

describe('comparing two versions', () => {
  it('nothing changed', () => expect(check(A, A.map((p) => ({ ...p, id: 'x' }))).every((c) => c.k === 'same')).toBe(true));

  it('words changed inside a paragraph are shown as words', () => {
    const b = [...A];
    b[1] = P('action', 'Ratih berdiri di dekat kursi tua, menatap pintu.');
    const c = check(A, b);
    expect(c.filter((x) => x.k !== 'same')).toHaveLength(1);
    expect(c[1]).toMatchObject({ k: 'mod', a: 1, b: 1 });
    expect(diffWords('satu dua tiga', 'satu empat tiga')).toEqual([{ k: 'same', text: 'satu ' }, { k: 'del', text: 'dua' }, { k: 'add', text: 'empat' }, { k: 'same', text: ' tiga' }]);
  });

  it('a moved scene is moved, not deleted and written again', () => {
    const b = [...A.slice(4), ...A.slice(0, 4)];
    const c = check(A, b);
    const s = summarize(c, A, b);
    expect(s.words).toBe(0);
    expect(s.moved).toBeGreaterThanOrEqual(2);
    expect(c.filter((x) => x.k === 'del' && !x.moved && !/RATIH/.test(paragraphText(A[x.a!])))).toEqual([]);
  });

  it('an element change counts; only other spaces do not', () => {
    const b = [...A];
    b[1] = { ...b[1], type: 'general' };
    b[3] = P('dialogue', 'Siapa  di sana? ');
    expect(diffScripts(A, b).filter((x) => x.k !== 'same')).toMatchObject([{ k: 'mod', a: 1, b: 1, words: [{ k: 'same' }] }]);
  });

  it('500 random edits: the result always rebuilds both versions', () => {
    let seed = 7;
    const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const words = 'ratih budi hujan malam jalan kursi pintu tua lari diam'.split(' ');
    const rnd = () => P((['scene', 'action', 'character', 'dialogue'] as const)[r(4)], Array.from({ length: 1 + r(7) }, () => words[r(words.length)]).join(' '));
    for (let n = 0; n < 500; n++) {
      const a = Array.from({ length: r(14) }, rnd);
      const b = [...a];
      for (let k = r(5); k > 0; k--) {
        const at = r(b.length + 1);
        const what = r(3);
        if (what === 0) b.splice(at, 0, rnd());
        else if (what === 1) b.splice(at, 1);
        else if (b[at]) b.splice(r(b.length), 0, ...b.splice(at, 1));
      }
      check(a, b);
    }
  });

  it('matching stays in order and is quick on 6,000 paragraphs', () => {
    const big = Array.from({ length: 6000 }, (_, i) => P(i % 3 ? 'dialogue' : 'action', `baris ${i % 50 ? i : 'sama'} kata`));
    const other = big.filter((_, i) => i % 7 !== 3).map((p, i) => (i % 11 ? p : P(p.type, `${paragraphText(p)} baru`)));
    const t = performance.now();
    check(big, other);
    expect(performance.now() - t).toBeLessThan(1500);
    const m = matchLists(['a', 'b', 'c'], ['c', 'a', 'b']);
    expect(m).toEqual([[0, 1], [1, 2]]);
  });
});

describe('a line rewritten, or another line', () => {
  const talk = (...l: [string, string][]) => l.flatMap(([who, t]) => [P('character', who), P('dialogue', t)]);
  const mods = (a: Paragraph[], b: Paragraph[]) => check(a, b).filter((x) => x.k === 'mod').map((x) => `${paragraphText(a[x.a!])} > ${paragraphText(b[x.b!])}`);

  it('likeness: small words say little, word forms count as one', () => {
    expect(likeness('I know.', 'I lied.')).toBeLessThan(0.4);
    expect(likeness('Not now', 'Not yet')).toBeLessThan(0.4);
    expect(likeness('No', 'No way')).toBeLessThan(0.6);
    expect(likeness('Wait.', 'Waiting...')).toBeGreaterThan(0.6);
    expect(likeness('Tunggu!', 'Tunggulah!')).toBeGreaterThan(0.6);
    expect(likeness('He opens the door.', 'She opens the gate.')).toBeGreaterThan(0.35);
    expect(likeness('', 'x')).toBe(0);
  });

  it('a short line in the same speech was rewritten; the same words elsewhere are another line', () => {
    expect(mods(talk(['RATIH', 'Not now.']), talk(['RATIH', 'Not yet.']))).toEqual(['Not now. > Not yet.']);
    expect(mods(talk(['RATIH', 'Aku tahu.'], ['BUDI', 'Baik sekali.']), talk(['RATIH', 'Aku pergi.'], ['BUDI', 'Baik sekali.']))).toEqual(['Aku tahu. > Aku pergi.']);
    // Ratih's line went out, Budi got one: nobody rewrote anything.
    const a = [P('action', 'Hujan turun di luar jendela.'), ...talk(['RATIH', 'Not now.'])];
    const b = [P('action', 'Hujan turun di luar jendela.'), ...talk(['BUDI', 'Not yet.'])];
    expect(mods(a, b).filter((m) => /Not/.test(m))).toEqual([]);
  });

  it('two words do not become a long line because of "he"', () => {
    expect(mods([P('action', 'He runs.')], [P('action', 'He walks across the room and locks the door.')])).toEqual([]);
  });

  it('of two candidates the better one, also when it comes second', () => {
    const a = [P('action', 'Ratih membuka pintu kayu yang berat itu perlahan.')];
    const b = [P('action', 'Budi membuka jendela kayu yang besar itu keras.'), P('action', 'Ratih membuka pintu kayu yang berat itu pelan.')];
    expect(mods(a, b)).toEqual([`${paragraphText(a[0])} > ${paragraphText(b[1])}`]);
  });

  it('the same short line twice, one taken out: the other is untouched', () => {
    const a = talk(['RATIH', 'Ya.'], ['BUDI', 'Ya.'], ['RATIH', 'Ya.']);
    const b = talk(['RATIH', 'Ya.'], ['RATIH', 'Ya.']);
    const c = check(a, b);
    expect(c.filter((x) => x.k === 'same')).toHaveLength(4);
    expect(c.filter((x) => x.k !== 'same').every((x) => x.k === 'del')).toBe(true);
  });

  it('a stretch of thousands written anew does not hang', () => {
    const w = (n: number, s: string) => Array.from({ length: n }, (_, i) => P('action', `${s}${i} ${s}${i * 7} sama persis di sini ${s}${i * 3}`));
    const t = performance.now();
    check(w(1500, 'a'), w(1500, 'b'));
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('putting one change back', () => {
  const open = (ps: Paragraph[]) => EditorState.create({ doc: scriptToDoc({ title: '', paragraphs: ps }) });
  it('changed, removed and added paragraphs', () => {
    const now = [A[0], { ...P('general', 'Lain.'), id: 'n1', card: { title: 'x' } }, A[2], P('action', 'Baru.')];
    const st = open(now);
    const r1 = docToParagraphs(restoreText(st, 'n1', A[1])!.doc);
    expect(r1[1]).toMatchObject({ id: 'n1', type: 'action', card: { title: 'x' } });
    expect(paragraphText(r1[1])).toBe(paragraphText(A[1]));
    const back = insertOld(st, A[3], A[2].id)!;
    expect(docToParagraphs(back.tr.doc)[3]).toMatchObject({ id: A[3].id, type: 'dialogue' });
    expect(docToParagraphs(insertOld(st, A[0], null)!.tr.doc)[0].id).not.toBe(A[0].id); // that id is taken
    expect(docToParagraphs(removeAdded(st, now[3].id)!.doc)).toHaveLength(3);
    expect(removeAdded(open([A[0]]), A[0].id)).toBeNull();
    expect(restoreText(st, 'tidak ada', A[1])).toBeNull();
  });
});
