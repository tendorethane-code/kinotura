// Mind Map: an endless sheet with cards and lines. Drag a card to move it, pull one of its four dots to grow a new idea
// or to join another card, pinch or scroll to look around. The same board also fits in the second half of the split screen.

import { choiceDialog, promptDialog } from './ask';
import { BackLayer } from './back';
import { CARD_COLORS } from './cards';
import { insertScene, sceneBlocks } from './editor/scenes';
import { NOT_TYPED } from './editor/typed';
import { icon } from './icons';
import { addBeat } from './model/beats';
import { EMPTY, MAX_TEXT, addCards, arrange, below, bounds, branch, connect, curve, freeSpot, growSide, hits, joined, moveCards, parentOf, patchCard, peopleMap, removeCards, splitText, startMap, storyMap, type Box, type Side } from './model/mind';
import { peopleOf } from './model/people';
import { sceneLabel } from './model/elements';
import { buildStoryMap } from './model/structure';
import { newId, type MindCard, type MindMap } from './model/types';
import { PendingWrites } from './pending';
import type { AppHost, Screen } from './sheet';
import { showTip } from './tips';
import { esc, hex, swatches, viewRect } from './ui';

const COLORS = CARD_COLORS.map((c) => c.color);
const MIN = 0.2;
const MAX = 2.5;
const STEPS = [0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 2.5];
const SIDES: Side[] = ['up', 'right', 'down', 'left'];
/** What a card measures before it has been drawn. */
const GUESS = { w: 190, h: 46 };
const coarse = () => matchMedia('(pointer: coarse)').matches;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface MindHost extends AppHost {
  /** Id of the open script: each one keeps its own view. */
  scriptId(): string;
  title(): string;
  cursorPara(): number;
  openBeat(id: string): void;
  openPerson(name: string): void;
  saveImage(blob: Blob): Promise<void>;
}

/** The map of the open script and its Undo steps, shared by the full screen and the split screen. */
export interface MindStore {
  get(): MindMap;
  /** `step` false = more of the same change (typing goes on): no Undo step of its own. */
  set(next: MindMap, step?: boolean): void;
  undo(): boolean;
  /** Take back the last step as if it never was (a new card left empty). */
  drop(): void;
  redo(): boolean;
  can(): [undo: boolean, redo: boolean];
  /** Another script. */
  reset(): void;
  /** `other` = another script (or version) took its place. */
  onChange(f: (other: boolean) => void): void;
}
export function mindStore(host: Pick<AppHost, 'script' | 'patch'>): MindStore {
  let past: MindMap[] = [];
  let future: MindMap[] = [];
  const ears: ((other: boolean) => void)[] = [];
  const get = () => host.script()?.mind ?? EMPTY;
  const put = (m: MindMap) => {
    host.patch({ mind: m.cards.length ? m : undefined });
    ears.forEach((f) => f(false));
  };
  return {
    get,
    set(next, step = true) {
      const now = get();
      if (next === now) return;
      if (step) {
        past = [...past.slice(-119), now];
        future = [];
      }
      put(next);
    },
    undo() {
      const was = past.pop();
      if (!was) return false;
      future.push(get());
      put(was);
      return true;
    },
    drop() {
      const was = past.pop();
      if (was) put(was);
    },
    redo() {
      const next = future.pop();
      if (!next) return false;
      past.push(get());
      put(next);
      return true;
    },
    can: () => [past.length > 0, future.length > 0],
    reset() {
      past = [];
      future = [];
      ears.forEach((f) => f(true));
    },
    onChange: (f) => void ears.push(f),
  };
}

export interface Board {
  /** Show it (again): everything drawn, the view where it was left. */
  show(): void;
  refresh(): void;
  flush(): void;
  /** One of the board's buttons that stands outside it (tidy, import, image). */
  run(what: string): void;
  /** Esc: true when there was something to let go of. */
  escape(): boolean;
}

const places = new Map<string, { x: number; y: number; z: number }>();

