// Beat Board: beats in columns by act (Story Map), dragged into order, tied to scenes, sent to the script.

import { confirmDialog, choiceDialog, promptDialog } from './ask';
import { CARD_COLORS } from './cards';
import { dragSort } from './dragsort';
import { insertScene } from './editor/scenes';
import { placeParts } from './editor/story';
import { NOT_TYPED } from './editor/typed';
import { icon } from './icons';
import { addBeat, beatColumns, beatLength, beatsFromScenes, beatsInOrder, moveBeat, patchBeat, placeByScenes, removeBeat, sceneSlot, type BeatColumn } from './model/beats';
import { PART_COLORS, buildStoryMap, startRange, type StoryMap } from './model/structure';
import { newId, type Beat, type Plot } from './model/types';
import { pickScenes } from './scenepick';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { autosize, esc, hex, pages, stepper, swatches } from './ui';

/** How the board is shown, remembered on this device: columns or one list; whole beats or titles only. */
interface BoardView {
  mode: 'board' | 'list';
  small: boolean;
}
const VIEW_KEY = 'kinotura:beat-view';
function readView(): BoardView {
  const first: BoardView = { mode: matchMedia('(max-width: 640px)').matches ? 'list' : 'board', small: false };
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? '{}') as Partial<BoardView>;
    return { mode: v.mode === 'board' || v.mode === 'list' ? v.mode : first.mode, small: v.small === true };
  } catch {
    return first;
  }
}

