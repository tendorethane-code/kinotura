// Breakdown, schedule, day out of days, warnings, calendar and the sun.

import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { addTag, autoPlan, breakdownCsv, calendarIcs, castList, dayOutOfDays, dayViews, dropTag, editTag, fixCast, markSeen, moveScenes, patchDay, placeRows, sceneRows, scenesNaming, sentSheet, setInScene, sharedPlan, spreadDates, unplanned, type SceneRow } from '../src/model/production';
import { sunOf, sunTimes } from '../src/model/sun';
import { makeParagraph, type ElementType, type Paragraph, type Production } from '../src/model/types';

const P = (type: ElementType, text: string, id?: string): Paragraph => ({ ...makeParagraph(type, text), ...(id ? { id } : {}) });
const talk = (...names: string[]) => names.flatMap((n) => [P('character', n), P('dialogue', 'Halo.')]);
const list = [
  P('scene', 'INT. RUMAH RATIH - PAGI', 's1'), P('action', 'RATIH menuang kopi ke gelas retak. Foto BIMO di dinding.'), ...talk('RATIH'),
  P('scene', 'EXT. PASAR - SIANG', 's2'), P('action', 'Ramai.'), ...talk('RATIH', 'BIMO (O.S.)'),
  P('scene', 'INT. RUMAH RATIH - MALAM', 's3'), P('action', 'Gelas retak itu pecah.'), ...talk('BIMO', 'RATIH'),
  P('scene', 'EXT. HALAMAN - DINI HARI', 's4'), P('action', 'Sepi.'), ...talk('LINA'),
];
const rowsOf = (ps: Paragraph[], production: Production = {}) => sceneRows({ production }, ps, paginate(ps));

describe('breakdown', () => {
  it('reads the scenes', () => {
    const r = rowsOf(list);
    expect(r.map((x) => [x.io, x.set, x.light, x.cast.join(), x.maybe.join()])).toEqual([['INT', 'RUMAH RATIH', 'day', 'RATIH', 'BIMO'], ['EXT', 'PASAR', 'day', 'RATIH,BIMO', ''], ['INT', 'RUMAH RATIH', 'night', 'BIMO,RATIH', ''], ['EXT', 'HALAMAN', 'night', 'LINA', '']]);
  });
  it('things: one entry for all scenes, merged under one name, gone when in no scene', () => {
    let p = addTag({}, 'props', ' Gelas  retak ', ['s1']);
    p = addTag(p, 'props', 'gelas retak', ['s3', 's1']);
    expect(p.tags).toMatchObject([{ name: 'Gelas retak', scenes: ['s1', 's3'] }]);
    p = addTag(p, 'set', 'Meja', ['s1']);
    p = editTag(p, p.tags![1].id, { cat: 'props', name: 'GELAS RETAK' });
    expect(p.tags).toHaveLength(1);
    expect(rowsOf(list, p)[0].tags.map((t) => t.name)).toEqual(['Gelas retak']);
    p = dropTag(dropTag(p, p.tags![0].id, 's1'), p.tags![0].id, 's3');
    expect(p.tags).toEqual([]);
    expect(addTag({}, 'props', '  ', ['s1'])).toEqual({});
  });
  it('finds where else a thing is named, whole words only', () => {
    expect(scenesNaming('gelas retak', rowsOf(list), list)).toEqual(['s1', 's3']);
    expect(scenesNaming('gela', rowsOf(list), list)).toEqual([]);
    expect(scenesNaming('a.*', rowsOf(list), list)).toEqual([]);
  });
  it('people: in a scene without speaking, or only heard', () => {
    const base = rowsOf(list);
    let p = setInScene({}, base[0], ['RATIH'], 'bimo', true);
    p = setInScene(p, base[1], ['RATIH', 'BIMO'], 'BIMO', false);
    expect(rowsOf(list, p).map((r) => r.cast.join())).toEqual(['RATIH,BIMO', 'RATIH', 'BIMO,RATIH', 'LINA']);
    p = setInScene(p, base[1], ['RATIH', 'BIMO'], 'BIMO', true);
    p = setInScene(p, base[0], ['RATIH'], 'BIMO', false);
    expect(rowsOf(list, p).map((r) => r.cast.join())).toEqual(base.map((r) => r.cast.join()));
  });
  it('cast numbers stay once fixed, also for who left the script', () => {
    const p = fixCast({}, rowsOf(list));
    expect(castList(p, rowsOf(list, p)).map((c) => [c.no, c.name])).toEqual([[1, 'RATIH'], [2, 'BIMO'], [3, 'LINA']]);
    const less = [...list.filter((x) => !['s4'].includes(x.id)), ...talk('LINA', 'LINA', 'TONO')].filter((x) => x.runs[0]?.text !== 'RATIH');
    expect(castList(p, rowsOf(less, p)).map((c) => [c.no, c.name])).toEqual([[2, 'BIMO'], [3, 'LINA'], [4, 'TONO']]);
  });
  it('places, with day and night', () => {
    expect(placeRows({ places: { PASAR: { name: 'Pasar Baru' } } }, rowsOf(list)).map((x) => [x.set, x.place, x.scenes.length, x.int, x.ext, x.day, x.night])).toEqual([['RUMAH RATIH', '', 2, 2, 0, 1, 1], ['HALAMAN', '', 1, 0, 1, 0, 1], ['PASAR', 'Pasar Baru', 1, 0, 1, 1, 0]]);
  });
  it('CSV: no cell can become a formula', () => {
    const p = addTag({}, 'props', '=1+1', ['s1']);
    const t = breakdownCsv(p, rowsOf(list, p));
    expect(t.split('\r\n')[0]).toContain('Scene,INT/EXT,Set');
    expect(t).toContain(",'=1+1,");
  });
});

