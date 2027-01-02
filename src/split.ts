// Split screen (tablet and laptop): the script on one side, and on the other side another part of it, a note, the scene
// cards, one character, or another script. The second side never holds a second editor of the script: it shows the same
// document read-only and only redraws the paragraphs that changed, so nothing can be typed in two places at once.

import { DOMSerializer, type Node as PMNode } from 'prosemirror-model';
import { CARD_COLORS } from './cards';
import { setSceneCard } from './editor/scenes';
import { schema, scriptToDoc } from './editor/schema';
import { icon } from './icons';
import { pageName } from './layout/paginate';
import { sceneLabel } from './model/elements';
import { peopleOf, withPerson } from './model/people';
import { buildStoryMap, type MapScene, type StoryMap } from './model/structure';
import { paragraphText, type NoteDoc, type Paragraph, type Person, type Script } from './model/types';
import { PendingWrites } from './pending';
import { pickScenes } from './scenepick';
import { sceneAt } from './position';
import { mindBoard, type MindHost, type MindStore } from './mind';
import { autosize, esc, hex, pages } from './ui';

type Tab = 'script' | 'notes' | 'cards' | 'people' | 'mind';
const TABS: [Tab, string][] = [
  ['script', 'Naskah'],
  ['notes', 'Catatan'],
  ['cards', 'Cards'],
  ['people', 'Tokoh'],
  ['mind', 'Mind Map'],
];

export interface SplitHost extends MindHost {
  /** Other scripts on this device, newest first. */
  others(): Promise<{ id: string; title: string; script: Script }[]>;
  docs: {
    list(): NoteDoc[];
    /** Keep a text box on this document: what is typed anywhere else in the same document shows here too. */
    bind(box: HTMLTextAreaElement, id: string): void;
    add(): Promise<string | null>;
  };
  /** Put the side panel away while both halves need its room; `false` brings it back. */
  tuck(on: boolean): void;
  openScreen(name: 'cards' | 'people' | 'mind', who?: string): void;
}

interface Saved {
  on: boolean;
  tab: Tab;
  /** Share of the width (side by side) and of the height (one above the other). */
  w: number;
  h: number;
  doc: string;
}
const KEY = 'kinotura:split';
const FIRST: Saved = { on: false, tab: 'script', w: 0.42, h: 0.42, doc: 'private' };
/** Smallest useful halves, in px. */
const MIN = { script: 360, pane: 270, above: 190, below: 150 };
/** Side by side needs this much; a screen standing up gets one above the other instead. */
const WIDE = 760;

const load = (): Saved => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    const share = (x: unknown, d: number) => (typeof x === 'number' && x > 0.1 && x < 0.9 ? x : d);
    return { on: !!v.on, tab: TABS.some(([t]) => t === v.tab) ? v.tab! : 'script', w: share(v.w, FIRST.w), h: share(v.h, FIRST.h), doc: typeof v.doc === 'string' ? v.doc : 'private' };
  } catch {
    return { ...FIRST };
  }
};