export function initBeats(host: AppHost & { openStory(): void }): Screen & { openAt(id: string): void } {
  let menuFor = '';
  let focusNew = '';
  let showBeat = '';
  /** Plot line shown alone (Plot.id), '' = all. */
  let only = '';
  let look = readView();

  const beats = (): Beat[] => host.script()?.beats ?? [];
  const structure = () => host.script()?.structure;
  const plots = (): Plot[] => host.script()?.plots ?? [];
  const store = (b: Beat[]) => host.patch({ beats: b.length ? b : undefined });
  const measure = (): StoryMap | undefined => {
    const l = host.layout();
    return l && buildStoryMap(structure(), host.paragraphs(), l, host.print());
  };

  const screen = makeSheet('beats', host, (s) => {
    const { body, pending } = s;
    const change = (b: Beat[]) => {
      store(b);
      s.draw();
    };

    const plotOf = (b: Beat) => plots().find((p) => p.id === b.plot);
    const beatCard = (b: Beat, m: StoryMap): string => {
      const { scenes, length } = beatLength(b, m);
      const color = hex(b.color);
      const where = scenes.length === 0 ? '' : scenes.length === 1 ? `Scene ${scenes[0].number}` : `Scene ${scenes[0].number}–${scenes[scenes.length - 1].number} (${scenes.length})`;
      return `<article class="beat${scenes.length ? ' written' : ''}" data-id="${esc(b.id)}" ${color ? `style="--card:${color}"` : ''}>
        <header>
          <button type="button" class="card-drag" aria-label="Seret beat" title="Seret untuk memindahkan">${icon('drag')}</button>
          <input class="beat-title" value="${esc(b.title)}" maxlength="120" placeholder="Apa yang terjadi?" aria-label="Judul beat" />
          <button type="button" class="ib" data-do="menu" aria-expanded="${menuFor === b.id}" aria-label="Pilihan beat">${icon('more')}</button>
        </header>
        <textarea class="beat-text" rows="1" placeholder="Detail, emosi, alasan…" aria-label="Isi beat">${esc(b.text ?? '')}</textarea>
        ${plotOf(b) ? `<span class="beat-plot" style="--c:${hex(plotOf(b)!.color) ?? 'var(--muted)'}">${esc(plotOf(b)!.name)}</span>` : ''}
        <footer>${
          scenes.length
            ? `<button type="button" class="beat-link" data-do="jump">${icon('scene')}<span>${esc(where)}</span></button><span>${pages(length)}${b.pages ? ` dari ${b.pages}` : ''}</span>`
            : `<button type="button" class="beat-link" data-do="link">${icon('plus')}<span>Hubungkan scene</span></button>${b.pages ? `<span>rencana ${b.pages} hal.</span>` : ''}`
        }</footer>
        ${
          menuFor === b.id
            ? `<div class="st-menu">
                <div class="st-line"><span>Warna</span>${swatches(CARD_COLORS.map((c) => c.color), b.color, true)}</div>
                <div class="st-line plot-line"><span>Jalur cerita</span><span class="plot-pick">${plots().map((p) => `<button type="button" data-plot="${esc(p.id)}" aria-pressed="${b.plot === p.id}" style="--c:${hex(p.color) ?? 'var(--muted)'}">${esc(p.name)}</button>`).join('')}<button type="button" data-do="plot-new">${icon('plus')} Jalur baru</button></span></div>
                <div class="st-line"><span>Rencana halaman</span>${stepper('pages', b.pages, 'rencana halaman')}</div>
                <div class="st-acts">
                  <button type="button" class="pill" data-do="up">${icon('up')} Naik</button>
                  <button type="button" class="pill" data-do="down">${icon('down')} Turun</button>
                  ${structure()?.parts.length ? '<button type="button" class="pill" data-do="part">Pindah ke…</button>' : ''}
                  <button type="button" class="pill" data-do="link">Pilih scene</button>
                  ${scenes.length ? '' : '<button type="button" class="pill" data-do="write">Jadikan scene baru</button>'}
                  <button type="button" class="pill danger" data-do="remove">Hapus</button>
                </div>
              </div>`
            : ''
        }
      </article>`;
    };

    const column = (c: BeatColumn, m: StoryMap): string => {
      const all = c.groups.flatMap((g) => g.beats);
      const part = m.parts.find((p) => p.part.id === c.id);
      const planned = all.reduce((n, b) => n + (b.pages ?? 0), 0);
      const done = all.filter((b) => beatLength(b, m).scenes.length).length;
      const facts = [all.length ? `${done} dari ${all.length} sudah ditulis` : '', planned ? `rencana ${planned}${part?.target ? ` dari ${part.target}` : ''} hal.` : part?.target ? `target ${part.target} hal.` : ''].filter(Boolean).join(' · ');
      return `<section class="beat-col" style="--c:${hex(c.color) ?? 'var(--muted)'}">
        <div class="beat-col-head"><b>${esc(c.title)}</b><small>${facts || 'Kosong'}</small></div>
        ${c.groups
          .map(
            (g) => `<div class="beat-group" data-group="${esc(g.id)}">
              ${g.level === 'seq' ? `<h4>${esc(g.title)}</h4>` : ''}
              ${g.beats.map((b) => beatCard(b, m)).join('')}
            </div><button type="button" class="beat-add" data-add="${esc(g.id)}">${icon('plus')} Beat</button>`,
          )
          .join('')}
      </section>`;
    };

    const render = () => {
      const m = measure();
      if (!m) return;
      const list = beats();
      const covered = new Set(list.flatMap((b) => b.scenes ?? []));
      const open = m.scenes.filter((x) => !covered.has(x.id)).length;
      if (!list.length) {
        body.innerHTML = `<div class="st-start">
          <h3>Susun cerita sebelum menulisnya</h3>
          <p class="note">Satu beat adalah satu kejadian penting. Tulis dulu kejadiannya, atur urutannya, lalu ubah jadi scene saat sudah siap. Beat hanya tersimpan di Kinotura, tidak masuk ke file .fdx.</p>
          <div class="beat-start">
            <button type="button" data-do="first"><b>Mulai dari beat kosong</b><small>Cocok untuk cerita yang belum ditulis</small></button>
            ${m.scenes.length ? `<button type="button" data-do="import"><b>Ambil dari naskah</b><small>${m.scenes.length} scene menjadi beat, memakai judul dan ringkasan Cards</small></button>` : ''}
            ${structure()?.parts.length ? '' : '<button type="button" data-do="story"><b>Bagi dulu ke dalam Act</b><small>Buka Story Map, beat lalu tersusun per Act</small></button>'}
          </div>
        </div>`;
        return;
      }
      if (only && !plots().some((p) => p.id === only)) only = '';
      const cols = beatColumns(only ? list.filter((b) => b.plot === only) : list, structure());
      // Nothing loose and acts exist: that column would only take room.
      const shown = cols.filter((c) => c.id || cols.length === 1 || c.groups[0].beats.length);
      const sortable = placeByScenes(list, structure(), m).filter((b, k) => b !== list[k]).length;
      const opt = (set: string, on: boolean, label: string) => `<button type="button" role="radio" data-look="${set}" aria-checked="${on}">${label}</button>`;
      body.innerHTML = `<div class="beat-look">
          <div class="seg" role="radiogroup" aria-label="Susunan">${opt('board', look.mode === 'board', 'Papan')}${opt('list', look.mode === 'list', 'Daftar')}</div>
          <div class="seg" role="radiogroup" aria-label="Isi beat">${opt('full', !look.small, 'Lengkap')}${opt('small', look.small, 'Ringkas')}</div>
          ${plots().length ? `<div class="plot-pick" role="group" aria-label="Jalur cerita"><button type="button" data-only="" aria-pressed="${!only}">Semua jalur</button>${plots().map((p) => `<button type="button" data-only="${esc(p.id)}" aria-pressed="${only === p.id}" style="--c:${hex(p.color) ?? 'var(--muted)'}">${esc(p.name)}</button>`).join('')}${only ? `<button type="button" class="ib" data-do="plot-name" aria-label="Ganti nama jalur" title="Ganti nama jalur">${icon('pad')}</button><button type="button" class="ib" data-do="plot-drop" aria-label="Hapus jalur" title="Hapus jalur">${icon('trash')}</button>` : ''}</div>` : ''}
        </div>
        <div class="beat-board ${look.mode}${look.small ? ' small' : ''}" style="--n:${shown.length}">${shown.map((c) => column(c, m)).join('')}</div>
        <div class="st-foot">
          ${sortable ? `<button type="button" class="pill" data-do="place">${icon('story')} Tempatkan ${sortable} beat ke Act scene-nya</button>` : ''}
          ${open && m.scenes.length ? `<button type="button" class="pill" data-do="import">${icon('plus')} ${open} scene belum punya beat, ambil dari naskah</button>` : ''}
          ${structure()?.parts.length ? '' : '<button type="button" class="pill" data-do="story">Bagi ke dalam Act lewat Story Map</button>'}
        </div>`;
      autosize(...body.querySelectorAll<HTMLTextAreaElement>('.beat-text'));
      if (focusNew) {
        const t = body.querySelector<HTMLInputElement>(`[data-id="${CSS.escape(focusNew)}"] .beat-title`);
        focusNew = '';
        t?.focus();
        t?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };

    // ---------- typing ----------
    body.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | HTMLTextAreaElement;
      const id = t.closest<HTMLElement>('.beat')?.dataset.id;
      if (!id) return;
      if (t.matches('.beat-text')) autosize(t as HTMLTextAreaElement);
      if (t.matches('.beat-title')) pending.schedule(`t:${id}`, () => store(patchBeat(beats(), id, { title: t.value })));
      if (t.matches('.beat-text')) pending.schedule(`x:${id}`, () => store(patchBeat(beats(), id, { text: t.value })));
      if (t.matches('[name="pages"]')) pending.schedule(`p:${id}`, () => store(patchBeat(beats(), id, { pages: Number(t.value.replace(/\D/g, '')) || undefined })));
    });
    body.addEventListener('change', () => {
      pending.flush();
      s.drawSoon();
    });
    // Enter in a title goes on to the details; a phone's "next" key does the same.
    body.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || !(e.target as HTMLElement).matches('.beat-title')) return;
      e.preventDefault();
      (e.target as HTMLElement).closest('.beat')!.querySelector<HTMLElement>('.beat-text')!.focus();
    });

    // ---------- actions ----------
    const writeScene = (b: Beat) => {
      const view = host.view();
      const m = measure();
      if (!view || !m) return;
      const heading = (b.title || 'SCENE BARU').toUpperCase();
      const { tr, id, para } = insertScene(view.state, sceneSlot(b, beats(), structure(), m), heading, { title: b.title || undefined, summary: b.text, color: b.color, edited: true });
      view.dispatch(tr.setMeta(NOT_TYPED, true));
      store(patchBeat(beats(), b.id, { scenes: [id] }));
      // The first scene of an act or sequence that had none: it starts here, if that keeps the parts in order.
      const now = measure();
      const k = now?.parts.findIndex((p) => p.part.id === b.part) ?? -1;
      if (now && k >= 0 && now.parts[k].scene < 0) {
        const [from, to] = startRange(now, k);
        const at = now.scenes.findIndex((x) => x.id === id);
        const mark = at >= from && at <= to ? placeParts(view.state, [{ level: now.parts[k].part.level, part: now.parts[k].part.id, scene: id }]) : null;
        if (mark) view.dispatch(mark);
      }
      s.close();
      host.jump(para);
      host.say('Scene baru dibuat dari beat ini. Ganti scene heading-nya dengan lokasi dan waktu.', 5000);
    };

    body.addEventListener('click', async (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!btn) return;
      pending.flush();
      const id = btn.closest<HTMLElement>('.beat')?.dataset.id ?? '';
      const list = beats();
      const b = list.find((x) => x.id === id);
      if (btn.dataset.look) {
        const v = btn.dataset.look;
        look = v === 'board' || v === 'list' ? { ...look, mode: v } : { ...look, small: v === 'small' };
        localStorage.setItem(VIEW_KEY, JSON.stringify(look));
        s.draw();
        return body.querySelector<HTMLElement>(`[data-look="${v}"]`)?.focus({ preventScroll: true });
      }
      if (btn.dataset.add !== undefined) {
        const r = addBeat(list, btn.dataset.add, only ? { plot: only } : {});
        focusNew = r.beat.id;
        return change(r.beats);
      }
      if (btn.dataset.by && b) {
        const now = b.pages ?? 0;
        return change(patchBeat(list, id, { pages: Math.min(99, Math.max(0, now + Number(btn.dataset.by))) || undefined }));
      }
      if (btn.dataset.only !== undefined) {
        only = btn.dataset.only;
        s.draw();
        return body.querySelector<HTMLElement>(`[data-only="${CSS.escape(only)}"]`)?.focus({ preventScroll: true });
      }
      if (btn.dataset.plot && b) return change(patchBeat(list, id, { plot: b.plot === btn.dataset.plot ? undefined : btn.dataset.plot }));
      if (btn.dataset.color !== undefined && b) return change(patchBeat(list, id, { color: btn.dataset.color || undefined }));
      switch (btn.dataset.do) {
        case 'first': {
          const r = addBeat(list, structure()?.parts[0]?.id ?? '');
          focusNew = r.beat.id;
          return change(r.beats);
        }
        case 'plot-new': {
          const name = (await promptDialog({ title: 'Jalur cerita baru', message: 'Misalnya cerita utama, kisah cinta, atau masalah keluarga. Tiap jalur punya barisnya sendiri di garis struktur.', placeholder: 'Nama jalur', ok: 'Buat' }))?.trim().slice(0, 40);
          if (!name) return;
          const plot: Plot = { id: newId(), name, color: PART_COLORS[plots().length % PART_COLORS.length] };
          host.patch({ plots: [...plots(), plot], beats: id ? patchBeat(beats(), id, { plot: plot.id }) : beats() });
          return s.draw();
        }
        case 'plot-name': {
          const was = plots().find((p) => p.id === only);
          const name = was && (await promptDialog({ title: 'Ganti nama jalur', value: was.name, ok: 'Simpan' }))?.trim().slice(0, 40);
          if (!name) return;
          host.patch({ plots: plots().map((p) => (p.id === only ? { ...p, name } : p)) });
          return s.draw();
        }
        case 'plot-drop': {
          const was = plots().find((p) => p.id === only);
          if (!was || !(await confirmDialog({ title: `Hapus jalur “${was.name}”?`, message: 'Beat di dalamnya tidak dihapus, hanya tidak punya jalur lagi.', ok: 'Hapus jalur', danger: true }))) return;
          const rest = plots().filter((p) => p.id !== only);
          host.patch({ plots: rest.length ? rest : undefined, beats: beats().map((b) => { const { plot, ...x } = b; return plot === only ? x : b; }) });
          only = '';
          return s.draw();
        }
        case 'story':
          s.close();
          return host.openStory();
        case 'place': {
          const m = measure();
          return m && change(placeByScenes(list, structure(), m));
        }
        case 'import': {
          const m = measure();
          return m && change(beatsFromScenes(list, host.paragraphs(), m));
        }
      }
      if (!b) return;
      switch (btn.dataset.do) {
        case 'menu':
          menuFor = menuFor === id ? '' : id;
          s.draw();
          body.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] [data-do="menu"]`)?.focus({ preventScroll: true });
          return;
        case 'jump': {
          const m = measure();
          const first = m && beatLength(b, m).scenes[0];
          if (!first) return;
          s.close();
          return host.jump(first.para);
        }
        case 'link': {
          const m = measure();
          const got = m && (await pickScenes({ title: b.title || 'Scene untuk beat ini', note: 'Pilih satu atau beberapa scene yang menceritakan beat ini.', scenes: m.scenes, selected: b.scenes ?? [], multi: true }));
          if (got) change(patchBeat(beats(), id, { scenes: got.length ? got : undefined }));
          return;
        }
        case 'write':
          return writeScene(b);
        case 'up':
        case 'down': {
          const order = beatsInOrder(list, structure());
          const at = order.findIndex((x) => x.id === id);
          const to = order[at + (btn.dataset.do === 'up' ? -1 : 1)];
          if (!to) return;
          const mine = b.part ?? '';
          // At the edge of its group it goes on into the neighbouring one.
          if ((to.part ?? '') !== mine) return change(moveBeat(list, id, to.part ?? '', btn.dataset.do === 'up' ? null : to.id));
          const before = btn.dataset.do === 'up' ? to.id : (order.slice(at + 2).find((x) => (x.part ?? '') === mine)?.id ?? null);
          return change(moveBeat(list, id, mine, before));
        }
        case 'part': {
          const parts = structure()?.parts ?? [];
          const to = await choiceDialog({ title: 'Pindah ke…', choices: [...parts.map((p) => ({ id: p.id, label: p.title, hint: p.level === 'seq' ? 'Sequence' : 'Act', primary: p.id === b.part })), { id: '-', label: 'Belum ditempatkan', primary: !b.part }] });
          if (to) change(moveBeat(beats(), id, to === '-' ? '' : to, null));
          return;
        }
        case 'remove':
          if ((b.text || b.title) && !(await confirmDialog({ title: 'Hapus beat?', message: `“${b.title || b.text!.slice(0, 60)}” dihapus dari Beat Board. Scene di naskah tidak berubah.`, ok: 'Hapus', danger: true }))) return;
          return change(removeBeat(beats(), id));
      }
    });

    dragSort(body, {
      handle: '.card-drag',
      item: '.beat',
      group: '.beat-group',
      scroller: s.scroller,
      drop: (id, group, before) => {
        pending.flush();
        change(moveBeat(beats(), id, group, before));
      },
    });
    return {
      render,
      onOpen: () => {
        menuFor = showBeat;
        if (showBeat) only = '';
      },
    };
  });
  return {
    ...screen,
    openAt(id) {
      showBeat = id;
      screen.open();
      showBeat = '';
      document.querySelector(`#beats [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', inline: 'center' });
    },
  };
}