describe('schedule', () => {
  const big = (n: number): SceneRow[] => {
    let a = 3;
    const rnd = (k: number) => ((a = (Math.imul(a, 1103515245) + 12345) >>> 0), (a >>> 16) % k);
    return Array.from({ length: n }, (_, i) => ({ id: `x${i}`, para: i, number: String(i + 1), heading: '', io: rnd(2) ? 'INT' : 'EXT', set: `SET ${rnd(9)}`, time: '', light: (['day', 'night', ''] as const)[rnd(3)], page: '1', eighths: 1 + rnd(20), story: '', cast: [], maybe: [], tags: [], note: '', print: 'p' }));
  };
  it('a plan holds every scene once, keeps to the limit, and never goes from night back to day', () => {
    const rows = big(140);
    const by = new Map(rows.map((r) => [r.id, r]));
    const days = autoPlan({}, rows, 32);
    expect(days.flatMap((d) => d.scenes).sort()).toEqual(rows.map((r) => r.id).sort());
    for (const d of days) {
      const own = d.scenes.map((s) => by.get(s)!);
      expect(own.length === 1 || own.reduce((n, r) => n + r.eighths, 0) <= 32).toBe(true);
      const firstNight = own.findIndex((r) => r.light === 'night');
      expect(firstNight < 0 || own.slice(firstNight).every((r) => r.light !== 'day')).toBe(true);
    }
    // No more days than the pages need, by far: places are kept together, not scattered.
    expect(days.length).toBeLessThan((rows.reduce((n, r) => n + r.eighths, 0) / 32) * 1.8);
  });
  it('dates skip the days off, over the end of a month', () => {
    const d = spreadDates([1, 2, 3, 4].map((i) => ({ id: String(i), scenes: [] })), '2027-01-29', [0, 6]).map((x) => x.date);
    expect(d).toEqual(['2027-01-29', '2027-02-01', '2027-02-02', '2027-02-03']);
    expect(spreadDates([{ id: '1', scenes: [] }], '2027-01-29', [0, 1, 2, 3, 4, 5, 6])[0].date).toBe('2027-01-29');
  });
  const plan = (): Production => ({ days: [{ id: 'd1', date: '2027-01-05', scenes: [] }, { id: 'd2', date: '2027-01-06', scenes: [] }, { id: 'd3', date: '2027-01-07', scenes: [] }] });
  it('moving strips', () => {
    const rows = rowsOf(list);
    let p = moveScenes(plan(), ['s1', 's2', 's3'], 'd1', null, rows);
    p = moveScenes(p, ['s3'], 'd1', 's1', rows);
    expect(p.days![0].scenes).toEqual(['s3', 's1', 's2']);
    p = moveScenes(p, ['s1'], 'd2', null, rows);
    p = moveScenes(p, ['s1'], 'd2', 's1', rows);
    expect(p.days!.map((d) => d.scenes.join())).toEqual(['s3,s2', 's1', '']);
    expect(unplanned(p, rows).map((r) => r.id)).toEqual(['s4']);
    expect(unplanned(moveScenes(p, ['s1'], null, null, rows), rows).map((r) => r.id)).toEqual(['s1', 's4']);
  });
  it('day out of days', () => {
    const rows = rowsOf(list);
    let p = moveScenes(plan(), ['s2'], 'd1', null, rows);
    p = moveScenes(p, ['s4'], 'd2', null, rows);
    p = moveScenes(p, ['s3'], 'd3', null, rows);
    expect(dayOutOfDays(p, rows).map((r) => [r.name, r.marks.join('|'), r.work, r.hold])).toEqual([['RATIH', 'SW|H|WF', 2, 1], ['BIMO', 'SW|H|WF', 2, 1], ['LINA', '|SWF|', 1, 0]]);
  });
  it('three warnings: the script, the schedule, the call sheet', () => {
    let p = moveScenes(plan(), ['s1', 's2'], 'd1', null, rowsOf(list));
    p = patchDay(p, 'd1', { sheet: { call: '06:00' } });
    p = sharedPlan(sentSheet(p, dayViews(p, rowsOf(list, p))[0], 1), 1);
    const at = (ps = list, q = p) => dayViews(q, rowsOf(ps, q))[0];
    expect([at().changed, at().moved, at().stale]).toEqual([[], false, null]);
    const edited = list.map((x) => (x.runs[0]?.text === 'Ramai.' ? { ...x, runs: [{ text: 'Sepi.' }] } : x));
    expect([at(edited).changed, at(edited).moved, at(edited).stale]).toEqual([['s2'], false, { plan: false, script: true }]);
    const seen = markSeen(p, ['s2'], rowsOf(edited, p));
    expect(at(edited, seen).changed).toEqual([]);
    expect(at(edited, seen).stale).toEqual({ plan: false, script: true });
    const later = patchDay(p, 'd1', { date: '2027-01-09' });
    expect([at(list, later).moved, at(list, later).stale]).toEqual([true, { plan: true, script: false }]);
    const cut = list.slice(0, 4);
    expect(at(cut).gone).toBe(1);
    expect(at(cut).stale).toMatchObject({ script: true });
    // A time changed on the sheet after it went out.
    expect(at(list, patchDay(p, 'd1', { sheet: { ...p.days![0].sheet, call: '07:00' } })).stale).toEqual({ plan: true, script: false });
  });
  it('calendar', () => {
    let p = moveScenes(plan(), ['s1', 's2', 's3'], 'd1', null, rowsOf(list));
    p = patchDay(p, 'd1', { sheet: { call: '18:00', wrap: '04:00' } });
    const t = calendarIcs('Kopi, Hujan; 囍', p, rowsOf(list, p), new Date('2027-01-01T00:00:00Z'));
    expect(t).toContain('DTSTART:20270105T180000\r\nDTEND:20270106T040000');
    expect(t).toContain('DTSTART;VALUE=DATE:20270106\r\nDTEND;VALUE=DATE:20270107');
    expect(t).toContain('SUMMARY:Kopi\\, Hujan\\; 囍: hari syuting 1');
    for (const l of t.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

describe('the sun', () => {
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  // Times worked out with the Python package "astral".
  it.each([
    ['Jakarta', '2027-01-05', '05:43', '18:11'],
    ['Jakarta', '2027-06-21', '06:01', '17:47'],
    ['Jakarta', '2027-11-03', '05:26', '17:46'],
    ['Jayapura', '2027-01-05', '05:34', '17:50'],
    ['Jayapura', '2027-06-21', '05:39', '17:37'],
    ['Jayapura', '2027-11-03', '05:14', '17:26'],
    ['Banda Aceh', '2027-01-05', '06:49', '18:38'],
    ['Banda Aceh', '2027-06-21', '06:27', '18:53'],
    ['Banda Aceh', '2027-11-03', '06:24', '18:19'],
    ['Kupang', '2027-01-05', '05:29', '18:11'],
    ['Kupang', '2027-06-21', '06:01', '17:32'],
    ['Kupang', '2027-11-03', '05:14', '17:43'],
  ])('%s %s', (city, date, rise, set) => {
    const s = sunOf(city, date)!;
    expect(Math.abs(min(s.rise) - min(rise))).toBeLessThanOrEqual(2);
    expect(Math.abs(min(s.set) - min(set))).toBeLessThanOrEqual(2);
  });
  it('no sunrise in the polar night', () => {
    expect(sunTimes(75, 20, 1, '2027-01-01')).toBeNull();
    expect(sunOf('Kota Entah', '2027-01-01')).toBeNull();
  });
});