/** One board in `root`. */
export function mindBoard(root: HTMLElement, host: MindHost, store: MindStore, o: { leave(): void; key: string }): Board {
  root.classList.add('mm');
  root.innerHTML = `
    <div class="mm-view" tabindex="0" role="application" aria-label="Mind Map. Panah untuk pindah kartu, Enter untuk menulis, Tab untuk cabang baru.">
      <div class="mm-plane"><svg class="mm-lines" aria-hidden="true"></svg></div>
    </div>
    <div class="mm-start"></div>
    <div class="mm-note" hidden></div>
    <div class="mm-bar" role="toolbar" aria-label="Kartu terpilih" hidden></div>
    <button type="button" class="mm-add" data-do="add">${icon('plus')}<span>Ide</span></button>
    <div class="mm-tools" role="group" aria-label="Urungkan dan zoom"><button type="button" data-do="undo" aria-label="Urungkan" title="Urungkan">${icon('undo')}</button><button type="button" data-do="redo" aria-label="Ulangi" title="Ulangi">${icon('redo')}</button><i></i><button type="button" data-do="out" aria-label="Perkecil">−</button><button type="button" data-do="fit" title="Lihat semuanya"><span></span></button><button type="button" data-do="in" aria-label="Perbesar">+</button></div>`;
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const view = q('.mm-view');
  const plane = q('.mm-plane');
  const svg = q<SVGSVGElement>('.mm-lines');
  const start = q('.mm-start');
  const bar = q('.mm-bar');
  const note = q('.mm-note');
  const pending = new PendingWrites();

  // ---------- looking around ----------
  let pan = { x: 0, y: 0, z: 1 };
  const look = () => {
    plane.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${pan.z})`;
    view.style.setProperty('--z', String(pan.z));
    // Dots stay a comfortable distance apart at every zoom.
    const gap = 28 * pan.z * (pan.z < 0.45 ? 4 : pan.z < 0.8 ? 2 : 1);
    view.style.backgroundSize = `${gap}px ${gap}px`;
    view.style.backgroundPosition = `${pan.x}px ${pan.y}px`;
    // From far away a finger cannot aim at the small tags in a card: it means the card.
    root.classList.toggle('mm-far', pan.z < 0.75 && coarse());
    q('[data-do="fit"] span').textContent = `${Math.round(pan.z * 100)}%`;
    places.set(o.key + host.scriptId(), { ...pan });
  };
  /** CSS zoom (larger app text) does not reach the board, so its pixels are the pointer's pixels. */
  const local = (x: number, y: number) => {
    const r = viewRect(view);
    return { x: x - r.left, y: y - r.top };
  };
  const world = (x: number, y: number) => {
    const p = local(x, y);
    return { x: (p.x - pan.x) / pan.z, y: (p.y - pan.y) / pan.z };
  };
  const zoomAt = (z: number, at = { x: view.clientWidth / 2, y: view.clientHeight / 2 }) => {
    z = Math.min(MAX, Math.max(MIN, z));
    pan = { x: at.x - ((at.x - pan.x) / pan.z) * z, y: at.y - ((at.y - pan.y) / pan.z) * z, z };
    look();
  };
  let gliding = 0;
  const glide = (to: typeof pan, ms = 240) => {
    cancelAnimationFrame(gliding);
    if (calm() || !ms) {
      pan = to;
      return look();
    }
    const from = { ...pan };
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - (1 - k) ** 3;
      pan = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z + (to.z - from.z) * e };
      look();
      if (k < 1) gliding = requestAnimationFrame(step);
    };
    gliding = requestAnimationFrame(step);
  };
  const fit = (ms = 240) => {
    const b = bounds(store.get().cards.map(boxOf));
    const w = view.clientWidth;
    const h = view.clientHeight;
    if (!b || !w) return;
    const z = Math.min(1, Math.max(MIN, Math.min((w - 48) / (b.right - b.left), (h - 130) / (b.bottom - b.top))));
    glide({ z, x: w / 2 - ((b.left + b.right) / 2) * z, y: (h - 50) / 2 + 6 - ((b.top + b.bottom) / 2) * z }, ms);
  };
  /** Bring a card into the part of the board that is not under a bar or the keyboard. */
  const reveal = (id: string) => {
    const c = store.get().cards.find((x) => x.id === id);
    if (!c) return;
    const b = boxOf(c);
    const r = viewRect(view);
    const vv = window.visualViewport;
    const low = Math.min(r.bottom, vv ? vv.offsetTop + vv.height : r.bottom) - r.top;
    const pad = 20;
    // What stands at the bottom of the board: the bar of the chosen card, or the buttons.
    const foot = Math.min(bar.hidden ? 84 : r.bottom - viewRect(bar).top + 14, low * 0.45);
    const l = (b.x - b.w / 2) * pan.z + pan.x;
    const t = (b.y - b.h / 2) * pan.z + pan.y;
    const w = b.w * pan.z;
    const h = b.h * pan.z;
    const dx = l < pad ? pad - l : l + w > r.width - pad ? r.width - pad - l - w : 0;
    const dy = t < pad ? pad - t : t + h > low - foot ? Math.max(pad - t, low - foot - t - h) : 0;
    if (dx || dy) glide({ ...pan, x: pan.x + dx, y: pan.y + dy }, 180);
  };
  // Focus on a card may scroll this box although nothing overflows on purpose.
  view.addEventListener('scroll', () => ((view.scrollTop = 0), (view.scrollLeft = 0)));

  // ---------- drawing ----------
  const els = new Map<string, HTMLElement>();
  const sizes = new Map<string, { w: number; h: number }>();
  const wires = new Map<string, { g: SVGGElement; tag?: HTMLElement }>();
  /** Where cards are while they are being dragged or are gliding to a new place. */
  const moving = new Map<string, { x: number; y: number }>();
  let chosen = new Set<string>();
  let line = '';
  let editing = '';
  let drawn: MindMap | null = null;

  const sizeOf = (id: string) => sizes.get(id) ?? GUESS;
  const boxOf = (c: MindCard): Box => ({ ...(moving.get(c.id) ?? { x: c.x, y: c.y }), ...sizeOf(c.id) });
  const cardOf = (id: string) => store.get().cards.find((c) => c.id === id);
  const put = (el: HTMLElement, c: MindCard) => {
    const p = moving.get(c.id) ?? c;
    el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
  };
  /** Numbers of the scenes that cards point at; read once for every drawing. */
  const sceneNumbers = (m: MindMap): Map<string, string> => {
    const out = new Map<string, string>();
    if (!m.cards.some((c) => c.scene)) return out;
    let n = 0;
    for (const p of host.paragraphs()) if (p.type === 'scene') out.set(p.id, sceneLabel(p, ++n, host.print()));
    return out;
  };
  const badges = (c: MindCard, numbers: Map<string, string>): string => {
    const beat = c.beat && host.script()?.beats?.some((b) => b.id === c.beat);
    const no = c.scene ? numbers.get(c.scene) : undefined;
    return `${beat ? `<button type="button" data-go="beat" title="Buka di Beat Board">${icon('beats')}Beat</button>` : ''}${no ? `<button type="button" data-go="scene" title="Buka scene ini di naskah">${icon('scene')}Scene ${esc(no)}</button>` : ''}${c.person && c.person === c.text.trim().toUpperCase() ? `<button type="button" data-go="person" title="Buka halaman tokoh">${icon('character')}Tokoh</button>` : ''}`;
  };
  const wire = (m: MindMap, id: string) => {
    const l = m.lines.find((x) => x.id === id)!;
    const a = m.cards.find((c) => c.id === l.from)!;
    const b = m.cards.find((c) => c.id === l.to)!;
    const w = wires.get(id)!;
    const c = curve(boxOf(a), boxOf(b), !!a.person && !!b.person);
    w.g.querySelectorAll('path').forEach((p) => p.setAttribute('d', c.d));
    w.g.style.setProperty('--c', hex(b.color) ?? hex(a.color) ?? 'var(--mm-line)');
    w.g.classList.toggle('on', line === id);
    if (w.tag) w.tag.style.transform = `translate(${c.x}px, ${c.y}px) translate(-50%, -50%)`;
  };
  const wiresOf = (ids: Iterable<string>) => {
    const m = store.get();
    const s = new Set(ids);
    for (const l of m.lines) if ((s.has(l.from) || s.has(l.to)) && wires.has(l.id)) wire(m, l.id);
  };

  const draw = () => {
    const m = store.get();
    drawn = m;
    root.classList.toggle('mm-empty', !m.cards.length);
    const ids = new Set(m.cards.map((c) => c.id));
    for (const [id, el] of els)
      if (!ids.has(id)) {
        el.remove();
        els.delete(id);
        sizes.delete(id);
      }
    chosen = new Set([...chosen].filter((id) => ids.has(id)));
    if (editing && !ids.has(editing)) editing = '';
    const numbers = sceneNumbers(m);
    for (const c of m.cards) {
      let el = els.get(c.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'mm-card';
        el.dataset.id = c.id;
        el.innerHTML = '<div class="mm-t"></div><div class="mm-tags"></div>';
        el.querySelector<HTMLElement>('.mm-t')!.dataset.hint = 'Tulis idemu';
        plane.appendChild(el);
        els.set(c.id, el);
      }
      const color = hex(c.color);
      el.className = `mm-card${c.look ? ` ${c.look}` : ''}${color ? ' tint' : ''}${chosen.has(c.id) ? ' on' : ''}${editing === c.id ? ' edit' : ''}${c.text ? '' : ' blank'}`;
      if (color) el.style.setProperty('--c', color);
      else el.style.removeProperty('--c');
      const t = el.querySelector<HTMLElement>('.mm-t')!;
      if (editing !== c.id && t.textContent !== c.text) t.textContent = c.text;
      const tags = badges(c, numbers);
      const box = el.querySelector<HTMLElement>('.mm-tags')!;
      if (box.dataset.k !== tags) {
        box.dataset.k = tags;
        box.innerHTML = tags;
      }
      put(el, c);
    }
    measure();
    const now = new Set(m.lines.map((l) => l.id));
    for (const [id, w] of wires)
      if (!now.has(id)) {
        w.g.remove();
        w.tag?.remove();
        wires.delete(id);
      }
    if (line && !now.has(line)) line = '';
    for (const l of m.lines) {
      let w = wires.get(l.id);
      if (!w) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.dataset.id = l.id;
        g.innerHTML = '<path class="grab"></path><path class="ink"></path>';
        svg.appendChild(g);
        w = { g };
        wires.set(l.id, w);
      }
      if (l.label) {
        if (!w.tag) {
          w.tag = document.createElement('div');
          w.tag.className = 'mm-tag';
          w.tag.dataset.line = l.id;
          plane.insertBefore(w.tag, svg.nextSibling);
        }
        w.tag.textContent = l.label;
      } else if (w.tag) {
        w.tag.remove();
        w.tag = undefined;
      }
      wire(m, l.id);
    }
    dots();
    drawBar();
    const [u, r] = store.can();
    q<HTMLButtonElement>('[data-do="undo"]').disabled = !u;
    q<HTMLButtonElement>('[data-do="redo"]').disabled = !r;
    drawStart(m);
  };
  const measure = () => {
    for (const [id, el] of els) if (el.offsetWidth) sizes.set(id, { w: el.offsetWidth, h: el.offsetHeight });
  };

  // The four dots of the chosen card.
  const handles = SIDES.map((side) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mm-dot';
    b.dataset.side = side;
    b.tabIndex = -1;
    b.hidden = true;
    b.innerHTML = icon('plus');
    b.setAttribute('aria-label', { up: 'Cabang ke atas', right: 'Cabang ke kanan', down: 'Cabang ke bawah', left: 'Cabang ke kiri' }[side]);
    plane.appendChild(b);
    return b;
  });
  const dots = () => {
    const id = chosen.size === 1 && !joining ? [...chosen][0] : '';
    const c = id && !moving.has(id) ? cardOf(id) : undefined;
    const others = c ? store.get().cards.filter((x) => x.id !== id).map(boxOf) : [];
    const grows = c ? growSide(store.get(), c.id) : '';
    handles.forEach((b) => {
      b.hidden = !c;
      if (!c) return;
      const r = boxOf(c);
      // Far enough out that a tap on the card never catches a dot, also when the map is small.
      const off = 25 / pan.z;
      const [x, y] = { up: [r.x, r.y - r.h / 2 - off], down: [r.x, r.y + r.h / 2 + off], left: [r.x - r.w / 2 - off, r.y], right: [r.x + r.w / 2 + off, r.y] }[b.dataset.side as Side];
      b.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${1 / pan.z})`;
      // No dot over the words of a neighbour; the side a branch would grow to always keeps its dot.
      b.hidden = b.dataset.side !== grows && others.some((o) => hits({ x, y, w: 26 / pan.z, h: 26 / pan.z }, o));
    });
  };

  // ---------- the bar for what is chosen ----------
  let joining = '';
  const act = (d: string, ic: string, label: string, cls = '') => `<button type="button" class="mm-act ${cls}" data-do="${d}">${icon(ic)}<span>${label}</span></button>`;
  let barKey = '';
  const drawBar = () => {
    const list = [...chosen].map(cardOf).filter((c): c is MindCard => !!c);
    const l = line ? store.get().lines.find((x) => x.id === line) : undefined;
    const one = list.length === 1 ? list[0] : undefined;
    note.hidden = !joining;
    if (joining) note.innerHTML = `<span>Ketuk kartu yang mau dihubungkan.</span><button type="button" data-do="unjoin">Batal</button>`;
    bar.hidden = (!list.length && !l) || !!joining || !!editing;
    root.classList.toggle('mm-has', !bar.hidden);
    if (bar.hidden) return void (barKey = '');
    const same = <K extends 'color' | 'look'>(k: K) => (list.every((c) => c[k] === list[0][k]) ? list[0]?.[k] : 'mix');
    const key = l ? `l${l.id}${l.label}` : JSON.stringify([list.map((c) => c.id), same('color'), same('look'), one && branch(store.get(), one.id).size, one?.beat, one?.scene]);
    if (key === barKey) return;
    barKey = key;
    if (l) {
      bar.innerHTML = `<div class="mm-row">${act('label', 'pad', l.label ? 'Ubah tulisan' : 'Beri tulisan')}${act('turn', 'swap', 'Balik arah')}${act('cut', 'trash', 'Hapus garis', 'danger')}</div>`;
      return;
    }
    const lk = same('look') ?? 'idea';
    const looks = [['title', 'Judul'], ['idea', 'Ide'], ['note', 'Kecil']].map(([v, t]) => `<button type="button" role="radio" data-look="${v}" aria-checked="${v === lk}">${t}</button>`).join('');
    bar.innerHTML = `<div class="mm-row">${swatches(COLORS, same('color') === 'mix' ? '-' : same('color'), true)}<div class="seg" role="radiogroup" aria-label="Bentuk kartu">${looks}</div></div>
      <div class="mm-row">${one ? `${act('edit', 'pad', 'Tulis')}${act('join', 'link', 'Hubungkan')}${branch(store.get(), one.id).size > 1 ? act('branch', 'branch', 'Pilih cabangnya') : ''}` : `<b class="mm-n">${list.length} kartu</b>`}${act('become', 'bolt', 'Jadikan…')}${act('remove', 'trash', 'Hapus', 'danger')}</div>`;
  };

  // ---------- an empty map ----------
  let startKey = '';
  const drawStart = (m: MindMap) => {
    start.hidden = !!m.cards.length;
    if (start.hidden) return;
    const talkers = new Set(host.paragraphs().filter((p) => p.type === 'character').map((p) => p.runs.map((r) => r.text).join(''))).size;
    const story = !!(host.script()?.beats?.length || host.script()?.structure?.parts.length || host.paragraphs().some((p) => p.type === 'scene'));
    const key = `${talkers > 1}${story}`;
    if (key === startKey && start.firstChild) return;
    startKey = key;
    const b = (d: string, ic: string, t: string, h: string) => `<button type="button" data-do="${d}">${icon(ic)}<span><b>${t}</b><small>${h}</small></span></button>`;
    start.innerHTML = `<div><h3>Tuangkan dulu, rapikan belakangan</h3>
      <p class="note">Tulis ide di kartu, tarik garis di antaranya, lalu jadikan beat atau scene begitu siap. Hanya tersimpan di Kinotura, tidak masuk ke .fdx atau PDF.</p>
      <div class="mm-starts">${b('blank', 'plus', 'Mulai dari satu ide', 'Ketuk dua kali di mana saja untuk menambah')}${b('premise', 'bulb', 'Bedah premis', 'Tokoh, tujuan, halangan, taruhan, dunia')}${b('whatif', 'branch', 'Bagaimana kalau…', 'Satu pertanyaan, lalu akibat-akibatnya')}${talkers > 1 ? b('people', 'people', 'Hubungan tokoh', 'Dari naskah: siapa sering satu scene dengan siapa') : ''}${story ? b('story', 'story', 'Peta cerita', 'Act, beat, dan scene yang sudah ada') : ''}</div></div>`;
  };

  // ---------- writing in a card ----------
  let fresh = '';
  let typedStep = false;
  const readText = (t: HTMLElement) => t.innerText.replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/\n$/, '').slice(0, MAX_TEXT);
  /** When writing in a card last began: the clicks that come after the tap must not move the cursor or select a word. */
  let began = 0;
  const edit = (id: string, all = false) => {
    const c = cardOf(id);
    if (!c) return;
    if (editing) finish();
    editing = id;
    began = Date.now();
    typedStep = false;
    line = '';
    chosen = new Set([id]);
    const el = els.get(id)!;
    const t = el.querySelector<HTMLElement>('.mm-t')!;
    draw();
    t.setAttribute('contenteditable', 'plaintext-only');
    if (t.contentEditable !== 'plaintext-only') t.setAttribute('contenteditable', 'true');
    t.setAttribute('role', 'textbox');
    t.setAttribute('aria-multiline', 'true');
    t.setAttribute('aria-label', 'Isi kartu');
    t.focus({ preventScroll: true });
    const r = document.createRange();
    r.selectNodeContents(t);
    if (!all) r.collapse(false);
    const s = getSelection()!;
    s.removeAllRanges();
    s.addRange(r);
    reveal(id);
    // Once more when the keyboard has come up.
    if (coarse()) window.setTimeout(() => editing === id && reveal(id), 380);
  };
  const keep = (id: string, text: string) => {
    if (cardOf(id)?.text === text) return;
    // A new card and its first words are one step; so is all the typing of one visit to a card.
    store.set(patchCard(store.get(), id, { text }), !typedStep && fresh !== id);
    typedStep = true;
  };
  function finish(): void {
    const id = editing;
    if (!id) return;
    const t = els.get(id)?.querySelector<HTMLElement>('.mm-t');
    editing = '';
    pending.cancel('text');
    if (t) {
      const text = readText(t).trim();
      t.removeAttribute('contenteditable');
      t.removeAttribute('role');
      t.removeAttribute('aria-multiline');
      t.removeAttribute('aria-label');
      if (t.contains(document.activeElement) || document.activeElement === t) t.blur();
      const c = cardOf(id);
      if (c && !text && !c.beat && !c.scene) {
        // Nothing was written: no empty cards left behind. A card made just now leaves no Undo step either.
        if (fresh === id) store.drop();
        else store.set(removeCards(store.get(), new Set([id])), !typedStep);
      } else keep(id, text);
    }
    fresh = '';
    draw();
  }
  plane.addEventListener('input', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.mm-t');
    if (!t || !editing) return;
    const id = editing;
    els.get(id)!.classList.toggle('blank', !t.textContent);
    measure();
    wiresOf([id]);
    dots();
    if (!(e as InputEvent).isComposing) pending.schedule('text', () => editing === id && keep(id, readText(t)));
  });
  plane.addEventListener('compositionend', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('.mm-t');
    const id = editing;
    if (t && id) pending.schedule('text', () => editing === id && keep(id, readText(t)));
  });
  plane.addEventListener('paste', (e) => {
    if (!editing) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain').slice(0, MAX_TEXT) ?? '');
  });
  plane.addEventListener('focusout', (e) => editing && (e.target as HTMLElement).matches('.mm-t') && window.setTimeout(() => editing && !root.contains(document.activeElement?.closest('[contenteditable]') ?? null) && finish(), 0));

  // ---------- making things ----------
  const all = () => store.get().cards.map(boxOf);
  const create = (at: { x: number; y: number }, from = '', p: Partial<MindCard> = {}) => {
    if (editing) finish();
    const c: MindCard = { id: newId(), text: '', x: Math.round(at.x), y: Math.round(at.y), ...p };
    store.set(addCards(store.get(), [c], from && cardOf(from) ? [{ id: newId(), from, to: c.id }] : []));
    fresh = c.id;
    draw();
    edit(c.id);
  };
  const grow = (id: string, side = growSide(store.get(), id)) => {
    if (editing) finish();
    const c = cardOf(id);
    if (!c) return;
    create(freeSpot(all(), boxOf(c), side, GUESS), id, c.look === 'title' ? {} : { ...(c.color ? { color: c.color } : {}) });
  };
  const addHere = () => {
    const r = viewRect(view);
    const mid = world(r.left + r.width / 2, r.top + r.height * 0.42);
    const one = chosen.size === 1 ? [...chosen][0] : '';
    if (one) return grow(one);
    const near: Box = { ...mid, w: 0, h: 0 };
    const free = !all().some((b) => hits({ ...mid, ...GUESS }, b, 10));
    create(free ? mid : freeSpot(all(), near, 'down', GUESS, 0), '', store.get().cards.length ? {} : { look: 'title' });
  };
  const choose = (ids: Iterable<string>) => {
    if (editing) finish();
    line = '';
    chosen = new Set(ids);
    draw();
  };
  const join = (a: string, b: string) => {
    const was = joined(store.get().lines, a, b);
    joining = '';
    if (!was) store.set(connect(store.get(), a, b));
    chosen = new Set();
    line = joined(store.get().lines, a, b)?.id ?? '';
    draw();
  };
  /** Cards glide to their new places, in one Undo step. */
  const settle = (at: Map<string, { x: number; y: number }>, then?: () => void) => {
    const m = store.get();
    const from = new Map(m.cards.map((c) => [c.id, { x: c.x, y: c.y }]));
    store.set(moveCards(m, at));
    if (calm() || m.cards.length > 400) {
      draw();
      return then?.();
    }
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 320);
      const e = 1 - (1 - k) ** 3;
      moving.clear();
      const now = store.get();
      if (k < 1) for (const c of now.cards) if (from.has(c.id)) moving.set(c.id, { x: from.get(c.id)!.x + (c.x - from.get(c.id)!.x) * e, y: from.get(c.id)!.y + (c.y - from.get(c.id)!.y) * e });
      for (const c of now.cards) if (els.has(c.id)) put(els.get(c.id)!, c);
      for (const l of now.lines) if (wires.has(l.id)) wire(now, l.id);
      if (k < 1) requestAnimationFrame(step);
      else dots();
    };
    requestAnimationFrame(step);
    then?.();
  };
  const tidy = () => {
    if (editing) finish();
    const at = arrange(store.get(), sizeOf, view.clientWidth < 560);
    settle(at, () => {
      const b = bounds([...at].map(([id, p]) => ({ ...p, ...sizeOf(id) })));
      const w = view.clientWidth;
      const h = view.clientHeight;
      if (!b) return;
      const z = Math.min(1, Math.max(MIN, Math.min((w - 48) / (b.right - b.left), (h - 130) / (b.bottom - b.top))));
      glide({ z, x: w / 2 - ((b.left + b.right) / 2) * z, y: (h - 50) / 2 + 6 - ((b.top + b.bottom) / 2) * z }, 320);
    });
  };
  /** A ready-made piece: laid out with real card sizes, under what is there. */
  const bring = (m: MindMap, lay: boolean) => {
    if (!m.cards.length) return;
    if (editing) finish();
    const had = store.get();
    store.set(had.cards.length ? below(had, m, sizeOf) : m);
    chosen = new Set();
    draw();
    const mine = new Set(m.cards.map((c) => c.id));
    const now = store.get();
    const part = { cards: now.cards.filter((c) => mine.has(c.id)), lines: now.lines.filter((l) => mine.has(l.from)) };
    if (lay) store.set(moveCards(now, arrange(part, sizeOf, view.clientWidth < 560)), false);
    if (had.cards.length) {
      // Measured now: move it clear of the old part.
      const nowMine = store.get().cards.filter((c) => mine.has(c.id));
      const top = bounds(nowMine.map(boxOf))!.top;
      const low = bounds(had.cards.map(boxOf))!.bottom;
      store.set(moveCards(store.get(), new Map(nowMine.map((c) => [c.id, { x: c.x, y: c.y + low + 110 - top }]))), false);
    }
    draw();
    fit();
  };
  const fromScript = (what: 'people' | 'story') => {
    const l = host.layout();
    if (!l) return;
    const s = host.script();
    const map = buildStoryMap(s?.structure, host.paragraphs(), l, host.print());
    if (what === 'people') {
      const m = peopleMap(peopleOf(host.paragraphs(), map), s?.people ?? {}, (n) => `${n} scene`);
      if (!m.cards.length) return host.say('Belum ada tokoh yang punya dialog di naskah.');
      return bring(m, false);
    }
    bring(storyMap(host.title() || 'Cerita ini', s?.beats ?? [], s?.structure, map), true);
  };

  const become = async () => {
    const list = [...chosen].map(cardOf).filter((c): c is MindCard => !!c && !!c.text.trim());
    if (!list.length) return host.say('Kartu ini masih kosong.');
    const pick = await choiceDialog({
      title: list.length > 1 ? `Jadikan ${list.length} kartu ini…` : 'Jadikan…',
      message: 'Baris pertama menjadi judul, sisanya menjadi isi. Kartunya tetap ada di sini dan terhubung.',
      choices: [
        { id: 'beat', label: list.length > 1 ? 'Beat' : 'Satu beat', hint: 'Masuk ke Beat Board', primary: true },
        { id: 'here', label: 'Scene baru di dekat kursor', hint: 'Sesudah scene yang sedang ditulis' },
        { id: 'end', label: 'Scene baru di akhir naskah' },
      ],
    });
    if (!pick) return;
    // Reading order: top to bottom, left to right.
    const rows = [...list].sort((a, b) => a.y - b.y || a.x - b.x);
    if (pick === 'beat') {
      let beats = host.script()?.beats ?? [];
      let m = store.get();
      let n = 0;
      for (const c of rows) {
        if (c.beat && beats.some((b) => b.id === c.beat)) continue;
        const { title, rest } = splitText(c.text);
        const r = addBeat(beats, '', { title, ...(rest ? { text: rest } : {}), ...(c.color ? { color: c.color } : {}), ...(c.scene ? { scenes: [c.scene] } : {}) });
        beats = r.beats;
        m = patchCard(m, c.id, { beat: r.beat.id });
        n++;
      }
      if (!n) return host.say('Sudah ada di Beat Board.');
      host.patch({ beats });
      store.set(m);
      draw();
      return host.say(`${n} beat ditambahkan ke Beat Board.`);
    }
    const v = host.view();
    if (!v) return;
    let at = Infinity;
    if (pick === 'here') {
      const cur = host.cursorPara();
      at = sceneBlocks(v.state.doc).filter((b) => b.para <= cur).length;
    }
    let m = store.get();
    for (const c of rows) {
      const { title, rest } = splitText(c.text);
      const r = insertScene(v.state, Math.min(at, sceneBlocks(v.state.doc).length), title.toUpperCase(), { title, ...(rest ? { summary: rest } : {}), ...(c.color ? { color: c.color } : {}), edited: true });
      v.dispatch(r.tr.setMeta(NOT_TYPED, true));
      m = patchCard(m, c.id, { scene: r.id });
      at++;
    }
    store.set(m);
    draw();
    host.say(rows.length > 1 ? `${rows.length} scene baru ditambahkan ke naskah. Ganti scene heading-nya dengan lokasi dan waktu.` : 'Scene baru ditambahkan ke naskah. Ganti scene heading-nya dengan lokasi dan waktu.', 5000);
  };

  // ---------- fingers and mouse ----------
  const fingers = new Map<number, { x: number; y: number }>();
  let gesture: null | { kind: 'pan' | 'pinch' | 'card' | 'wire' | 'area'; id: string; x: number; y: number; at: { x: number; y: number }; pan: typeof pan; dist: number; moved: boolean; ids: string[]; was: Map<string, { x: number; y: number }>; side?: Side; shift: boolean } = null;
  let ghost: SVGPathElement | null = null;
  let area: HTMLElement | null = null;
  let lastTap = { t: 0, x: 0, y: 0, id: '' };
  const overCard = (x: number, y: number, not = '') => {
    const p = world(x, y);
    return [...store.get().cards].reverse().find((c) => c.id !== not && hits({ ...p, w: 0, h: 0 }, boxOf(c), 8 / pan.z));
  };
  const endGesture = () => {
    ghost?.remove();
    area?.remove();
    ghost = area = null;
    gesture = null;
    root.classList.remove('mm-drag');
    root.querySelector('.mm-card.aim')?.classList.remove('aim');
  };
  view.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[contenteditable]') || t.closest('.mm-tags button') || e.button > 1) return;
    cancelAnimationFrame(gliding);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      // A second finger: whatever the first one was doing, this is looking around.
      if (gesture?.kind === 'card') {
        moving.clear();
        draw();
      }
      endGesture();
      const [a, b] = [...fingers.values()];
      gesture = { kind: 'pinch', id: '', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, at: world((a.x + b.x) / 2, (a.y + b.y) / 2), pan: { ...pan }, dist: Math.hypot(a.x - b.x, a.y - b.y), moved: true, ids: [], was: new Map(), shift: false };
      return;
    }
    if (fingers.size > 2) return;
    // Keep the editor's own focus handling out of it; a card being written is finished by the blur.
    if (!editing) e.preventDefault();
    if (editing) finish();
    if (!coarse()) view.focus({ preventScroll: true });
    view.setPointerCapture(e.pointerId);
    const dot = t.closest<HTMLElement>('.mm-dot');
    const el = t.closest<HTMLElement>('.mm-card');
    const id = dot ? [...chosen][0] : (el?.dataset.id ?? '');
    const ids = id && !dot ? (chosen.has(id) && !e.shiftKey ? [...chosen] : [id]) : [];
    gesture = {
      kind: e.button === 1 ? 'pan' : dot ? 'wire' : id ? 'card' : e.shiftKey ? 'area' : 'pan',
      id,
      x: e.clientX,
      y: e.clientY,
      at: world(e.clientX, e.clientY),
      pan: { ...pan },
      dist: 0,
      moved: false,
      ids,
      was: new Map(ids.map((x) => [x, { x: cardOf(x)!.x, y: cardOf(x)!.y }])),
      side: dot?.dataset.side as Side | undefined,
      shift: e.shiftKey,
    };
  });
  let frame = 0;
  view.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId) || !gesture) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const far = Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y);
    if (!gesture.moved && far < (e.pointerType === 'mouse' ? 4 : 9)) return;
    if (!gesture.moved) {
      gesture.moved = true;
      root.classList.add('mm-drag');
    }
    const { clientX: x, clientY: y } = e;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => step(x, y));
  });
  const step = (x: number, y: number) => {
    const g = gesture;
    if (!g) return;
    if (g.kind === 'pinch') {
      const [a, b] = [...fingers.values()];
      if (!b) return;
      const z = Math.min(MAX, Math.max(MIN, (g.pan.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(20, g.dist)));
      const p = local((a.x + b.x) / 2, (a.y + b.y) / 2);
      pan = { z, x: p.x - g.at.x * z, y: p.y - g.at.y * z };
      look();
      return dots();
    }
    if (g.kind === 'pan') {
      pan = { ...pan, x: g.pan.x + x - g.x, y: g.pan.y + y - g.y };
      return look();
    }
    const p = world(x, y);
    if (g.kind === 'card') {
      for (const [id, w] of g.was) {
        moving.set(id, { x: w.x + p.x - g.at.x, y: w.y + p.y - g.at.y });
        const c = cardOf(id);
        if (c && els.has(id)) put(els.get(id)!, c);
      }
      wiresOf(g.ids);
      return dots();
    }
    if (g.kind === 'wire') {
      const c = cardOf(g.id);
      if (!c) return;
      const to = overCard(x, y, g.id);
      root.querySelector('.mm-card.aim')?.classList.remove('aim');
      if (to) els.get(to.id)?.classList.add('aim');
      if (!ghost) {
        ghost = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        ghost.setAttribute('class', 'ghost');
        svg.appendChild(ghost);
      }
      return ghost.setAttribute('d', curve(boxOf(c), to ? boxOf(to) : { ...p, w: 0, h: 0 }).d);
    }
    // A box around several cards.
    if (!area) {
      area = document.createElement('div');
      area.className = 'mm-area';
      plane.appendChild(area);
    }
    const r = { x: Math.min(p.x, g.at.x), y: Math.min(p.y, g.at.y), w: Math.abs(p.x - g.at.x), h: Math.abs(p.y - g.at.y) };
    Object.assign(area.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, borderWidth: `${1.5 / pan.z}px` });
    for (const c of store.get().cards) els.get(c.id)?.classList.toggle('on', hits({ x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h }, boxOf(c)));
  };
  const up = (e: PointerEvent, cancel: boolean) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.delete(e.pointerId);
    const g = gesture;
    if (!g) return;
    if (g.kind === 'pinch') {
      // One finger left after a pinch goes on moving the sheet, without a jump.
      const [rest] = [...fingers.values()];
      gesture = rest ? { ...g, kind: 'pan', x: rest.x, y: rest.y, pan: { ...pan } } : null;
      if (!rest) endGesture();
      return;
    }
    cancelAnimationFrame(frame);
    if (g.moved && !cancel) step(e.clientX, e.clientY);
    const picked = g.kind === 'area' ? [...root.querySelectorAll<HTMLElement>('.mm-card.on')].map((x) => x.dataset.id!) : [];
    const aim = g.kind === 'wire' && g.moved ? overCard(e.clientX, e.clientY, g.id) : undefined;
    endGesture();
    if (cancel) {
      moving.clear();
      return draw();
    }
    if (g.moved) {
      if (g.kind === 'card') {
        const at = new Map(moving);
        moving.clear();
        if (!chosen.has(g.id)) chosen = new Set([g.id]);
        line = '';
        store.set(moveCards(store.get(), at));
        return draw();
      }
      if (g.kind === 'area') return choose([...chosen, ...picked]);
      if (g.kind === 'wire') {
        if (aim) return join(g.id, aim.id);
        const c = cardOf(g.id);
        return create(world(e.clientX, e.clientY), g.id, c?.color && c.look !== 'title' ? { color: c.color } : {});
      }
      return;
    }
    // ---- a tap ----
    const now = Date.now();
    const twice = now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 26 && lastTap.id === g.id;
    lastTap = { t: twice ? 0 : now, x: e.clientX, y: e.clientY, id: g.id };
    if (g.kind === 'wire') return grow(g.id, g.side);
    if (joining) return g.id && g.id !== joining ? join(joining, g.id) : ((joining = ''), draw());
    if (g.id) {
      if (g.shift) return choose(chosen.has(g.id) ? [...chosen].filter((x) => x !== g.id) : [...chosen, g.id]);
      // A tap on the card that is already chosen writes in it, like a second click.
      if (twice || (chosen.size === 1 && chosen.has(g.id))) return edit(g.id);
      choose([g.id]);
      // Out from under the bar that just came up, but not while a second tap may still be on its way.
      const id = g.id;
      window.setTimeout(() => !editing && !gesture && chosen.size === 1 && chosen.has(id) && reveal(id), 420);
      return;
    }
    const l = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<SVGGElement | HTMLElement>('.mm-lines g, .mm-tag');
    if (l) {
      chosen = new Set();
      line = l.dataset.id ?? l.dataset.line ?? '';
      return draw();
    }
    if (twice) return create(g.at, '', store.get().cards.length ? {} : { look: 'title' });
    choose([]);
  };
  view.addEventListener('pointerup', (e) => up(e, false));
  view.addEventListener('pointercancel', (e) => up(e, true));
  for (const ev of ['mousedown', 'mouseup', 'dblclick'] as const) view.addEventListener(ev, (e) => (!(e.target as HTMLElement).closest('[contenteditable]') || Date.now() - began < 450) && e.preventDefault());
  // Safari brings the keyboard up for a focus inside a click; the tap above may have come too early for it.
  view.addEventListener('click', () => {
    const t = editing ? els.get(editing)?.querySelector<HTMLElement>('.mm-t') : undefined;
    if (t && document.activeElement !== t) t.focus({ preventScroll: true });
  });
  view.addEventListener('gesturestart', (e) => e.preventDefault());
  view.addEventListener(
    'wheel',
    (e) => {
      if ((e.target as HTMLElement).closest('[contenteditable]') && !e.ctrlKey) return;
      e.preventDefault();
      cancelAnimationFrame(gliding);
      if (e.ctrlKey || e.metaKey) zoomAt(pan.z * Math.exp(-e.deltaY / (Math.abs(e.deltaY) > 50 ? 400 : 120)), local(e.clientX, e.clientY));
      else {
        const k = e.deltaMode === 1 ? 32 : 1;
        pan = { ...pan, x: pan.x - (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k, y: pan.y - (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k };
        look();
      }
      dots();
    },
    { passive: false },
  );

  // ---------- keyboard ----------
  const nearest = (key: string): string | undefined => {
    const list = store.get().cards;
    const me = chosen.size ? cardOf([...chosen][0]) : undefined;
    if (!me) return list[0]?.id;
    const [vx, vy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key]!;
    let best: [number, string] | undefined;
    for (const c of list) {
      const dx = c.x - me.x;
      const dy = c.y - me.y;
      const on = dx * vx + dy * vy;
      if (c.id === me.id || on <= 4) continue;
      const score = on + Math.abs(dx * vy + dy * vx) * 2;
      if (!best || score < best[0]) best = [score, c.id];
    }
    return best?.[1];
  };
  root.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const one = chosen.size === 1 ? [...chosen][0] : '';
    const done = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (mod && !e.altKey && /^[zy]$/i.test(e.key) && !editing) {
      done();
      if (/y/i.test(e.key) || e.shiftKey ? store.redo() : store.undo()) draw();
      return;
    }
    if (editing) {
      if (e.isComposing || e.keyCode === 229) return;
      const id = editing;
      if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey && !coarse())) {
        done();
        finish();
        view.focus({ preventScroll: true });
      } else if (e.key === 'Tab') {
        done();
        finish();
        if (cardOf(id)) grow(id);
      } else if (e.key === 'Enter') {
        // One kind of line break in every browser.
        done();
        document.execCommand('insertText', false, '\n');
      }
      return;
    }
    if ((e.target as HTMLElement) !== view) return;
    if (e.key === 'Tab' && one && !e.shiftKey) {
      done();
      return grow(one);
    }
    if (e.key === 'Enter' && one) {
      done();
      // Enter: a brother or sister of this card; F2 or typing writes in it.
      const up = parentOf(store.get(), one);
      if (!up) return edit(one);
      const c = cardOf(one)!;
      return create(freeSpot(all(), boxOf(c), 'down', GUESS, 18), up, c.color ? { color: c.color } : {});
    }
    if (e.key === 'F2' && one) {
      done();
      return edit(one);
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && (chosen.size || line)) {
      done();
      return void run(line ? 'cut' : 'remove');
    }
    if (e.key.startsWith('Arrow')) {
      done();
      if (mod || e.altKey) {
        const by = e.shiftKey ? 80 : 16;
        const [dx, dy] = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key]!;
        if (chosen.size) store.set(moveCards(store.get(), new Map([...chosen].map((id) => [id, { x: cardOf(id)!.x + dx, y: cardOf(id)!.y + dy }]))));
        return draw();
      }
      const to = nearest(e.key);
      if (to) {
        choose([to]);
        reveal(to);
      }
      return;
    }
    if (mod && e.key.toLowerCase() === 'a') {
      done();
      return choose(store.get().cards.map((c) => c.id));
    }
    if (mod && e.key.toLowerCase() === 'd' && chosen.size) {
      done();
      return copy();
    }
    if (!mod && !e.altKey && e.key.length === 1 && e.key !== ' ' && one) return edit(one);
  });
  const copy = () => {
    const m = store.get();
    const ids = new Map([...chosen].map((id) => [id, newId()]));
    const cards = m.cards.filter((c) => ids.has(c.id)).map(({ beat: _b, scene: _s, ...c }) => ({ ...c, id: ids.get(c.id)!, x: c.x + 36, y: c.y + 36 }));
    store.set(addCards(m, cards, m.lines.filter((l) => ids.has(l.from) && ids.has(l.to)).map((l) => ({ ...l, id: newId(), from: ids.get(l.from)!, to: ids.get(l.to)! }))));
    choose(ids.values());
  };

  // ---------- buttons ----------
  async function run(what: string): Promise<void> {
    const one = chosen.size === 1 ? [...chosen][0] : '';
    switch (what) {
      case 'add':
        return addHere();
      case 'undo':
      case 'redo':
        if (editing) finish();
        if (what === 'undo' ? store.undo() : store.redo()) draw();
        return;
      case 'in':
      case 'out': {
        const z = what === 'in' ? STEPS.find((s) => s > pan.z * 1.05) ?? MAX : [...STEPS].reverse().find((s) => s < pan.z / 1.05) ?? MIN;
        const w = view.clientWidth / 2;
        const h = view.clientHeight / 2;
        return glide({ z, x: w - ((w - pan.x) / pan.z) * z, y: h - ((h - pan.y) / pan.z) * z }, 140);
      }
      case 'fit':
        return fit();
      case 'tidy':
        return tidy();
      case 'edit':
        return one ? edit(one) : undefined;
      case 'join':
        joining = one;
        return draw();
      case 'unjoin':
        joining = '';
        return draw();
      case 'branch':
        return choose(branch(store.get(), one));
      case 'become':
        return become();
      case 'remove': {
        const n = chosen.size;
        store.set(removeCards(store.get(), chosen));
        draw();
        return host.say(n > 1 ? `${n} kartu dihapus. Tekan Urungkan untuk mengembalikannya.` : 'Kartu dihapus. Tekan Urungkan untuk mengembalikannya.');
      }
      case 'label': {
        const l = store.get().lines.find((x) => x.id === line);
        const id = line;
        const v = l && (await promptDialog({ title: 'Tulisan di garis', value: l.label ?? '', placeholder: 'Misalnya: kakak, utang budi, karena itu', ok: 'Simpan' }));
        if (v === null || v === undefined) return;
        store.set({ ...store.get(), lines: store.get().lines.map((x) => (x.id === id ? { id: x.id, from: x.from, to: x.to, ...(v.trim() ? { label: v.trim().slice(0, 80) } : {}) } : x)) });
        return draw();
      }
      case 'turn':
        store.set({ ...store.get(), lines: store.get().lines.map((x) => (x.id === line ? { ...x, from: x.to, to: x.from } : x)) });
        return draw();
      case 'cut':
        store.set({ ...store.get(), lines: store.get().lines.filter((x) => x.id !== line) });
        return draw();
      case 'blank':
        return addHere();
      case 'premise':
        return bring(startMap(host.title() || 'Ceritaku', ['Siapa tokoh utamanya?', 'Apa yang dia kejar?', 'Siapa atau apa yang menghalangi?', 'Apa yang hilang kalau dia gagal?', 'Di dunia seperti apa?', 'Apa yang berubah di akhir?'], [COLORS[5], COLORS[3], COLORS[0], COLORS[1], COLORS[4], COLORS[6]]), true);
      case 'whatif':
        return bring(startMap('Bagaimana kalau…', ['Lalu apa akibatnya?', 'Siapa yang paling rugi?', 'Apa yang paling tidak terduga?', 'Siapa yang diam-diam senang?'], [COLORS[1], COLORS[0], COLORS[6], COLORS[3]]), true);
      case 'people':
      case 'story':
        return fromScript(what);
      case 'import': {
        const pick = await choiceDialog({ title: 'Ambil dari naskah', message: 'Ditambahkan di bawah yang sudah ada.', choices: [{ id: 'people', label: 'Hubungan tokoh', hint: 'Siapa sering satu scene dengan siapa' }, { id: 'story', label: 'Peta cerita', hint: 'Act, beat, dan scene yang sudah ada' }, { id: 'premise', label: 'Bedah premis', hint: 'Enam pertanyaan tentang ceritanya' }] });
        return pick ? run(pick) : undefined;
      }
      case 'image':
        return picture();
    }
  }
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b || b.matches('.mm-dot')) return;
    if (b.dataset.go) {
      const c = cardOf(b.closest<HTMLElement>('.mm-card')!.dataset.id!);
      if (!c) return;
      if (b.dataset.go === 'beat') return host.openBeat(c.beat!);
      if (b.dataset.go === 'person') return host.openPerson(c.person!);
      const para = host.paragraphs().findIndex((p) => p.id === c.scene);
      o.leave();
      return para >= 0 ? host.jump(para) : undefined;
    }
    if (b.dataset.color !== undefined || b.dataset.look) {
      let m = store.get();
      for (const id of chosen) m = patchCard(m, id, b.dataset.look ? { look: b.dataset.look === 'idea' ? undefined : (b.dataset.look as MindCard['look']) } : { color: b.dataset.color || undefined });
      store.set(m);
      return draw();
    }
    if (b.dataset.do) void run(b.dataset.do);
  });
  // The bars keep the cursor (and the keyboard) where it is.
  for (const el of [bar, q('.mm-tools'), q('.mm-add')]) el.addEventListener('pointerdown', (e) => !coarse() && e.preventDefault());

  // ---------- a picture to send ----------
  async function picture(): Promise<void> {
    if (editing) finish();
    const m = store.get();
    const b = bounds(m.cards.map(boxOf));
    if (!b) return host.say('Belum ada yang bisa digambar.');
    await document.fonts.ready;
    const pad = 48;
    const w = b.right - b.left + pad * 2;
    const h = b.bottom - b.top + pad * 2;
    // Sharp, but within what a phone can hold.
    const k = Math.min(2, 8000 / Math.max(w, h), Math.sqrt(3.2e7 / (w * h)));
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    const g = cv.getContext('2d')!;
    const css = getComputedStyle(view);
    g.scale(k, k);
    g.fillStyle = css.backgroundColor;
    g.fillRect(0, 0, w, h);
    g.translate(pad - b.left, pad - b.top);
    for (const l of m.lines) {
      const w2 = wires.get(l.id)!;
      const ink = getComputedStyle(w2.g.querySelector('.ink')!);
      g.strokeStyle = ink.stroke;
      g.globalAlpha = Number(ink.strokeOpacity) || 1;
      g.lineWidth = 2.5;
      g.lineCap = 'round';
      g.stroke(new Path2D(w2.g.querySelector('.ink')!.getAttribute('d')!));
      g.globalAlpha = 1;
    }
    const write = (el: HTMLElement, x: number, y: number, wide: number) => {
      const c = getComputedStyle(el);
      g.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
      g.fillStyle = c.color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const step = parseFloat(c.lineHeight);
      const rows: string[] = [];
      for (const para of (el.textContent ?? '').split('\n')) {
        let row = '';
        for (const word of para.split(/(?<=\s)/)) {
          if (row && g.measureText((row + word).trimEnd()).width > wide + 1) {
            rows.push(row.trimEnd());
            row = word;
          } else row += word;
          // One word wider than the card.
          while (g.measureText(row).width > wide + 1 && row.length > 1) {
            let n = row.length;
            while (n > 1 && g.measureText(row.slice(0, n)).width > wide + 1) n--;
            rows.push(row.slice(0, n));
            row = row.slice(n);
          }
        }
        rows.push(row.trimEnd());
      }
      rows.forEach((r, i) => g.fillText(r, x, y + (i - (rows.length - 1) / 2) * step));
    };
    for (const w2 of wires.values())
      if (w2.tag) {
        const at = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(w2.tag.style.transform)!;
        const [x, y] = [Number(at[1]), Number(at[2])];
        g.fillStyle = getComputedStyle(w2.tag).backgroundColor;
        g.beginPath();
        g.roundRect(x - w2.tag.offsetWidth / 2, y - w2.tag.offsetHeight / 2, w2.tag.offsetWidth, w2.tag.offsetHeight, 8);
        g.fill();
        write(w2.tag, x, y, w2.tag.offsetWidth);
      }
    for (const c of m.cards) {
      const el = els.get(c.id)!;
      const r = boxOf(c);
      const s = getComputedStyle(el);
      g.beginPath();
      g.roundRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, parseFloat(s.borderRadius));
      g.fillStyle = s.backgroundColor;
      g.fill();
      if (parseFloat(s.borderWidth)) {
        g.strokeStyle = s.borderColor;
        g.lineWidth = 1.5;
        g.stroke();
      }
      const t = el.querySelector<HTMLElement>('.mm-t')!;
      write(t, r.x, r.y, t.clientWidth - parseFloat(getComputedStyle(t).paddingLeft) * 2);
    }
    const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'));
    if (blob) await host.saveImage(blob);
    else host.say('Gambarnya terlalu besar untuk perangkat ini.');
  }

  store.onChange((other) => {
    if (other) {
      // What was being written belongs to the script that was here (stored by flush() before it left), not to this one.
      pending.cancel('text');
      const t = els.get(editing)?.querySelector<HTMLElement>('.mm-t');
      editing = joining = line = fresh = '';
      chosen = new Set();
      t?.removeAttribute('contenteditable');
      if (root.offsetParent !== null) return void board.show();
    }
    // Changed on the other board, by Undo, or by a feature elsewhere.
    if (root.offsetParent !== null && !gesture?.moved && store.get() !== drawn && !editing) draw();
  });
  // Cards were measured with another font, or the board got another size.
  void document.fonts?.ready.then(() => root.offsetParent !== null && draw());
  let wide = 0;
  new ResizeObserver(() => {
    const w = view.clientWidth;
    if (!w || w === wide) return;
    if (wide) pan = { ...pan, x: pan.x + (w - wide) / 2 };
    wide = w;
    look();
    dots();
  }).observe(view);

  const board: Board = {
    show() {
      const was = places.get(o.key + host.scriptId());
      draw();
      if (was && was.z) {
        pan = { ...was };
        look();
        dots();
        // Nothing of the map on this screen (another size, another device's layout): show all of it.
        const r = { x: (view.clientWidth / 2 - pan.x) / pan.z, y: (view.clientHeight / 2 - pan.y) / pan.z, w: view.clientWidth / pan.z, h: view.clientHeight / pan.z };
        if (store.get().cards.length && !all().some((b) => hits(b, r))) fit(0);
      } else {
        look();
        fit(0);
      }
    },
    refresh() {
      if (root.offsetParent !== null && !editing && !gesture) draw();
    },
    flush() {
      if (!editing) return;
      const t = els.get(editing)?.querySelector<HTMLElement>('.mm-t');
      pending.cancel('text');
      if (t) keep(editing, readText(t));
    },
    run: (what) => void run(what),
    escape() {
      if (editing) finish();
      else if (joining) {
        joining = '';
        draw();
      } else if (chosen.size || line) choose([]);
      else return false;
      return true;
    },
  };
  return board;
}

