// The structure strip above the script and the coloured lines in its margin. The strip shows the whole story on one
// page ruler: acts, sequences, a row of beats per plot line, and the scenes. Tap a block to go there.

import type { Layout } from './layout/paginate';
import { laneRows, structureLines, type LaneBlock, type LaneRow } from './model/lanes';
import { buildStoryMap } from './model/structure';
import type { AppHost } from './sheet';
import { esc, hex, pages, viewRect, zoomOf } from './ui';
import { icon } from './icons';

const KEY = 'kinotura:lanes';
const STEPS = [6, 10, 16, 26, 42, 64, 96, 144, 220];
interface Look {
  on: boolean;
  /** Width of a page in px; 0 = the whole script in view. */
  px: number;
}
function read(): Look {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Look>;
    return { on: v.on === true, px: STEPS.includes(v.px ?? -1) ? v.px! : v.px === 0 ? 0 : 64 };
  } catch {
    return { on: false, px: 64 };
  }
}

export function initLanes(host: AppHost & { cursorPara(): number; openBeat(id: string): void; setBeatPages(id: string, pages: number): void }) {
  const root = document.querySelector<HTMLElement>('#lanes')!;
  const paper = document.querySelector<HTMLElement>('#paper')!;
  let look = read();
  let key = '';
  let rows: LaneRow[] = [];
  let span = 8;
  let here = -1;
  let layout: Layout | undefined;

  root.innerHTML = `<div class="ln-names" aria-hidden="true"></div><div class="ln-scroll"><div class="ln-body"></div></div>
    <div class="ln-tools"><button type="button" class="ib" data-ln="in" aria-label="Perlebar halaman" title="Perlebar">+</button><button type="button" class="ib" data-ln="out" aria-label="Persempit halaman" title="Persempit">−</button><button type="button" class="ib" data-ln="close" aria-label="Sembunyikan garis struktur" title="Sembunyikan">${icon('close')}</button></div>`;
  const names = root.querySelector<HTMLElement>('.ln-names')!;
  const scroller = root.querySelector<HTMLElement>('.ln-scroll')!;
  const body = root.querySelector<HTMLElement>('.ln-body')!;

  const save = () => localStorage.setItem(KEY, JSON.stringify(look));
  const fit = () => Math.max(1, (scroller.clientWidth - 2) / (span / 8));
  const px = () => look.px || fit();

  const mark = () => document.querySelectorAll('[data-action="lanes"]').forEach((b) => b.setAttribute('aria-pressed', String(look.on)));

  function block(b: LaneBlock, r: LaneRow, w: number): string {
    const c = hex(b.color);
    const width = Math.max(3, (b.length / 8) * w - 1);
    const name = [b.number, b.title].filter(Boolean).join('  ');
    const what = `${r.label}${r.kind === 'scene' ? '' : ':'} ${name}, ${b.plan ? `rencana ${pages(b.length)}` : pages(b.length)}`;
    return `<button type="button" tabindex="-1" class="ln-b${b.plan ? ' plan' : ''}" data-id="${esc(b.id)}" ${b.para === undefined ? '' : `data-para="${b.para}"`} style="left:${((b.start / 8) * w).toFixed(1)}px;width:${width.toFixed(1)}px${c ? `;--c:${c}` : ''}" aria-label="${esc(what)}" title="${esc(what)}">${width > 16 ? `${b.number ? `<b>${esc(b.number)}</b>` : ''}${width > 46 || !b.number ? `<span>${esc(b.title)}</span>` : ''}` : ''}${r.kind === 'beat' && b.plan ? '<i class="ln-grip"></i>' : ''}</button>`;
  }

  function draw(): void {
    const w = px();
    const every = [1, 2, 5, 10, 20, 50].find((n) => n * w >= 34) ?? 100;
    const total = Math.ceil(span / 8);
    let ticks = '';
    for (let p = 1; p <= total; p += p === 1 && every > 1 ? every - 1 : every) ticks += `<button type="button" tabindex="-1" data-page="${p}" style="left:${((p - 1) * w).toFixed(1)}px" aria-label="Halaman ${p}">${p}</button>`;
    names.innerHTML = `<span class="ln-r ruler">Hal.</span>${rows.map((r) => `<span class="ln-r k-${r.kind}" title="${esc(r.label)}" style="${hex(r.color) ? `--c:${hex(r.color)}` : ''}">${esc(r.label)}</span>`).join('')}`;
    body.style.width = `${((span / 8) * w).toFixed(1)}px`;
    body.innerHTML = `<div class="ln-r ruler" role="group" aria-label="Halaman">${ticks}</div>${rows.map((r) => `<div class="ln-r k-${r.kind}" role="group" aria-label="${esc(r.label)}">${r.blocks.map((b) => block(b, r, w)).join('')}</div>`).join('')}<i class="ln-here" hidden></i>`;
    here = -1;
    follow(true);
  }

  /** Mark the scene the cursor is in and keep it in view. */
  function follow(force = false): void {
    if (!look.on || root.hidden) return;
    const scenes = rows[rows.length - 1]?.blocks ?? [];
    const para = host.cursorPara();
    let k = -1;
    while (k + 1 < scenes.length && scenes[k + 1].para! <= para) k++;
    if (k === here && !force) return;
    here = k;
    body.querySelector('.ln-b[aria-current]')?.removeAttribute('aria-current');
    const line = body.querySelector<HTMLElement>('.ln-here')!;
    line.hidden = k < 0;
    const list = body.querySelectorAll<HTMLElement>('.ln-r.k-scene .ln-b');
    list.forEach((b) => (b.tabIndex = -1));
    (list[Math.max(0, k)] ?? body.querySelector<HTMLElement>('button'))?.setAttribute('tabindex', '0');
    if (k < 0) return;
    list[k]?.setAttribute('aria-current', 'true');
    const x = (scenes[k].start / 8) * px();
    line.style.left = `${x}px`;
    if (x < scroller.scrollLeft + 20 || x > scroller.scrollLeft + scroller.clientWidth - 60) scroller.scrollLeft = x - scroller.clientWidth * 0.3;
  }

  // ---------- the lines in the margin ----------
  let frame = 0;
  function lines(): void {
    cancelAnimationFrame(frame);
    const old = paper.querySelector(':scope > .struct');
    const view = host.view();
    const s = host.script();
    if (!look.on || !view || !s?.structure || !layout) return void old?.remove();
    const ps = host.paragraphs();
    if (watched !== view.dom) {
      grown.disconnect();
      grown.observe((watched = view.dom));
    }
    const list = structureLines(buildStoryMap(s.structure, ps, layout, host.print()), ps.length);
    if (!list.length) return void old?.remove();
    // Measured in the next frame, when the page has been laid out anyway.
    frame = requestAnimationFrame(() => {
      if (view.isDestroyed) return;
      const starts: number[] = [];
      view.state.doc.forEach((_n, pos) => void starts.push(pos));
      const em = parseFloat(getComputedStyle(view.dom).fontSize) || 16;
      const top = (i: number) => {
        const el = starts[i] === undefined ? null : (view.nodeDOM(starts[i]) as HTMLElement | null);
        return el ? el.offsetTop : view.dom.offsetTop + view.dom.offsetHeight;
      };
      const box = document.createElement('div');
      box.className = 'struct';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML = list
        .map((l) => {
          const a = top(l.from);
          // In em, so the zoom carries them along.
          return `<div class="st-l ${l.level}" style="--c:${hex(l.color) ?? 'var(--muted)'};top:${(a / em).toFixed(3)}em;height:${(Math.max(0, top(l.to) - a) / em).toFixed(3)}em"><span>${esc(l.title)}</span></div>`;
        })
        .join('');
      paper.querySelector(':scope > .struct')?.remove();
      paper.appendChild(box);
    });
  }

  function refresh(l = layout): void {
    layout = l;
    lines();
    const s = host.script();
    root.hidden = !look.on;
    if (!look.on || !l || !s) return;
    const r = laneRows(buildStoryMap(s.structure, host.paragraphs(), l, host.print()), s.structure, s.beats, s.plots);
    // Paragraph numbers move with every new line above: kept out of the key, and looked up fresh when tapped.
    const k = JSON.stringify([r.span, look.px, r.rows.map((x) => [x.label, x.color, x.blocks.map(({ para: _p, ...b }) => b)])]);
    rows = r.rows;
    span = r.span;
    if (k === key) return follow();
    key = k;
    draw();
  }

  function set(on: boolean): void {
    look = { ...look, on };
    save();
    mark();
    key = '';
    refresh();
    window.dispatchEvent(new Event('kinotura:lanes'));
  }

  // ---------- taps, keys, and pulling a planned beat longer ----------
  const find = (el: HTMLElement | null): LaneBlock | undefined => {
    const id = el?.dataset.id;
    return id === undefined ? undefined : rows.flatMap((r) => r.blocks).find((b) => b.id === id);
  };
  root.addEventListener('pointerdown', (e) => {
    const grip = (e.target as HTMLElement).closest<HTMLElement>('.ln-grip');
    // The cursor (and a phone's keyboard) stays in the script.
    if (!grip) return void ((e.target as HTMLElement).closest('button') && e.pointerType === 'mouse' && e.preventDefault());
    const el = grip.parentElement!;
    const b = find(el)!;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const z = zoomOf(el);
    const x0 = e.clientX;
    const w0 = viewRect(el).width / z;
    let n = Math.max(1, Math.round(b.length / 8));
    const move = (ev: PointerEvent) => {
      const width = Math.max(8, w0 + (ev.clientX - x0) / z);
      n = Math.min(99, Math.max(1, Math.round(width / px())));
      el.style.width = `${n * px() - 1}px`;
      host.say(`Rencana ${n} halaman`);
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      pulled = performance.now();
      host.setBeatPages(b.id, n);
      key = '';
      refresh();
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  });
  let pulled = 0;
  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t || performance.now() - pulled < 300) return;
    const tool = t.dataset.ln;
    if (tool === 'close') return set(false);
    if (tool) {
      const now = px();
      const min = fit();
      const next = tool === 'in' ? STEPS.find((s) => s > now * 1.05) : [...STEPS].reverse().find((s) => s < now / 1.05 && s > min);
      if (tool === 'in' && !next) return;
      const mid = (scroller.scrollLeft + scroller.clientWidth / 2) / now;
      look = { ...look, px: next ?? 0 };
      save();
      key = '';
      refresh();
      scroller.scrollLeft = mid * px() - scroller.clientWidth / 2;
      return;
    }
    if (t.dataset.page) {
      const line = layout?.pages[Number(t.dataset.page) - 1]?.lines.find((l) => l && !l.synthetic);
      if (line) host.jump(line.para);
      return;
    }
    const b = find(t);
    if (b?.para !== undefined) host.jump(b.para);
    else if (b && t.closest('.k-beat')) host.openBeat(b.id);
    else if (b) host.say('Bagian ini belum punya scene awal. Pilih di Story Map.');
  });
  root.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    const row = t.closest<HTMLElement>('.ln-body > .ln-r');
    if (!row || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    let to: HTMLElement | null | undefined;
    if (e.key === 'ArrowLeft') to = t.previousElementSibling as HTMLElement | null;
    else if (e.key === 'ArrowRight') to = t.nextElementSibling as HTMLElement | null;
    else {
      const next = (e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling) as HTMLElement | null;
      const x = t.offsetLeft;
      to = [...(next?.querySelectorAll<HTMLElement>('button') ?? [])].reduce<HTMLElement | null>((best, b) => (!best || b.offsetLeft <= x ? b : best), null);
    }
    if (!to) return;
    t.tabIndex = -1;
    to.tabIndex = 0;
    to.focus();
  });
  // A mouse wheel moves the strip sideways.
  scroller.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || scroller.scrollWidth <= scroller.clientWidth) return;
    e.preventDefault();
    scroller.scrollLeft += e.deltaY;
  }, { passive: false });
  // Zoom, a turned screen, the flow view, a line added: whenever the script changes height the lines are measured again.
  let watched: Element | undefined;
  let height = 0;
  const grown = new ResizeObserver(([e]) => {
    if (e.contentRect.height === height) return;
    height = e.contentRect.height;
    if (look.on) lines();
  });
  let width = 0;
  new ResizeObserver(() => {
    if (scroller.clientWidth === width || !look.on) return;
    width = scroller.clientWidth;
    if (!look.px) {
      key = '';
      refresh();
    }
  }).observe(scroller);

  mark();
  return {
    refresh,
    follow: () => follow(),
    toggle: () => set(!look.on),
    isOn: () => look.on,
    /** Another script: nothing of the last one may stay. */
    reset() {
      layout = undefined;
      key = '';
      body.innerHTML = '';
      names.innerHTML = '';
      rows = [];
    },
  };
}
