// Scene cards (Final Draft Index Cards, WriterDuet Cards): one card per scene with its heading,
// summary, page, length and characters. Drag the handle (touch or mouse) or use Naik/Turun to reorder;
// moving a scene is one editor transaction, so Ctrl+Z puts it back.

import type { EditorView } from 'prosemirror-view';
import type { Layout } from './layout/paginate';
import { moveScene, setSceneCard } from './editor/scenes';
import { BackLayer } from './back';
import { icon } from './icons';
import { PendingWrites } from './pending';
import { buildReport, formatEighths } from './reports';
import { paragraphText, type Paragraph, type PrintSettings, type SceneCard } from './model/types';

export const CARD_COLORS: { color: string; label: string }[] = [
  { color: '#d9534f', label: 'Merah' },
  { color: '#e3a33b', label: 'Oranye' },
  { color: '#d4b106', label: 'Kuning' },
  { color: '#3a9d5d', label: 'Hijau' },
  { color: '#2f8fb5', label: 'Biru muda' },
  { color: '#3f6fd1', label: 'Biru' },
  { color: '#8a5cc7', label: 'Ungu' },
  { color: '#c25a9a', label: 'Merah muda' },
];

export interface CardsHost {
  view(): EditorView | undefined;
  paragraphs(): Paragraph[];
  layout(): Layout | undefined;
  print(): PrintSettings;
  jump(para: number): void;
  say(msg: string): void;
}