/** The full screen. */
export function initMind(host: MindHost, store: MindStore): Screen {
  const root = document.querySelector<HTMLElement>('#mind')!;
  const railBtn = () => document.querySelector('.rail [data-rail="mind"]');
  const back = new BackLayer(() => close());
  const board = mindBoard(root.querySelector<HTMLElement>('.mm-root')!, host, store, { leave: () => close(), key: 'full ' });
  function close(): void {
    if (root.hidden) return;
    board.flush();
    board.escape();
    back.closed();
    railBtn()?.setAttribute('aria-pressed', 'false');
    root.hidden = true;
    document.body.classList.remove('cards-open');
    if (matchMedia('(pointer: fine)').matches) host.view()?.focus();
  }
  root.querySelector('.cards-close')!.addEventListener('click', close);
  root.querySelectorAll<HTMLElement>('.cards-head [data-mm]').forEach((b) => b.addEventListener('click', () => board.run(b.dataset.mm!)));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && !board.escape()) close();
  });
  return {
    open() {
      back.opened();
      railBtn()?.setAttribute('aria-pressed', 'true');
      root.hidden = false;
      document.body.classList.add('cards-open');
      board.show();
      showTip(root);
      if (matchMedia('(pointer: fine)').matches) root.querySelector<HTMLElement>('.mm-view')!.focus({ preventScroll: true });
    },
    close,
    refresh: () => !root.hidden && board.refresh(),
    flush: () => board.flush(),
    isOpen: () => !root.hidden,
  };
}
