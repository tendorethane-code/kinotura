// Kronologi: the days of the story. The same scenes as the audience sees them, or in the order they happened, with what
// does not fit together. Days come from the headings; a tap on a scene corrects them.

import { choiceDialog, confirmDialog, promptDialog } from './ask';
import { icon } from './icons';
import { buildStoryMap, type MapScene } from './model/structure';
import { NOW, addEra, dropEra, erasOf, groupDays, moveEra, renameEra, setSceneTime, timeScenes, type DayGroup, type TimedScene } from './model/timeline';
import { newId, type Timeline } from './model/types';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { esc, stepper, viewRect } from './ui';

const ORDER_KEY = 'kinotura:time-order';
const DAYTIME = ['Subuh', 'Pagi', 'Siang', 'Sore', 'Senja', 'Malam', 'Dini hari'];

export function initTimeline(host: AppHost & { openStory(): void }): Screen {
  let story = localStorage.getItem(ORDER_KEY) === 'story';
  let menuFor = '';

  return makeSheet('timeline', host, (s) => {
    const { body } = s;
    let scenes: MapScene[] = [];
    let list: TimedScene[] = [];
    let groups: DayGroup[] = [];
    let eras: { id: string; name: string }[] = [];

    const time = (): Timeline | undefined => host.script()?.timeline;
    const change = (t: Timeline | undefined) => {
      host.patch({ timeline: t });
      s.draw();
    };
    const eraName = (id: string) => eras.find((e) => e.id === id)?.name ?? 'Di luar waktu';
    const dayName = (x: { era: string; day: number }) => (!x.era ? 'Di luar waktu' : `Hari ${x.day}`);

    // ---------- the line of time ----------
    /** x = scene by scene as written, y = where it stands in the story. A straight climb is a story told in order. */
    const graph = (): string => {
      const steps = groupDays(list, true).filter((g) => g.era);
      if (steps.length < 2 || list.length < 3) return '';
      const w = Math.max(260, body.clientWidth - 2);
      const h = Math.min(190, Math.max(96, steps.length * 16 + 30));
      const row = new Map(steps.map((g, i) => [`${g.era} ${g.day}`, i]));
      const X = (i: number) => 12 + (i / Math.max(1, list.length - 1)) * (w - 24);
      const Y = (k: number) => h - 14 - (k / (steps.length - 1)) * (h - 32);
      const dots = list.map((x, i) => ({ i, x, k: row.get(`${x.era} ${x.day}`) })).filter((d): d is { i: number; x: TimedScene; k: number } => d.k !== undefined);
      const wide = (w - 24) / list.length;
      const bands = eras.length > 1 ? eras.flatMap((e) => { const ks = steps.flatMap((g, k) => (g.era === e.id ? [k] : [])); return ks.length ? [`<rect x="0" y="${(Y(ks[ks.length - 1]) - 8).toFixed(1)}" width="${w}" height="${(Y(ks[0]) - Y(ks[ks.length - 1]) + 16).toFixed(1)}" class="tl-band"/><text x="6" y="${(Y(ks[ks.length - 1]) + 4).toFixed(1)}">${esc(e.name.slice(0, 24))}</text>`] : []; }) : [];
      return `<div class="tl-graph" aria-hidden="true"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bands.join('')}<polyline points="${dots.map((d) => `${X(d.i).toFixed(1)},${Y(d.k).toFixed(1)}`).join(' ')}"/>${dots.filter((d) => wide >= 9 || d.x.issue).map((d) => `<circle cx="${X(d.i).toFixed(1)}" cy="${Y(d.k).toFixed(1)}" r="4" class="${d.x.issue ? 'bad' : ''}"/>`).join('')}<line class="tl-at" x1="0" x2="0" y1="0" y2="${h}" visibility="hidden"/></svg><p class="tl-hint"><span>Ke kanan: urutan scene di naskah. Ke atas: makin akhir di dalam cerita.</span></p></div>`;
    };
    const sceneAt = (e: PointerEvent): number => {
      const r = viewRect(body.querySelector('.tl-graph svg')!);
      // In the picture's own units: a larger app text scales it on the screen.
      const w = Number(body.querySelector('.tl-graph svg')!.getAttribute('width'));
      const x = ((e.clientX - r.left) / r.width) * w;
      return Math.min(list.length - 1, Math.max(0, Math.round(((x - 12) / (w - 24)) * (list.length - 1))));
    };
    const point = (k: number) => {
      const svg = body.querySelector<SVGSVGElement>('.tl-graph svg')!;
      const w = Number(svg.getAttribute('width'));
      const at = svg.querySelector('.tl-at')!;
      const x = String(12 + (k / Math.max(1, list.length - 1)) * (w - 24));
      at.setAttribute('x1', x);
      at.setAttribute('x2', x);
      at.setAttribute('visibility', 'visible');
      const t = list[k];
      body.querySelector('.tl-hint')!.innerHTML = `<b>Scene ${esc(scenes[k].number)}</b> <span>${esc([dayName(t), eras.length > 1 && t.era ? eraName(t.era) : '', scenes[k].heading].filter(Boolean).join(' · '))}</span>`;
    };
    body.addEventListener('pointermove', (e) => (e.target as HTMLElement).closest('.tl-graph svg') && point(sceneAt(e)));
    body.addEventListener('pointerdown', (e) => (e.target as HTMLElement).closest('.tl-graph svg') && point(sceneAt(e)));

    // ---------- the list ----------
    const row = (i: number): string => {
      const t = list[i];
      const m = scenes[i];
      const open = menuFor === t.id;
      const how = [t.rank >= 0 ? DAYTIME[t.rank] : '', t.set ? 'hari diatur sendiri' : ''].filter(Boolean).join(' · ');
      return `<li class="tl-s${open ? ' open' : ''}" data-id="${esc(t.id)}">
        <button type="button" class="tl-main" data-do="menu" aria-expanded="${open}"><span class="num">${esc(m.number)}</span><span class="tl-t"><b>${esc(m.heading || '(scene tanpa heading)')}</b><small>${esc([how, `hal. ${m.page}`].filter(Boolean).join(' · '))}</small>${t.issue ? `<em>${esc(t.issue)}</em>` : ''}</span>${icon('down')}</button>
        ${
          open
            ? `<div class="st-menu">
                ${t.era ? `<div class="st-line"><span>Hari ke-</span>${stepper('day', t.day, 'hari')}</div><p class="note">${t.set ? 'Scene sesudahnya melanjutkan hitungan dari sini.' : 'Dihitung dari scene heading. Ubah bila keliru, scene sesudahnya ikut menyesuaikan.'}</p>` : ''}
                <div class="st-line plot-line"><span>Masa</span><span class="plot-pick">${eras.map((e) => `<button type="button" data-era="${esc(e.id)}" aria-pressed="${t.era === e.id}">${esc(e.name)}</button>`).join('')}<button type="button" data-era="" aria-pressed="${!t.era}">Mimpi atau bayangan</button><button type="button" data-do="era-new">${icon('plus')} Masa baru</button></span></div>
                <div class="st-acts"><button type="button" class="pill" data-do="jump">Buka di naskah</button>${time()?.scenes?.[t.id] ? '<button type="button" class="pill" data-do="auto">Kembali otomatis</button>' : ''}</div>
              </div>`
            : ''
        }
      </li>`;
    };

    const render = () => {
      const l = host.layout();
      if (!l) return;
      const ps = host.paragraphs();
      scenes = buildStoryMap(undefined, ps, l, host.print()).scenes;
      list = timeScenes(ps, time());
      eras = erasOf(time(), list);
      groups = groupDays(list, story);
      const opt = (k: string, on: boolean, label: string) => `<button type="button" role="radio" data-see="${k}" aria-checked="${on}">${label}</button>`;
      const tabs = `<div class="seg tl-tabs" role="radiogroup" aria-label="Story Map atau kronologi">${opt('map', false, 'Peta')}${opt('time', true, 'Kronologi')}</div>`;
      if (!list.length) {
        body.innerHTML = `${tabs}<p class="note">Belum ada scene di naskah. Kronologi terisi sendiri dari scene heading begitu scene pertama ditulis.</p>`;
        return;
      }
      const days = new Set(list.filter((x) => x.era).map((x) => `${x.era} ${x.day}`)).size;
      const bad = list.filter((x) => x.issue).length;
      const used = eras.filter((e) => list.some((x) => x.era === e.id)).length;
      body.innerHTML = `${tabs}
        <div class="st-sum">
          <div><strong>${days}</strong><span>Hari di dalam cerita</span></div>
          <div><strong>${used}</strong><span>Masa</span></div>
          <div class="${bad ? 'warn' : ''}"><strong>${bad || 'Tidak ada'}</strong><span>${bad ? 'Yang tidak nyambung' : 'Yang janggal'}</span></div>
        </div>
        ${graph()}
        ${eras.length > 1 ? `<div class="tl-eras"><span class="note">Masa, dari yang paling awal:</span><span class="plot-pick">${eras.map((e) => `<button type="button" data-edit-era="${esc(e.id)}">${esc(e.name)} ${icon('more')}</button>`).join('')}</span></div>` : ''}
        <div class="seg" role="radiogroup" aria-label="Urutan">${opt('script', !story, 'Urutan naskah')}${opt('story', story, 'Urutan cerita')}</div>
        <div class="tl-list">${groups.map((g) => `<section><h3>${esc(dayName(g))}${eras.length > 1 && g.era ? `<small>${esc(eraName(g.era))}</small>` : ''}</h3><ol>${g.scenes.map(row).join('')}</ol></section>`).join('')}</div>`;
    };

    const newEra = async (forScene: string) => {
      const name = (await promptDialog({ title: 'Masa baru', message: 'Misalnya “1998, Ratih kecil” atau “Lima tahun kemudian”. Tiap masa menghitung harinya sendiri.', placeholder: 'Nama masa', ok: 'Lanjut' }))?.trim().slice(0, 40);
      if (!name) return;
      const where = await choiceDialog({ title: `Kapan “${name}” terjadi?`, choices: [{ id: 'before', label: 'Sebelum masa sekarang', hint: 'Kilas balik, masa lalu', primary: true }, { id: 'after', label: 'Sesudah masa sekarang', hint: 'Masa depan' }] });
      if (!where) return;
      const id = newId();
      change(setSceneTime(addEra(time(), list, { id, name }, where === 'before'), forScene, { era: id, day: undefined }));
    };
    const editEra = async (id: string) => {
      const at = eras.findIndex((e) => e.id === id);
      const e = eras[at];
      const pick = await choiceDialog({
        title: e.name,
        choices: [
          { id: 'name', label: 'Ganti nama' },
          ...(at > 0 ? [{ id: 'earlier' as const, label: 'Terjadi lebih awal', hint: `Sebelum “${eras[at - 1].name}”` }] : []),
          ...(at < eras.length - 1 ? [{ id: 'later' as const, label: 'Terjadi lebih akhir', hint: `Sesudah “${eras[at + 1].name}”` }] : []),
          ...(id === NOW ? [] : [{ id: 'drop' as const, label: 'Hapus masa ini', hint: 'Scene-nya kembali dihitung dari heading', danger: true }]),
        ],
      });
      if (pick === 'name') {
        const name = (await promptDialog({ title: 'Ganti nama masa', value: e.name, ok: 'Simpan' }))?.trim().slice(0, 40);
        if (name) change(renameEra(time(), list, id, name));
      } else if (pick === 'earlier' || pick === 'later') change(moveEra(time(), list, id, pick === 'earlier' ? -1 : 1));
      else if (pick === 'drop' && (await confirmDialog({ title: `Hapus “${e.name}”?`, message: 'Scene di naskah tidak berubah.', ok: 'Hapus', danger: true }))) change(dropEra(time(), id));
    };

    const setDay = (id: string, n: number) => change(setSceneTime(time(), id, { day: Math.min(99999, Math.max(1, n)) }));
    body.addEventListener('change', (e) => {
      const t = e.target as HTMLInputElement;
      const id = t.closest<HTMLElement>('.tl-s')?.dataset.id;
      const n = Number(t.value.replace(/\D/g, ''));
      if (t.name === 'day' && id && n) setDay(id, n);
    });
    body.addEventListener('keydown', (e) => e.key === 'Enter' && !e.isComposing && (e.target as HTMLElement).matches('input') && (e.target as HTMLElement).blur());
    body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      const see = b.dataset.see;
      if (see === 'map') {
        s.close();
        return host.openStory();
      }
      if (see === 'script' || see === 'story') {
        story = see === 'story';
        localStorage.setItem(ORDER_KEY, see);
        s.draw();
        return body.querySelector<HTMLElement>(`[data-see="${see}"]`)?.focus({ preventScroll: true });
      }
      if (b.dataset.editEra !== undefined) return void editEra(b.dataset.editEra);
      const id = b.closest<HTMLElement>('.tl-s')?.dataset.id;
      const k = list.findIndex((x) => x.id === id);
      if (!id || k < 0) return;
      const again = (sel: string) => body.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] ${sel}`)?.focus({ preventScroll: true });
      if (b.dataset.by) {
        setDay(id, list[k].day + Number(b.dataset.by));
        return again(`[data-by="${b.dataset.by}"]`);
      }
      if (b.dataset.era !== undefined) {
        change(setSceneTime(time(), id, { era: b.dataset.era, day: undefined }));
        return again(`[data-era="${CSS.escape(b.dataset.era)}"]`);
      }
      switch (b.dataset.do) {
        case 'menu':
          menuFor = menuFor === id ? '' : id;
          s.draw();
          return again('.tl-main');
        case 'jump':
          s.close();
          return host.jump(scenes[k].para);
        case 'auto':
          return change(setSceneTime(time(), id, { era: undefined, day: undefined }));
        case 'era-new':
          return void newEra(id);
      }
    });
    return { render, onOpen: () => (menuFor = '') };
  });
}