export function initCards(root: HTMLElement, host: CardsHost): { open(): void; close(): void; refresh(): void; flush(): void; isOpen(): boolean } {
  const grid = root.querySelector<HTMLElement>('.cards-grid')!;
  const count = root.querySelector<HTMLElement>('.cards-count')!;
  let menuFor: string | null = null;

  let renderGen = 0;
  const render = () => {
    const ps = host.paragraphs();
    const layout = host.layout();
    const rows = layout ? buildReport(ps, layout, host.print()).scenes : [];
    count.textContent = rows.length ? `${rows.length} scenes` : '';
    const makeCard = (row: (typeof rows)[number], k: number): HTMLElement => {
      const p = ps[row.para];
      const card: SceneCard = p.card ?? {};
      // Summary placeholder: the first action of the scene.
      let firstAction = '';
      for (let i = row.para + 1; i < ps.length && ps[i].type !== 'scene'; i++) {
        if (ps[i].type === 'action' && paragraphText(ps[i]).trim()) {
          firstAction = paragraphText(ps[i]).trim();
          break;
        }
      }
      const el = document.createElement('article');
      el.className = 'card';
      el.dataset.index = String(k);
      el.dataset.id = p.id;
      el.dataset.para = String(row.para);
      if (card.color) el.style.setProperty('--card', card.color);
      el.innerHTML = `
        <header>
          <button type="button" class="card-drag" aria-label="Seret untuk memindahkan scene" title="Seret untuk memindahkan">${icon('drag')}</button>
          <span class="card-no"></span>
          <button type="button" class="card-head" title="Buka scene ini di naskah"></button>
          <button type="button" class="card-more" aria-label="Pilihan card" title="Warna dan posisi">${icon('more')}</button>
        </header>
        <input class="card-title" placeholder="Judul card (opsional)" maxlength="80" aria-label="Judul card" />
        <textarea class="card-sum" rows="3" aria-label="Ringkasan scene"></textarea>
        <footer><span class="card-meta"></span><span class="card-cast"></span></footer>`;
      el.querySelector('.card-no')!.textContent = row.number;
      el.querySelector('.card-head')!.textContent = row.heading || '(scene tanpa heading)';
      const title = el.querySelector<HTMLInputElement>('.card-title')!;
      title.value = card.title ?? '';
      const sum = el.querySelector<HTMLTextAreaElement>('.card-sum')!;
      sum.value = card.summary ?? '';
      sum.placeholder = firstAction ? firstAction.slice(0, 160) : 'Ringkasan scene…';
      el.querySelector('.card-meta')!.textContent = `hal. ${row.page} · ${formatEighths(row.eighths)}`;
      el.querySelector('.card-cast')!.textContent = row.characters.join(', ');
      if (menuFor === p.id) el.appendChild(menu(card, k, rows.length));
      return el;
    };
    // A feature-length script has 200+ scenes: building every card at once froze the phone for half a second
    // (measured). The first cards appear at once, the rest follow in small batches between frames.
    const gen = ++renderGen;
    const FIRST = 20;
    const BATCH = 40;
    const frag = document.createDocumentFragment();
    rows.slice(0, FIRST).forEach((row, k) => frag.appendChild(makeCard(row, k)));
    grid.replaceChildren(frag);
    let next = FIRST;
    const more = () => {
      if (gen !== renderGen || next >= rows.length) return;
      const f = document.createDocumentFragment();
      for (const end = Math.min(rows.length, next + BATCH); next < end; next++) f.appendChild(makeCard(rows[next], next));
      grid.appendChild(f);
      setTimeout(more, 0);
    };
    setTimeout(more, 0);
    if (!rows.length) grid.innerHTML = '<p class="cards-empty">Belum ada scene. Tulis judul scene (INT./EXT.) di naskah, kartunya muncul di sini.</p>';
  };

  const menu = (card: SceneCard, k: number, n: number) => {
    const m = document.createElement('div');
    m.className = 'card-menu';
    m.innerHTML =
      `<div class="card-colors">${CARD_COLORS.map((c) => `<button type="button" data-color="${c.color}" style="--c:${c.color}" aria-label="${c.label}" title="${c.label}" ${card.color === c.color ? 'aria-pressed="true"' : ''}></button>`).join('')}` +
      `<button type="button" data-color="" class="no-color" aria-label="Tanpa warna" title="Tanpa warna">${icon('close')}</button></div>` +
      `<div class="card-moves"><button type="button" data-move="-1" ${k === 0 ? 'disabled' : ''}>${icon('up')} Naik</button><button type="button" data-move="1" ${k === n - 1 ? 'disabled' : ''}>${icon('down')} Turun</button></div>`;
    return m;
  };

  const cardOf = (t: EventTarget | null) => (t as HTMLElement | null)?.closest<HTMLElement>('.card');

  // ---- editing card fields (saved shortly after typing stops) ----
  const pending = new PendingWrites();
  const save = (el: HTMLElement, patch: Partial<SceneCard>) => {
    const view = host.view();
    if (!view) return;
    const id = el.dataset.id!;
    const p = host.paragraphs().find((x) => x.id === id);
    const tr = setSceneCard(view.state, id, { ...(p?.card ?? {}), ...patch });
    if (tr) view.dispatch(tr);
  };
  grid.addEventListener('input', (e) => {
    const el = cardOf(e.target);
    if (!el) return;
    const t = e.target as HTMLElement;
    const key = `${el.dataset.id}:${t.className}`;
    pending.schedule(key, () => {
      if (t.classList.contains('card-sum')) save(el, { summary: (t as HTMLTextAreaElement).value });
      if (t.classList.contains('card-title')) save(el, { title: (t as HTMLInputElement).value });
    });
  });

  grid.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const el = cardOf(t);
    if (!el) return;
    if (t.closest('button')) pending.flush(); // the cards are about to be redrawn: keep what was just typed
    if (t.closest('.card-head')) {
      host.jump(Number(el.dataset.para));
      close();
      return;
    }
    if (t.closest('.card-more')) {
      menuFor = menuFor === el.dataset.id ? null : el.dataset.id!;
      render();
      return;
    }
    const color = t.closest<HTMLElement>('[data-color]');
    if (color) {
      save(el, { color: color.dataset.color || undefined });
      render();
      return;
    }
    const mv = t.closest<HTMLElement>('[data-move]');
    if (mv) move(Number(el.dataset.index), Number(el.dataset.index) + Number(mv.dataset.move));
  });

  const move = (from: number, to: number) => {
    const view = host.view();
    if (!view) return;
    pending.flush();
    const tr = moveScene(view.state, from, to);
    if (!tr) return;
    view.dispatch(tr);
    host.say(`Scene dipindah ke urutan ${to + 1}. Bisa dibatalkan dengan Urungkan.`);
    // The layout (pages, lengths) follows from the editor shortly; re-render now with the new order.
    render();
  };

  // ---- drag to reorder (pointer events: touch, pen, mouse) ----
  let drag: { from: number; ghost: HTMLElement; src: HTMLElement; to: number; dx: number; dy: number; scroll?: number } | null = null;
  const targetAt = (x: number, y: number) => {
    const cards = [...grid.querySelectorAll<HTMLElement>('.card')];
    let best = drag!.from;
    let bestD = Infinity;
    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  grid.addEventListener('pointerdown', (e) => {
    const h = (e.target as HTMLElement).closest('.card-drag');
    const el = cardOf(h);
    if (!h || !el) return;
    e.preventDefault();
    (h as HTMLElement).setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.classList.add('card-ghost');
    ghost.style.width = `${r.width}px`;
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    document.body.appendChild(ghost);
    el.classList.add('card-src');
    drag = { from: Number(el.dataset.index), ghost, src: el, to: Number(el.dataset.index), dx: e.clientX - r.left, dy: e.clientY - r.top };
  });
  grid.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.ghost.style.left = `${e.clientX - drag.dx}px`;
    drag.ghost.style.top = `${e.clientY - drag.dy}px`;
    const to = targetAt(e.clientX, e.clientY);
    if (to !== drag.to) {
      grid.querySelector('.card-drop')?.classList.remove('card-drop');
      drag.to = to;
      if (to !== drag.from) grid.querySelectorAll<HTMLElement>('.card')[to]?.classList.add('card-drop');
    }
    // Scroll when near the top/bottom edge.
    const box = root.querySelector<HTMLElement>('.cards-scroll')!;
    const br = box.getBoundingClientRect();
    const edge = 60;
    window.clearInterval(drag.scroll);
    const v = e.clientY < br.top + edge ? -12 : e.clientY > br.bottom - edge ? 12 : 0;
    if (v) drag.scroll = window.setInterval(() => (box.scrollTop += v), 16);
  });
  const endDrag = () => {
    if (!drag) return;
    const { from, to, ghost, src } = drag;
    window.clearInterval(drag.scroll);
    drag = null;
    ghost.remove();
    src.classList.remove('card-src');
    grid.querySelector('.card-drop')?.classList.remove('card-drop');
    if (to !== from) move(from, to);
  };
  grid.addEventListener('pointerup', endDrag);
  grid.addEventListener('pointercancel', endDrag);

  const railBtn = () => document.querySelector('.rail [data-rail="cards"]');
  const back = new BackLayer(() => close());
  const open = () => {
    menuFor = null;
    back.opened();
    railBtn()?.setAttribute('aria-pressed', 'true');
    root.hidden = false;
    document.body.classList.add('cards-open');
    render();
  };
  function close() {
    pending.flush();
    back.closed();
    railBtn()?.setAttribute('aria-pressed', 'false');
    root.hidden = true;
    document.body.classList.remove('cards-open');
    // On touch screens focusing the editor pops the keyboard up: only refocus with a mouse/trackpad.
    if (matchMedia('(pointer: fine)').matches) host.view()?.focus();
  }
  root.querySelector('.cards-close')!.addEventListener('click', close);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  return {
    open,
    close,
    // Called on every new layout: keep what is being typed (do not re-render under the cursor).
    refresh() {
      if (root.hidden || drag) return;
      if (root.contains(document.activeElement) && (document.activeElement as HTMLElement).matches('input, textarea')) return;
      render();
    },
    flush: () => pending.flush(),
    isOpen: () => !root.hidden,
  };
}
