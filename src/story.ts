// Story Map: the acts and sequences the writer planned, drawn on the same page scale as the script as written.
// A full sheet like Cards. Tapping or sliding over the map shows the scene at that spot.

import type { EditorView } from 'prosemirror-view';
import { confirmDialog } from './ask';
import { BackLayer } from './back';
import { clearParts, placeParts } from './editor/story';
import { icon } from './icons';
import type { Layout } from './layout/paginate';
import {
  PART_COLORS,
  TEMPLATES,
  addAct,
  addSequence,
  buildStoryMap,
  fromNewActs,
  fromTemplate,
  patchPart,
  removePart,
  removedWith,
  setTarget,
  setTotal,
  startRange,
  suggestedStart,
  type MapPart,
  type StoryMap,
} from './model/structure';
import type { FormatId, Paragraph, PrintSettings, StoryStructure } from './model/types';
import { PendingWrites } from './pending';
import { formatEighths } from './reports';

export interface StoryHost {
  view(): EditorView | undefined;
  paragraphs(): Paragraph[];
  layout(): Layout | undefined;
  print(): PrintSettings;
  format(): FormatId;
  structure(): StoryStructure | undefined;
  setStructure(s: StoryStructure | undefined): void;
  jump(para: number): void;
  say(msg: string): void;
  showDialog(d: HTMLDialogElement): void;
}

/** Usual length per format, only the value the length field starts with. */
const USUAL: Record<FormatId, number> = { film: 110, series: 50, sitkom: 35, teater: 90, radio: 30 };
const MAX_PAGES = 400;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const pages = (e: number) => `${formatEighths(e)} hal.`;
/** Card colours can come from an imported file: only a plain #rrggbb goes into the page. */
const hex = (c: string | undefined) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined);
const pct = (x: number) => `${Math.round(x * 1e4) / 100}%`;

/** − value + with the number itself editable; hold nothing, tap to step. */
function stepper(name: string, value: number | undefined, label: string, step = 1): string {
  return `<span class="stepper" data-step="${step}"><button type="button" data-by="-1" aria-label="Kurangi ${label}">−</button><input name="${name}" inputmode="numeric" maxlength="3" value="${value ?? ''}" placeholder="–" aria-label="${label}" /><button type="button" data-by="1" aria-label="Tambah ${label}">+</button></span>`;
}

/** "Sequence 12" → "12" where the map has no room; a name of one's own is cut off instead. */
const short = (t: string) => /^(?:act|sequence)\s+(\d+)$/i.exec(t)?.[1] ?? t;

/** How a part compares with its plan, in words. Unfinished parts are not called short. */
export function verdict(p: MapPart): { text: string; kind: 'ok' | 'over' | 'under' | 'open' } | null {
  if (p.scene < 0 || !p.target) return null;
  const diff = p.length - p.target * 8;
  // No verdict while the next part has no starting scene: its scenes are still counted here.
  if (p.holdsNext) return diff >= 0 ? null : { text: `Sisa ${pages(-diff)}`, kind: 'open' };
  // Within a page (or a tenth of a long part) is as planned: page counts are a guide, not a rule.
  const slack = Math.max(8, p.target * 0.8);
  if (Math.abs(diff) <= slack) return { text: 'Sesuai target', kind: 'ok' };
  if (diff > 0) return { text: `Lebih ${pages(diff)}`, kind: 'over' };
  return p.closed ? { text: `Kurang ${pages(-diff)}`, kind: 'under' } : { text: `Sisa ${pages(-diff)}`, kind: 'open' };
}