/** Who is speaking at this paragraph (also in the lines of action right after a speech: the last speaker). */
export function speakerAt(ps: Paragraph[], at: number): string {
  for (let i = Math.min(at, ps.length - 1); i >= 0 && ps[i].type !== 'scene'; i--)
    if (ps[i].type === 'character') return paragraphText(ps[i]).replace(/\s*\(.*$/, '').trim().toUpperCase();
  return '';
}

const serializer = DOMSerializer.fromSchema(schema);
function drawParagraph(n: PMNode): HTMLElement {
  const el = serializer.serializeNode(n) as HTMLElement;
  // Nothing here goes back into the script: no ids or Final Draft data that a copy could bring along.
  for (const a of ['data-fdx', 'data-id', 'data-label', 'data-rev']) el.removeAttribute(a);
  el.classList.remove('el-dual');
  if (!n.content.size) el.appendChild(document.createElement('br'));
  return el;
}

export function initSplit(root: HTMLElement, bar: HTMLElement, ideas: MindStore, host: SplitHost) {
  const work = root.parentElement!;
  const s = load();
  const store = () => localStorage.setItem(KEY, JSON.stringify(s));
  const pending = new PendingWrites();
  root.innerHTML = `
    <div class="sp-head"><div class="seg sp-tabs" role="tablist" aria-label="Isi sisi kedua">${TABS.map(([t, l]) => `<button type="button" role="tab" data-tab="${t}">${l}</button>`).join('')}</div><button type="button" class="ib" data-x aria-label="Tutup layar terbagi" title="Tutup">${icon('close')}</button></div>
    <div class="sp-sub"></div>
    <div class="sp-body"></div>`;
  const sub = root.querySelector<HTMLElement>('.sp-sub')!;
  const body = root.querySelector<HTMLElement>('.sp-body')!;

  // ---------- room for both ----------
  let shape: 'side' | 'stacked' | 'none' = 'none';
  const shapeNow = (): typeof shape => {
    if (matchMedia('(max-width: 640px)').matches) return 'none';
    // By the window, not by what the keyboard leaves of it: typing must not turn the halves around.
    const de = document.documentElement;
    if (de.clientWidth < de.clientHeight) return 'stacked';
    return de.clientWidth - 76 >= WIDE ? 'side' : 'none';
  };
  const shown = () => s.on && shape !== 'none';
  const place = () => {
    const side = shape === 'side';
    const room = side ? work.clientWidth : work.clientHeight;
    const [a, b] = side ? [MIN.script, MIN.pane] : [MIN.above, MIN.below];
    // Too tight for both (keyboard up on a small tablet): the script comes first.
    const size = Math.round(Math.max(Math.min(room * (side ? s.w : s.h), room - a), Math.min(b, room * 0.45)));
    work.style.setProperty('--sp', `${size}px`);
    document.documentElement.style.setProperty('--sp-x', shown() && side ? `${size}px` : '0px');
    document.documentElement.style.setProperty('--sp-y', shown() && !side ? `${size}px` : '0px');
    bar.setAttribute('aria-valuenow', String(Math.round((1 - size / Math.max(1, room)) * 100)));
    bar.setAttribute('aria-orientation', side ? 'vertical' : 'horizontal');
    fitReader();
  };
  const apply = () => {
    shape = shapeNow();
    const on = shown();
    document.body.classList.toggle('split-side', on && shape === 'side');
    document.body.classList.toggle('split-stacked', on && shape === 'stacked');
    document.body.classList.toggle('can-split', shape !== 'none');
    root.hidden = bar.hidden = !on;
    document.querySelectorAll('[data-action="split"]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    // The panel, the script and the second side together do not fit on an iPad or a small laptop.
    host.tuck(on && document.documentElement.clientWidth < 1500);
    place();
    if (on) draw();
    else forget();
  };
  let lastShape = '';
  new ResizeObserver(() => {
    const now = shapeNow();
    if (now !== lastShape) {
      lastShape = now;
      return apply();
    }
    if (shown()) place();
  }).observe(work);

  // ---------- the bar between them ----------
  const setShare = (share: number) => {
    const side = shape === 'side';
    const room = side ? work.clientWidth : work.clientHeight;
    const [a, b] = side ? [MIN.script, MIN.pane] : [MIN.above, MIN.below];
    const v = Math.min(Math.max(share, b / room), 1 - a / room);
    if (side) s.w = v;
    else s.h = v;
    place();
  };
  bar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    document.body.classList.add('split-drag');
    const box = work.getBoundingClientRect();
    const move = (m: PointerEvent) => setShare(shape === 'side' ? (box.right - m.clientX) / box.width : (box.bottom - m.clientY) / box.height);
    const up = () => {
      bar.removeEventListener('pointermove', move);
      document.body.classList.remove('split-drag');
      store();
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up, { once: true });
    bar.addEventListener('pointercancel', up, { once: true });
  });
  bar.addEventListener('dblclick', () => {
    setShare(FIRST[shape === 'side' ? 'w' : 'h']);
    store();
  });
  bar.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: 0.03, ArrowUp: 0.03, ArrowRight: -0.03, ArrowDown: -0.03 }[e.key];
    if (!by) return;
    e.preventDefault();
    setShare((shape === 'side' ? s.w : s.h) + by);
    store();
  });

  // ---------- a part of the script, read only ----------
  let other: { id: string; title: string; doc: PMNode; script: Script } | null = null;
  const reader = document.createElement('div');
  reader.className = 'sp-read';
  reader.tabIndex = 0;
  const text = document.createElement('div');
  text.className = 'script';
  text.lang = 'id';
  const chosen = document.createElement('div');
  chosen.className = 'sp-chosen';
  chosen.hidden = true;
  let nodes: PMNode[] = [];
  let els: HTMLElement[] = [];
  let heads: number[] = [];
  let marksKey = '';
  /** What is at the top of the reader: it stays there when lines above it come or go. */
  let anchor: { el: HTMLElement; dy: number } | null = null;
  let pick = -1;

  const fitReader = () => {
    const w = reader.clientWidth;
    // 36em of text (6in) plus room for the scene numbers; never larger than on paper.
    if (w) reader.style.fontSize = `${Math.min(16, Math.max(9.5, w / 42)).toFixed(2)}px`;
  };
  const topIndex = (): number => {
    const y = reader.scrollTop + 4;
    let lo = 0;
    let hi = els.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (els[mid].offsetTop + els[mid].offsetHeight > y) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  };
  const note = () => {
    const el = els[topIndex()];
    anchor = el ? { el, dy: el.offsetTop - reader.scrollTop } : null;
  };
  let noting = 0;
  reader.addEventListener(
    'scroll',
    () => {
      cancelAnimationFrame(noting);
      noting = requestAnimationFrame(() => {
        note();
        nameScene();
      });
    },
    { passive: true },
  );
  const nameScene = () => {
    const b = sub.querySelector<HTMLElement>('[data-do="scene"] span');
    if (!b) return;
    // The heading itself counts as soon as it is near the top.
    const at = els.length ? topIndex() : 0;
    const k = sceneAt(heads, els[at] && els[at].offsetTop - reader.scrollTop < 40 ? at + 1 : at);
    const h = heads[k];
    b.innerHTML = h === undefined ? 'Awal naskah' : `<em>${esc(els[h].dataset.no ?? '')}</em>${esc(nodes[h].textContent.toUpperCase() || '(scene tanpa heading)')}`;
  };
  const showAt = (i: number) => {
    const el = els[i];
    if (!el) return;
    reader.scrollTop = Math.max(0, el.offsetTop - 14);
    note();
    nameScene();
  };
  const choose = (i: number) => {
    els[pick]?.classList.remove('sp-sel');
    pick = i;
    chosen.hidden = i < 0;
    if (i < 0) return;
    els[i].classList.add('sp-sel');
    chosen.innerHTML = `${other ? '' : `<button type="button" class="pill" data-do="go">${icon('pad')} Tulis di sini</button>`}<button type="button" class="pill" data-do="copy">${icon('copy')} Salin baris</button><button type="button" class="ib" data-do="none" aria-label="Batal memilih">${icon('close')}</button>`;
  };
  text.addEventListener('click', (e) => {
    if (!getSelection()?.isCollapsed) return;
    const p = (e.target as HTMLElement).closest<HTMLElement>('p.el');
    const i = p ? els.indexOf(p) : -1;
    choose(i === pick ? -1 : i);
  });

  const drawScript = () => {
    const doc = other?.doc ?? host.view()?.state.doc;
    if (!doc) return;
    const next: PMNode[] = [];
    doc.forEach((n) => next.push(n));
    // ProseMirror keeps the very same object for a paragraph that did not change.
    let a = 0;
    while (a < nodes.length && a < next.length && nodes[a] === next[a]) a++;
    let z = 0;
    while (z < nodes.length - a && z < next.length - a && nodes[nodes.length - 1 - z] === next[next.length - 1 - z]) z++;
    if (a !== nodes.length || a !== next.length) {
      if (pick >= a) choose(-1);
      const fresh = next.slice(a, next.length - z).map(drawParagraph);
      const before = els[els.length - z] ?? null;
      const old = els.splice(a, els.length - z - a, ...fresh);
      const frag = document.createDocumentFragment();
      frag.append(...fresh);
      if (anchor && old.includes(anchor.el)) anchor.el = fresh[Math.min(old.indexOf(anchor.el), fresh.length - 1)] ?? before ?? els[a - 1];
      text.insertBefore(frag, before);
      old.forEach((el) => el.remove());
      nodes = next;
      heads = nodes.flatMap((n, i) => (n.attrs.type === 'scene' ? [i] : []));
    }
    // Scene numbers and where each page begins.
    const print = other ? other.script.print : host.print();
    const l = other ? undefined : host.layout();
    const starts: [number, string][] = [];
    if (l) {
      const seen = new Set<number>();
      l.pages.forEach((p, i) => {
        const first = p.lines.find((x) => x && !seen.has(x.para) && x.kind !== 'continued');
        p.lines.forEach((x) => x && seen.add(x.para));
        if (first && i) starts.push([first.para, pageName(l, i)]);
      });
    }
    const numbers = heads.map((h, k) => sceneLabel({ extraAttrs: nodes[h].attrs.extraAttrs ?? undefined }, k + 1, print));
    const key = `${numbers.join()}|${starts.join(';')}|${heads.join()}`;
    if (key !== marksKey) {
      marksKey = key;
      heads.forEach((h, k) => (els[h].dataset.no = numbers[k]));
      text.querySelectorAll('.sp-page').forEach((x) => x.remove());
      for (const [i, name] of starts) {
        const m = document.createElement('div');
        m.className = 'sp-page';
        m.textContent = `Halaman ${name}`;
        els[i]?.before(m);
      }
    }
    if (anchor?.el.isConnected) {
      const now = anchor.el.offsetTop - anchor.dy;
      if (Math.abs(now - reader.scrollTop) > 1) reader.scrollTop = now;
    }
    nameScene();
  };
  const emptyScript = () => {
    nodes = [];
    els = [];
    heads = [];
    marksKey = '';
    anchor = null;
    pick = -1;
    chosen.hidden = true;
    text.replaceChildren();
  };
  const scenesOf = (): MapScene[] =>
    heads.map((h, k) => ({ para: h, id: String(h), number: els[h].dataset.no ?? String(k + 1), heading: nodes[h].textContent.toUpperCase(), page: pageAt(h), start: 0, length: 0, act: -1, seq: -1 }));
  const pageAt = (para: number): string => {
    const l = other ? undefined : host.layout();
    const i = l?.pages.findIndex((p) => p.lines.some((x) => x && x.para >= para)) ?? -1;
    return l && i >= 0 ? pageName(l, i) : '–';
  };

  // ---------- small menus under a button ----------
  const menu = document.createElement('div');
  menu.className = 'mark-pop sp-menu';
  menu.hidden = true;
  const closeMenu = () => (menu.hidden = true);
  const openMenu = (items: { id: string; label: string; hint?: string; on?: boolean; ic?: string; dot?: string }[], choice: (id: string) => void) => {
    menu.innerHTML = items.map((x) => `<button type="button" data-id="${esc(x.id)}" aria-pressed="${!!x.on}">${x.dot ? `<i class="pp-dot" style="--c:${x.dot}"></i>` : x.ic ? icon(x.ic) : ''}<span><b>${esc(x.label)}</b>${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</span>${x.on ? icon('check') : ''}</button>`).join('');
    menu.hidden = false;
    menu.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
      if (!b) return;
      closeMenu();
      choice(b.dataset.id!);
    };
    menu.scrollTop = 0;
    menu.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  document.addEventListener('pointerdown', (e) => !menu.hidden && !menu.contains(e.target as Node) && !(e.target as HTMLElement).closest('.sp-sub [data-menu]') && closeMenu(), true);

  // ---------- cards ----------
  const list = document.createElement('div');
  list.className = 'sp-list';
  let cardsKey = '';
  let map: StoryMap | undefined;
  const readMap = (): StoryMap | undefined => {
    const l = host.layout();
    return l ? buildStoryMap(host.script()?.structure, host.paragraphs(), l, host.print()) : undefined;
  };
  const drawCards = () => {
    map = readMap();
    const ps = host.paragraphs();
    const key = JSON.stringify(map?.scenes.map((x) => [x.id, x.number, x.heading, x.page, x.length, ps[x.para].card]));
    if (key !== cardsKey || body.firstChild !== list) {
      cardsKey = key;
      list.className = 'sp-list';
      list.innerHTML = map?.scenes.length
        ? map.scenes
            .map((x) => {
              const c = ps[x.para].card;
              return `<article class="sp-card" data-id="${esc(x.id)}" data-para="${x.para}" style="--card:${CARD_COLORS.some((k) => k.color === c?.color) ? c!.color : hex(c?.color) ?? 'var(--line)'}"><button type="button" data-para="${x.para}" title="Buka scene ini di naskah"><span class="num">${esc(x.number)}</span><b>${esc(x.heading || '(scene tanpa heading)')}</b></button>${c?.title ? `<strong>${esc(c.title)}</strong>` : ''}<textarea rows="1" placeholder="Ringkasan scene…" aria-label="Ringkasan scene ${esc(x.number)}">${esc(c?.summary ?? '')}</textarea><small>hal. ${esc(x.page)} · ${pages(x.length)}</small></article>`;
            })
            .join('')
        : '<p class="sp-none">Belum ada scene. Tulis scene heading di naskah, kartunya muncul di sini.</p>';
      body.replaceChildren(list);
      autosize(...list.querySelectorAll('textarea'));
    }
    markScene(true);
  };
  let here = -2;
  let touched = 0;
  const markScene = (force = false) => {
    if (!map) return;
    const k = sceneAt(map.scenes.map((x) => x.para), host.cursorPara());
    if (k === here && !force) return;
    here = k;
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const el = list.children[k];
    if (!el?.matches('.sp-card')) return;
    el.setAttribute('aria-current', 'true');
    // Follow the writing, but never pull the list away from a hand that is using it.
    if (Date.now() - touched > 4000) el.scrollIntoView({ block: 'nearest' });
  };
  for (const ev of ['pointerdown', 'wheel', 'touchmove', 'input'] as const) body.addEventListener(ev, () => (touched = Date.now()), { passive: true });

  // ---------- one character ----------
  /** '' = whoever speaks at the cursor. */
  let who = '';
  let shownWho = '';
  let personKey = '';
  const person = (): Record<string, Person> => host.script()?.people ?? {};
  const drawPerson = () => {
    map = readMap();
    const ps = host.paragraphs();
    const stats = map ? peopleOf(ps, map) : [];
    const at = speakerAt(ps, host.cursorPara());
    const name = [who, at, shownWho].find((n) => stats.some((x) => x.name === n)) ?? stats[0]?.name ?? '';
    shownWho = name;
    const b = sub.querySelector<HTMLElement>('[data-do="who"] span');
    if (b) b.innerHTML = name ? `<em>${who ? '' : 'Di kursor'}</em>${esc(name)}` : 'Tokoh';
    const p = stats.find((x) => x.name === name);
    const me = person()[name] ?? {};
    // The speeches around the cursor: how they sounded just before, and what comes next.
    const cur = host.cursorPara();
    const k = p ? p.lines.findIndex((l) => l.para > cur) : -1;
    const near = p ? (k < 0 ? p.lines.slice(-24) : p.lines.slice(Math.max(0, k - 18), k + 6)) : [];
    const key = JSON.stringify([name, me, p?.words, near]);
    if (key === personKey && body.firstChild === list) return;
    personKey = key;
    list.className = 'sp-list sp-person';
    if (!p) list.innerHTML = '<p class="sp-none">Tokoh muncul di sini begitu punya dialog di naskah.</p>';
    else {
      let scene = -2;
      const field = (f: string, l: string, ph: string, v = '') => `<label class="sp-f">${l}<textarea rows="1" data-f="${f}" placeholder="${ph}">${esc(v)}</textarea></label>`;
      list.innerHTML = `<p class="sp-facts">${hex(me.color) ? `<i class="pp-dot" style="--c:${me.color}"></i>` : ''}${p.words.toLocaleString('id-ID')} kata · ${p.appears.length} scene<button type="button" class="linkish" data-do="person">Halaman lengkap</button></p>
        ${field('want', 'Yang dia kejar', 'Tujuan yang dia sadari', me.want)}${field('need', 'Yang dia butuhkan', 'Hal yang belum dia sadari', me.need)}${field('notes', 'Catatan', 'Latar belakang, rahasia, hubungan', me.notes)}
        <h3>Dialog di sekitar kursor</h3><div class="sp-lines">${near
          .map((l) => {
            const head = l.scene !== scene && l.scene >= 0 ? `<h4><span class="num">${esc(map!.scenes[l.scene].number)}</span>${esc(map!.scenes[l.scene].heading)}</h4>` : '';
            scene = l.scene;
            return `${head}<button type="button" class="pp-line" data-para="${l.para}">${esc(l.text)}</button>`;
          })
          .join('')}</div>`;
    }
    body.replaceChildren(list);
    autosize(...list.querySelectorAll('textarea'));
  };
  list.addEventListener('input', (e) => {
    const t = e.target as HTMLTextAreaElement;
    autosize(t);
    if (t.dataset.f) {
      const name = shownWho;
      const f = t.dataset.f as 'want' | 'need' | 'notes';
      pending.schedule(`${name}:${f}`, () => host.patch({ people: withPerson(person(), name, { [f]: t.value }) }));
      return;
    }
    const id = t.closest<HTMLElement>('.sp-card')?.dataset.id;
    if (!id) return;
    pending.schedule(id, () => {
      const view = host.view();
      const card = host.paragraphs().find((x) => x.id === id)?.card;
      const tr = view && setSceneCard(view.state, id, { ...card, summary: t.value });
      if (tr) view!.dispatch(tr);
    });
  });
  // Written as soon as the field is left, and drawn again if something waited for it.
  list.addEventListener('focusout', () => {
    pending.flush();
    refresh(0);
  });
  list.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t) return;
    if (t.dataset.do === 'person') return host.openScreen('people', shownWho);
    if (t.dataset.para) host.jump(Number(t.dataset.para));
  });

  // ---------- a note ----------
  const box = document.createElement('textarea');
  box.className = 'sp-note';
  let boxDoc = '';
  const drawNote = () => {
    const all = host.docs.list();
    const doc = all.find((d) => d.id === s.doc) ?? all[0];
    const b = sub.querySelector<HTMLElement>('[data-do="doc"] span');
    if (b) b.textContent = doc.title || 'Tanpa nama';
    box.setAttribute('aria-label', doc.title);
    box.placeholder = doc.kind === 'private' ? 'Catatan pribadi proyek ini: ide, riset, potongan dialog. Tidak ikut dicetak dan tidak masuk .fdx.' : 'Tulis di sini…';
    if (boxDoc !== doc.id || body.firstChild !== box) {
      boxDoc = doc.id;
      body.replaceChildren(box);
      host.docs.bind(box, doc.id);
    } else if (document.activeElement !== box && box.value !== doc.text) box.value = doc.text;
  };

  // ---------- the mind map, smaller ----------
  const mapBox = document.createElement('div');
  const board = mindBoard(mapBox, host, ideas, { leave: () => {}, key: 'split ' });
  const drawMind = () => {
    if (body.firstChild === mapBox) return board.refresh();
    body.replaceChildren(mapBox);
    board.show();
  };

  // ---------- everything together ----------
  const pickBtn = (d: string, ic: string, label: string, title: string, isMenu = true) => `<button type="button" class="sp-pick" data-do="${d}" ${isMenu ? 'data-menu' : ''} title="${title}">${icon(ic)}<span>${label}</span>${icon('down')}</button>`;
  let subFor = '';
  const drawSub = () => {
    const key = `${s.tab}|${other?.id ?? ''}`;
    if (key === subFor) return;
    subFor = key;
    closeMenu();
    sub.innerHTML =
      s.tab === 'script'
        ? `${pickBtn('source', other ? 'library' : 'script', esc(other ? other.title || 'Tanpa judul' : 'Naskah ini'), 'Naskah yang ditampilkan')}${pickBtn('scene', 'scenes', 'Awal naskah', 'Pilih scene', false)}<span class="sp-step"><button type="button" class="ib" data-do="prev" aria-label="Scene sebelumnya" title="Scene sebelumnya">${icon('up')}</button><button type="button" class="ib" data-do="next" aria-label="Scene berikutnya" title="Scene berikutnya">${icon('down')}</button></span>`
        : s.tab === 'notes'
          ? `${pickBtn('doc', 'pad', '', 'Pilih dokumen')}<button type="button" class="ib" data-do="add" aria-label="Dokumen baru" title="Dokumen baru">${icon('plus')}</button>`
          : s.tab === 'people'
            ? pickBtn('who', 'character', '', 'Pilih tokoh')
            : s.tab === 'mind'
              ? `<button type="button" class="ib" data-do="mm-tidy" aria-label="Rapikan" title="Rapikan letak semua kartu">${icon('tidy')}</button><button type="button" class="ib" data-do="mm-import" aria-label="Ambil dari naskah" title="Ambil dari naskah">${icon('script')}</button><button type="button" class="linkish sp-end" data-do="mind">Layar penuh</button>`
            : `<span class="sp-hint">Scene di kursor ditandai. Ketuk judulnya untuk ke sana.</span><button type="button" class="linkish" data-do="cards">Semua Cards</button>`;
  };
  const draw = () => {
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === s.tab)));
    drawSub();
    if (s.tab === 'script') {
      const first = body.firstChild !== reader;
      if (first) {
        reader.replaceChildren(text);
        body.replaceChildren(reader, chosen);
        fitReader();
      }
      const fresh = !nodes.length;
      drawScript();
      // First time: the scene before the one being written is what a writer most often wants to look at.
      if (fresh && !other) showAt(heads[Math.max(0, sceneAt(heads, host.cursorPara()) - 1)] ?? 0);
      else if (first && anchor) reader.scrollTop = anchor.el.offsetTop - anchor.dy;
    } else if (s.tab === 'notes') drawNote();
    else if (s.tab === 'cards') drawCards();
    else if (s.tab === 'mind') drawMind();
    else drawPerson();
  };
  const forget = () => {
    closeMenu();
    emptyScript();
    body.replaceChildren();
    cardsKey = personKey = subFor = '';
  };
  const typing = () => !!document.activeElement?.matches('textarea') && body.contains(document.activeElement);
  let timer: number | undefined;
  /** After a change in the script or its data: soon, once, and never under somebody's fingers. */
  function refresh(wait = 60): void {
    if (!shown()) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (shown() && !document.body.classList.contains('split-drag') && (s.tab === 'script' || s.tab === 'notes' || s.tab === 'mind' || !typing())) draw();
    }, wait);
  }

  root.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (mapBox.contains(b)) return;
    if (b.matches('[data-x]')) return setOn(false);
    if (b.dataset.tab) {
      pending.flush();
      s.tab = b.dataset.tab as Tab;
      store();
      closeMenu();
      draw();
      if (s.tab === 'people') body.scrollTop = 0;
      return;
    }
    const wasOpen = !menu.hidden;
    switch (b.dataset.do) {
      case 'scene': {
        const list = scenesOf();
        const at = sceneAt(heads, topIndex() + 1);
        const got = await pickScenes({ title: 'Lompat ke scene', scenes: list, selected: heads[at] === undefined ? [] : [String(heads[at])], multi: false });
        return got?.length ? showAt(Number(got[0])) : undefined;
      }
      case 'prev':
      case 'next': {
        const at = topIndex();
        const i = b.dataset.do === 'next' ? heads.find((h) => els[h].offsetTop - 14 > reader.scrollTop + 1) : [...heads].reverse().find((h) => h < at || els[h].offsetTop - 14 < reader.scrollTop - 1);
        return showAt(i ?? (b.dataset.do === 'next' ? heads[heads.length - 1] ?? 0 : 0));
      }
      case 'source': {
        if (wasOpen) return closeMenu();
        const all = await host.others();
        return openMenu(
          [{ id: '', label: 'Naskah ini', hint: 'Ikut berubah saat kamu menulis', on: !other, ic: 'script' }, ...all.slice(0, 40).map((x) => ({ id: x.id, label: x.title || 'Tanpa judul', on: other?.id === x.id, ic: 'library' }))],
          (id) => {
            const x = all.find((y) => y.id === id);
            emptyScript();
            other = x ? { ...x, doc: scriptToDoc(x.script) } : null;
            draw();
            if (other) reader.scrollTop = 0;
          },
        );
      }
      case 'doc':
        if (wasOpen) return closeMenu();
        return openMenu(
          host.docs.list().map((d) => ({ id: d.id, label: d.title || 'Tanpa nama', hint: d.text.trim().slice(0, 60), on: d.id === boxDoc, ic: d.kind === 'private' ? 'pad' : 'note' })),
          (id) => {
            s.doc = id;
            store();
            drawNote();
          },
        );
      case 'add': {
        const id = await host.docs.add();
        if (!id) return;
        s.doc = id;
        store();
        return drawNote();
      }
      case 'who': {
        if (wasOpen) return closeMenu();
        const stats = map ? peopleOf(host.paragraphs(), map) : [];
        return openMenu(
          [{ id: '', label: 'Tokoh di kursor', hint: 'Berganti mengikuti dialog yang sedang ditulis', on: !who, ic: 'cursor' }, ...stats.map((x) => ({ id: x.name, label: x.name, hint: `${x.appears.length} scene`, on: who === x.name, dot: hex(person()[x.name]?.color) ?? 'var(--line)' }))],
          (id) => {
            pending.flush();
            who = id;
            if (!id) shownWho = '';
            drawPerson();
            body.scrollTop = 0;
          },
        );
      }
      case 'cards':
      case 'mind':
        return host.openScreen(b.dataset.do);
      case 'mm-tidy':
      case 'mm-import':
        return board.run(b.dataset.do.slice(3));
      case 'go': {
        const i = pick;
        choose(-1);
        return host.jump(i);
      }
      case 'copy':
        await navigator.clipboard?.writeText(nodes[pick]?.textContent ?? '').then(() => host.say('Baris disalin.'), () => host.say('Baris tidak bisa disalin di perangkat ini.'));
        return choose(-1);
      case 'none':
        return choose(-1);
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (!menu.hidden) return void closeMenu();
    if (pick >= 0) return choose(-1);
    if (s.tab === 'mind' && board.escape()) return;
    if (matchMedia('(pointer: fine)').matches) host.view()?.focus();
  });
  root.append(menu);

  function setOn(on: boolean): void {
    pending.flush();
    s.on = on;
    store();
    apply();
  }

  return {
    /** True when this screen has room for two halves. */
    toggle(): boolean {
      shape = shapeNow();
      if (shape === 'none') return false;
      setOn(!s.on);
      return true;
    },
    isOn: shown,
    refresh: () => refresh(),
    /** The cursor went to another paragraph. */
    follow() {
      if (!shown()) return;
      if (s.tab === 'cards') markScene();
      else if (s.tab === 'people' && !who && !typing() && speakerAt(host.paragraphs(), host.cursorPara()) !== shownWho) refresh(500); // after the new pages are known, not in the middle of typing
    },
    flush() {
      pending.flush();
      board.flush();
    },
    /** Another script was opened. */
    reset() {
      other = null;
      who = shownWho = '';
      map = undefined;
      here = -2;
      boxDoc = '';
      forget();
      apply();
    },
  };
}