export function initStory(root: HTMLElement, host: StoryHost): { open(): void; close(): void; refresh(): void; flush(): void; isOpen(): boolean } {
  const body = root.querySelector<HTMLElement>('.story-body')!;
  const dlg = document.querySelector<HTMLDialogElement>('#dlg-scene')!;
  const pending = new PendingWrites();
  let map: StoryMap | undefined;
  /** Scene shown under the map (paragraph id, so it survives a new layout). */
  let picked = '';
  let menuFor = '';
  let length = 0;

  const measure = () => {
    const layout = host.layout();
    map = layout ? buildStoryMap(host.structure(), host.paragraphs(), layout, host.print()) : undefined;
    return map;
  };
  // Never redraw under a finger: the button being pressed would be replaced and the tap lost.
  let pressing = false;
  let waiting = false;
  let redrawTimer: number | undefined;
  const redrawSoon = () => {
    waiting = true;
    window.clearTimeout(redrawTimer);
    if (pressing) return;
    redrawTimer = window.setTimeout(() => {
      if (waiting && !root.hidden && !document.activeElement?.matches('.story-body input')) render();
    }, 120);
  };
  const lifted = () => {
    pressing = false;
    if (waiting) redrawSoon();
  };
  root.addEventListener('pointerdown', () => (pressing = true), true);
  window.addEventListener('pointerup', lifted, true);
  window.addEventListener('pointercancel', lifted, true);

  const set = (s: StoryStructure) => {
    host.setStructure(s.parts.length ? s : undefined);
    render();
  };

  // ---------- first use ----------
  const renderStart = (m: StoryMap) => {
    length ||= USUAL[host.format()];
    const acts = host.paragraphs().filter((p) => p.type === 'act').length;
    body.innerHTML = `
      <div class="st-start">
        <h3>Rencanakan bentuk cerita</h3>
        <p class="note">Bagi naskah menjadi Act dan Sequence, lalu lihat panjang yang sudah ditulis dibanding rencananya. Semua bisa diubah kapan saja dan hanya tersimpan di Kinotura, tidak masuk ke file .fdx.</p>
        <div class="st-len"><div><b>Target panjang naskah</b><small>${m.total ? `Saat ini ${pages(m.total)}` : 'Satu halaman kira-kira satu menit'}</small></div>${stepper('total', length, 'target halaman', 5)}</div>
        <div class="st-tpl">
          ${acts ? `<button type="button" data-tpl="script"><b>Ambil dari naskah</b><small>${acts} New Act yang sudah ditulis, tanpa target</small></button>` : ''}
          ${TEMPLATES.map((t) => {
            let n = 0;
            const bar = t.acts.map((a, i) => `<i style="flex:${a.weight};--c:${PART_COLORS[i]}">${Array.from({ length: a.seqs ?? 1 }, () => `<u data-n="${++n}"></u>`).join('')}</i>`).join('');
            return `<button type="button" data-tpl="${t.id}"><span class="st-prev">${bar}</span><b>${t.name}</b><small>${t.hint}</small></button>`;
          }).join('')}
        </div>
        <p class="note">Pembagian ini patokan umum, bukan aturan.</p>
      </div>`;
  };

  // ---------- the map ----------
  const renderMap = (m: StoryMap): string => {
    const span = Math.max(m.target, m.total / 8, 1);
    const acts = m.parts.filter((p) => p.part.level === 'act');
    const seqs = m.parts.filter((p) => p.part.level === 'seq');
    const colorOf = (k: number) => hex(m.parts[k]?.part.color) ?? 'var(--muted)';
    const box = (left: number, width: number, cls: string, color: string, text = '') =>
      `<span class="${cls}" style="left:${pct(left / span)};width:${pct(width / span)};--c:${color}">${text ? `<em>${esc(text)}</em><em class="short">${esc(short(text))}</em>` : ''}</span>`;
    const own = (p: MapPart) => hex(p.part.color) ?? 'var(--muted)';
    const actOf = (p: MapPart) => own(m.parts.slice(0, m.parts.indexOf(p)).reverse().find((x) => x.part.level === 'act') ?? p);
    const planned = (list: MapPart[], cls: string, color: (p: MapPart) => string) =>
      list.filter((p) => p.target && p.targetStart !== undefined).map((p) => box(p.targetStart!, p.target!, cls, color(p), p.part.title)).join('');
    const real = (list: MapPart[], cls: string, color: (p: MapPart) => string) =>
      list.filter((p) => p.scene >= 0).map((p) => box(p.start / 8, p.length / 8, cls, color(p), p.part.title)).join('');
    const every = span <= 40 ? 5 : span <= 80 ? 10 : 20;
    let ticks = '';
    for (let n = every; n < span; n += every) ticks += `<i style="left:${pct(n / span)}">${n}</i>`;
    return `
      <div class="st-map" role="slider" tabindex="0" aria-label="Scene di peta" aria-valuemin="1" aria-valuemax="${m.scenes.length}" aria-valuenow="0">
        <div class="st-ruler">${ticks}</div>
        ${m.target ? `<div class="st-row"><small>Target</small><div class="st-track">${planned(acts, 'st-act plan', own)}</div>${seqs.some((p) => p.target) ? `<div class="st-track thin">${planned(seqs, 'st-seq plan', actOf)}</div>` : ''}</div>` : ''}
        <div class="st-row"><small>Naskah</small>
          <div class="st-track">${m.before.length && acts.some((p) => p.scene >= 0) ? box(0, m.before.length / 8, 'st-act none', 'var(--muted)') : ''}${real(acts, 'st-act', own)}</div>
          ${seqs.some((p) => p.scene >= 0) ? `<div class="st-track thin">${real(seqs, 'st-seq', actOf)}</div>` : ''}
          <div class="st-track scenes-row">${m.scenes.map((s) => `<span class="st-scene" style="left:${pct(s.start / 8 / span)};width:${pct(s.length / 8 / span)};--c:${hex(s.color) ?? colorOf(s.act)}"></span>`).join('')}<span class="st-cursor" hidden></span></div>
        </div>
      </div>
      <div class="st-info" aria-live="polite"></div>`;
  };

  /** Show scene `k` under the map, with what can be done from there. */
  const showScene = (k: number) => {
    const m = map;
    const info = body.querySelector<HTMLElement>('.st-info');
    const cur = body.querySelector<HTMLElement>('.st-cursor');
    const el = body.querySelector<HTMLElement>('.st-map');
    if (!m || !info || !cur || !el) return;
    const s = m.scenes[k];
    picked = s?.id ?? '';
    cur.hidden = !s;
    if (!s) {
      info.innerHTML = `<p class="note">${m.scenes.length ? 'Ketuk atau geser di peta untuk melihat scene-nya.' : 'Belum ada scene di naskah. Peta terisi sendiri begitu scene pertama ditulis.'}</p>`;
      return;
    }
    const span = Math.max(m.target, m.total / 8, 1);
    cur.style.left = pct(s.start / 8 / span);
    cur.style.width = pct(s.length / 8 / span);
    el.setAttribute('aria-valuenow', String(k + 1));
    el.setAttribute('aria-valuetext', `Scene ${s.number}, ${s.heading}`);
    const where = [s.act, s.seq].filter((i) => i >= 0).map((i) => m.parts[i].part.title).join(' · ') || 'Di luar Act';
    info.innerHTML = `
      <div class="st-scene-info"><span class="num">${esc(s.number)}</span><div><b>${esc(s.heading || '(scene tanpa heading)')}</b><small>${esc(where)} · hal. ${s.page} · ${pages(s.length)}</small></div></div>
      <button type="button" class="pill" data-open="${s.para}">Buka</button>`;
  };

  // ---------- the list of acts and sequences ----------
  const row = (m: StoryMap, p: MapPart, k: number): string => {
    const { part } = p;
    const act = part.level === 'act';
    const v = verdict(p);
    const first = m.scenes[p.scene];
    const lastScene = m.scenes[p.sceneEnd - 1];
    const count = p.sceneEnd - p.scene;
    const where = first ? (count > 1 ? `Scene ${first.number}–${lastScene.number}` : `Scene ${first.number}`) + ` · mulai hal. ${first.page}` : '';
    const has = act && m.parts[k + 1]?.part.level === 'seq';
    const owner = act ? p : (m.parts.slice(0, k).reverse().find((x) => x.part.level === 'act') ?? p);
    const color = hex(owner.part.color) ?? 'var(--muted)';
    const fill = p.target ? Math.min(1, p.length / 8 / p.target) : p.scene >= 0 ? 1 : 0;
    const waiting = p.targetStart !== undefined && (p.target || p.targetStart) ? ` Rencananya di sekitar hal. ${p.targetStart + 1}.` : '';
    return `
      <li class="st-part ${part.level}" data-id="${esc(part.id)}" style="--c:${color}">
        <div class="st-top">
          <input class="st-name" value="${esc(part.title)}" maxlength="60" aria-label="Nama ${act ? 'Act' : 'Sequence'}" />
          ${v ? `<span class="st-v ${v.kind}">${v.text}</span>` : ''}
          <button type="button" class="ib" data-do="menu" aria-expanded="${menuFor === part.id}" aria-label="Pilihan ${esc(part.title)}">${icon('more')}</button>
        </div>
        ${
          p.scene >= 0
            ? `<div class="st-bar"><i style="width:${pct(fill)}"></i></div><p class="st-facts"><span>${esc(where)}</span><span><b>${pages(p.length)}</b>${p.target ? ` dari ${p.target}` : ''}</span></p>`
            : `<p class="st-facts"><span>Belum ada scene awal.${waiting}</span></p>${m.scenes.length ? `<button type="button" class="pill" data-do="start">Pilih scene awal</button>` : ''}`
        }
        ${
          menuFor === part.id
            ? `<div class="st-menu">
                <div class="st-line"><span>Target halaman</span>${stepper('target', p.target, `target ${esc(part.title)}`)}</div>
                ${has ? '<p class="note">Dibagi ke semua Sequence di dalamnya.</p>' : ''}
                ${act ? `<div class="st-line"><span>Warna</span><span class="st-colors">${PART_COLORS.map((c) => `<button type="button" data-color="${c}" style="--c:${c}" aria-label="Warna ${c}" aria-pressed="${c === part.color}"></button>`).join('')}</span></div>` : ''}
                <div class="st-acts">
                  ${p.scene >= 0 ? '<button type="button" class="pill" data-do="start">Ubah scene awal</button>' : ''}
                  ${act ? '<button type="button" class="pill" data-do="seq">Tambah Sequence</button>' : ''}
                  <button type="button" class="pill danger" data-do="remove">Hapus</button>
                </div>
              </div>`
            : ''
        }
      </li>`;
  };

  const render = () => {
    waiting = false;
    const m = measure();
    if (!m) return;
    if (!m.parts.length) return renderStart(m);
    const plannedAll = m.parts.every((p) => p.part.level === 'seq' || p.target);
    const diff = m.total - m.target * 8;
    const open = m.before.scenes && m.parts.some((p) => p.scene >= 0);
    const top = root.querySelector<HTMLElement>('.cards-scroll')!.scrollTop;
    body.innerHTML = `
      <div class="st-sum">
        <div><strong>${pages(m.total)}</strong><span>Naskah sekarang</span></div>
        <div><strong>${m.target ? `${m.target} hal.` : '–'}</strong><span>${plannedAll ? 'Target' : 'Target sementara'}</span></div>
        <div><strong>${m.target ? pages(Math.abs(diff)) : '–'}</strong><span>${diff > 0 ? 'Lebih dari target' : 'Menuju target'}</span></div>
      </div>
      ${renderMap(m)}
      <ol class="st-list">
        ${open ? `<li class="st-part before"><p class="st-facts"><span>Sebelum Act pertama: ${m.before.scenes} scene</span><span><b>${pages(m.before.length)}</b></span></p></li>` : ''}
        ${m.parts.map((p, k) => row(m, p, k)).join('')}
      </ol>
      <div class="st-foot">
        <button type="button" class="pill" data-do="act">${icon('plus')} Tambah Act</button>
        <div class="st-line"><span>Ubah total target</span>${stepper('all', m.target || undefined, 'total target', 5)}</div>
        <button type="button" class="pill danger" data-do="reset">Hapus Story Map</button>
      </div>`;
    root.querySelector<HTMLElement>('.cards-scroll')!.scrollTop = top;
    showScene(m.scenes.findIndex((s) => s.id === picked));
  };

  // ---------- choosing a starting scene ----------
  const chooseStart = (id: string) => {
    const m = map;
    const k = m?.parts.findIndex((p) => p.part.id === id) ?? -1;
    if (!m || k < 0) return;
    const { part, scene } = m.parts[k];
    const [from, to] = startRange(m, k);
    const hint = suggestedStart(m, k);
    dlg.querySelector('h2')!.textContent = `${part.title} dimulai di…`;
    const note = dlg.querySelector<HTMLElement>('#ds-note')!;
    note.textContent = from > to ? 'Tidak ada scene yang tersisa di antara bagian sebelum dan sesudahnya. Geser dulu awal bagian di sekitarnya.' : hint >= 0 ? 'Scene yang paling dekat dengan rencana sudah ditandai.' : '';
    note.hidden = !note.textContent;
    dlg.querySelector('#ds-list')!.innerHTML = m.scenes
      .slice(from, to + 1)
      .map((s, i) => `<button type="button" data-scene="${esc(s.id)}" ${from + i === scene ? 'aria-current="true"' : ''} class="${from + i === hint ? 'near' : ''}"><span class="num">${esc(s.number)}</span><span><b>${esc(s.heading || '(scene tanpa heading)')}</b><small>Halaman ${s.page}${from + i === hint ? ' · paling dekat rencana' : ''}</small></span></button>`)
      .join('');
    dlg.dataset.part = id;
    host.showDialog(dlg);
    dlg.querySelector(hint >= 0 ? '.near' : '[aria-current]')?.scrollIntoView({ block: 'center' });
  };
  dlg.querySelector('#ds-list')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-scene]');
    const view = host.view();
    const part = host.structure()?.parts.find((p) => p.id === dlg.dataset.part);
    if (!b || !view || !part) return;
    const tr = placeParts(view.state, [{ level: part.level, part: part.id, scene: b.dataset.scene! }]);
    if (tr) view.dispatch(tr);
    picked = b.dataset.scene!;
    menuFor = '';
    dlg.close();
    render();
  });

  // ---------- the map: tap, slide, arrow keys ----------
  const sceneAtX = (x: number): number => {
    const track = body.querySelector<HTMLElement>('.scenes-row');
    if (!map?.scenes.length || !track) return -1;
    const r = track.getBoundingClientRect();
    const e = ((x - r.left) / r.width) * Math.max(map.target, map.total / 8, 1) * 8;
    let k = 0;
    while (k + 1 < map.scenes.length && map.scenes[k + 1].start <= e) k++;
    return k;
  };
  body.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.st-map');
    if (!el || e.button) return;
    el.setPointerCapture(e.pointerId);
    showScene(sceneAtX(e.clientX));
  });
  body.addEventListener('pointermove', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.st-map');
    if (el?.hasPointerCapture(e.pointerId)) showScene(sceneAtX(e.clientX));
  });
  body.addEventListener('keydown', (e) => {
    if (!map || !(e.target as HTMLElement).matches('.st-map')) return;
    const k = map.scenes.findIndex((s) => s.id === picked);
    const to = { ArrowRight: k + 1, ArrowLeft: Math.max(0, k - 1), Home: 0, End: map.scenes.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    showScene(Math.min(to, map.scenes.length - 1));
  });

  // ---------- fields ----------
  /** A page count typed or stepped: redraw after a pause, keeping the field in use. */
  const applyNumber = (input: HTMLInputElement, draw = true) => {
    const store = (x: StoryStructure) => (draw ? set(x) : host.setStructure(x));
    const n = Math.min(MAX_PAGES, Math.max(0, Math.round(Number(input.value.replace(/\D/g, '')))));
    const s = host.structure();
    if (input.name === 'total') {
      if (n) length = n;
      return;
    }
    if (!s) return;
    if (input.name === 'all') return n ? store(setTotal(s, n)) : undefined;
    const id = input.closest<HTMLElement>('[data-id]')!.dataset.id!;
    store(setTarget(s, id, n || undefined));
  };
  body.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('.st-name')) {
      const id = t.closest<HTMLElement>('[data-id]')!.dataset.id!;
      pending.schedule(`name:${id}`, () => {
        const s = host.structure();
        if (s) host.setStructure(patchPart(s, id, { title: t.value.trim() || 'Tanpa nama' }));
      });
    } else if (t.name === 'total') applyNumber(t);
  });
  // The name is also shown on the map: redraw when the field is left. Numbers count when the field is left or on Enter.
  body.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    pending.flush();
    if (t.matches('.stepper input')) applyNumber(t, false);
    redrawSoon();
  });
  body.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && (e.target as HTMLElement).matches('input')) (e.target as HTMLElement).blur();
  });

  body.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const view = host.view();
    const btn = t.closest<HTMLElement>('button');
    if (!btn || !view) return;
    pending.flush();
    const s = host.structure();
    const id = btn.closest<HTMLElement>('[data-id]')?.dataset.id ?? '';
    if (btn.dataset.by) {
      const box = btn.closest<HTMLElement>('.stepper')!;
      const input = box.querySelector('input')!;
      const step = Number(box.dataset.step);
      const now = Number(input.value) || 0;
      const by = Number(btn.dataset.by);
      // Steps of five land on round numbers.
      input.value = String(Math.min(MAX_PAGES, Math.max(1, by > 0 ? Math.floor(now / step) * step + step : Math.ceil(now / step) * step - step)));
      const where = [id, input.name, btn.dataset.by];
      applyNumber(input);
      // Redrawn: keep the keyboard focus on the same button.
      const again = where[0] ? body.querySelector(`[data-id="${where[0]}"]`) : body;
      again?.querySelector(`input[name="${where[1]}"]`)?.parentElement?.querySelector<HTMLElement>(`[data-by="${where[2]}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (btn.dataset.tpl) {
      const tpl = TEMPLATES.find((x) => x.id === btn.dataset.tpl);
      const first = measure()?.scenes[0];
      if (tpl) {
        const made = fromTemplate(tpl, length);
        // The story begins at the first scene; where the other parts start is the writer's call.
        const places = first ? [{ level: 'act' as const, part: made.parts[0].id, scene: first.id }, ...(made.parts[1]?.level === 'seq' ? [{ level: 'seq' as const, part: made.parts[1].id, scene: first.id }] : [])] : [];
        const tr = placeParts(view.state, places);
        if (tr) view.dispatch(tr);
        set(made);
      } else {
        const { structure, starts } = fromNewActs(host.paragraphs());
        const tr = placeParts(view.state, starts.map((x) => ({ level: 'act', part: x.part, scene: x.scene })));
        if (tr) view.dispatch(tr);
        set(structure);
      }
      return;
    }
    if (btn.dataset.open) {
      const para = Number(btn.dataset.open);
      close();
      host.jump(para);
      return;
    }
    if (!s) return;
    if (btn.dataset.color) return set(patchPart(s, id, { color: btn.dataset.color }));
    switch (btn.dataset.do) {
      case 'menu':
        menuFor = menuFor === id ? '' : id;
        render();
        body.querySelector<HTMLElement>(`[data-id="${id}"] [data-do="menu"]`)?.focus({ preventScroll: true });
        return;
      case 'start':
        return chooseStart(id);
      case 'seq': {
        const next = addSequence(s, id);
        const mine = map?.parts.find((p) => p.part.id === id);
        const added = next.parts.find((p) => !s.parts.includes(p))!;
        // The first sequence of an act starts where the act starts.
        if (mine && mine.scene >= 0 && removedWith(s, id).length === 1) {
          const tr = placeParts(view.state, [{ level: 'seq', part: added.id, scene: map!.scenes[mine.scene].id }]);
          if (tr) view.dispatch(tr);
        }
        return set(next);
      }
      case 'act':
        return set(addAct(s));
      case 'remove': {
        const ids = removedWith(s, id);
        const name = s.parts.find((p) => p.id === id)!.title;
        if (!(await confirmDialog({ title: `Hapus ${name}?`, message: `${ids.length > 1 ? `${ids.length - 1} Sequence di dalamnya ikut dihapus. ` : ''}Scene di naskah tidak berubah.`, ok: 'Hapus', danger: true }))) return;
        drop(ids);
        return set(removePart(host.structure() ?? s, id));
      }
      case 'reset':
        if (!(await confirmDialog({ title: 'Hapus Story Map?', message: 'Semua Act, Sequence, dan targetnya dihapus. Scene di naskah tidak berubah.', ok: 'Hapus', danger: true }))) return;
        drop(s.parts.map((p) => p.id));
        menuFor = '';
        return set({ parts: [] });
    }
  });
  const drop = (ids: string[]) => {
    const view = host.view();
    const tr = view && clearParts(view.state, ids);
    if (tr) view!.dispatch(tr);
  };

  // ---------- open and close ----------
  const railBtn = () => document.querySelector('.rail [data-rail="story"]');
  const back = new BackLayer(() => close());
  const open = () => {
    menuFor = '';
    length = 0;
    back.opened();
    railBtn()?.setAttribute('aria-pressed', 'true');
    root.hidden = false;
    document.body.classList.add('cards-open');
    render();
    root.querySelector('.cards-scroll')!.scrollTop = 0;
  };
  function close() {
    if (root.hidden) return;
    pending.flush();
    back.closed();
    railBtn()?.setAttribute('aria-pressed', 'false');
    root.hidden = true;
    document.body.classList.remove('cards-open');
    if (matchMedia('(pointer: fine)').matches) host.view()?.focus();
  }
  root.querySelector('.cards-close')!.addEventListener('click', close);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  return {
    open,
    close,
    refresh() {
      if (root.hidden) return;
      if (pressing || document.activeElement?.matches('.story-body input')) waiting = true;
      else render();
    },
    flush: () => pending.flush(),
    isOpen: () => !root.hidden,
  };
}
