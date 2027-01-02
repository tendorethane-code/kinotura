// Page view and zoom. The paper is sized in em (1in = 6em), so zooming is a font-size change: text
// stays sharp, lines wrap the same and the caret lands where the finger is. During a pinch only a
// CSS transform is applied (cheap, on the GPU); the font size is committed once, when it ends.

import { isDesktop, prefs, setPrefs } from './prefs';

const PAPER_EM = 51; // 8.5in
const MIN = 0.25;
const MAX = 2.5;
const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5];
const PHONE = '(max-width: 640px)';

export interface ZoomUi {
  desk: HTMLElement;
  paper: HTMLElement;
  label: HTMLElement;
  /** Called after the view mode changes (the editor may want to re-measure). */
  onChange?: () => void;
}

const clamp = (z: number) => Math.min(MAX, Math.max(MIN, z));

export function isPageView(): boolean {
  // Only a phone has the flow view; tablets and laptops always show pages (like the PDF).
  if (isDesktop() || !matchMedia(PHONE).matches) return true;
  const v = prefs().view;
  return v === 'page' || (v === 'auto' && !matchMedia(PHONE).matches);
}

/** True when the paper is shown (page view anywhere, or flow on a wide screen). */
function paperShown(): boolean {
  return isPageView() || !matchMedia(PHONE).matches;
}

export function initZoom(ui: ZoomUi): { apply(): void; step(dir: 1 | -1): void; fit(): void; toggleView(): void } {
  const { desk, paper, label } = ui;

  /** Fit the paper to the width; on a big screen not larger than actual size. */
  const fitZoom = () => {
    const phone = matchMedia(PHONE).matches;
    const z = (desk.clientWidth - (phone ? 12 : 48)) / PAPER_EM / 16;
    return clamp(phone ? z : Math.min(1, z));
  };
  const currentZoom = () => prefs().zoom ?? fitZoom();

  /** Set the font size; keep the point (cx, cy) on screen where it was, if given. */
  const setZoom = (z: number, focus?: { x: number; y: number; px: number; py: number }) => {
    z = clamp(z);
    desk.style.fontSize = `${(z * 16).toFixed(3)}px`;
    label.textContent = `${Math.round(z * 100)}%`;
    if (focus) {
      // (px, py): the focus point in the paper's old coordinates, as a fraction of its size.
      const r = paper.getBoundingClientRect();
      desk.scrollLeft += r.left + focus.px * r.width - focus.x;
      desk.scrollTop += r.top + focus.py * r.height - focus.y;
    }
  };

  /** `keep`: the same text stays on screen (the page got narrower or wider beside a panel or the split screen). */
  const apply = (keep = false) => {
    const page = isPageView();
    document.body.classList.toggle('view-page', page);
    document.body.classList.toggle('view-flow', !page);
    document.body.classList.toggle('paper-shown', paperShown());
    if (paperShown()) setZoom(currentZoom(), keep ? centre() : undefined);
    else {
      desk.style.fontSize = '';
      label.textContent = '';
    }
    ui.onChange?.();
  };

  const commit = (z: number, focus?: { x: number; y: number; px: number; py: number }, snap = true) => {
    z = clamp(z);
    // A pinch that ends close to "fit": snap to it, so the paper follows the screen when it rotates.
    const fit = fitZoom();
    setPrefs({ zoom: snap && Math.abs(z - fit) < 0.02 ? null : z });
    setZoom(prefs().zoom ?? fit, focus);
  };

  // ---- pinch (touch) and ctrl+wheel (trackpad pinch, mouse) ----
  let live: { z0: number; px: number; py: number; scale: number; x0: number; y0: number; dx: number; dy: number } | null = null;
  const startLive = (x: number, y: number) => {
    const r = paper.getBoundingClientRect();
    const px = (x - r.left) / r.width;
    const py = (y - r.top) / r.height;
    paper.style.transformOrigin = `${(px * 100).toFixed(2)}% ${(py * 100).toFixed(2)}%`;
    paper.style.willChange = 'transform';
    live = { z0: currentZoom(), px, py, scale: 1, x0: x, y0: y, dx: 0, dy: 0 };
  };
  const moveLive = (scale: number, at?: { x: number; y: number }) => {
    if (!live) return;
    live.scale = clamp(live.z0 * scale) / live.z0;
    if (at) {
      live.dx = at.x - live.x0;
      live.dy = at.y - live.y0;
    }
    paper.style.transform = `translate(${live.dx}px, ${live.dy}px) scale(${live.scale})`;
    label.textContent = `${Math.round(live.z0 * live.scale * 100)}%`;
  };
  const endLive = (x: number, y: number) => {
    if (!live) return;
    const { z0, scale, px, py } = live;
    live = null;
    paper.style.transform = '';
    paper.style.willChange = '';
    paper.style.transformOrigin = '';
    commit(z0 * scale, { x, y, px, py });
  };

  let t0 = 0;
  let mid = { x: 0, y: 0 };
  /** Was the editor focused (keyboard up) when the pinch began? */
  let hadFocus = false;
  let pinched = false;
  const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  desk.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 2 || !paperShown()) return;
      t0 = dist(e);
      hadFocus = !!document.activeElement?.closest('.ProseMirror');
      pinched = true;
      mid = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      startLive(mid.x, mid.y);
    },
    { passive: true },
  );
  desk.addEventListener(
    'touchmove',
    (e) => {
      if (!live || e.touches.length !== 2) return;
      e.preventDefault();
      // The point between the fingers when they lift is where the user is looking.
      mid = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      moveLive(dist(e) / t0, mid);
    },
    { passive: false },
  );
  const touchEnd = (e: TouchEvent) => {
    if (live && e.touches.length < 2) endLive(mid.x, mid.y);
    if (!pinched) return;
    // Lifting the fingers after a pinch is not a tap on the text: no caret, no keyboard.
    e.preventDefault();
    if (e.touches.length === 0) {
      pinched = false;
      if (!hadFocus) setTimeout(() => (document.activeElement as HTMLElement | null)?.closest('.ProseMirror') && (document.activeElement as HTMLElement).blur(), 0);
    }
  };
  desk.addEventListener('touchend', touchEnd, { passive: false });
  desk.addEventListener('touchcancel', touchEnd, { passive: false });
  // Safari: its own page zoom would fight ours.
  desk.addEventListener('gesturestart', (e) => e.preventDefault());

  let wheelTimer: number | undefined;
  let wheelScale = 1;
  let wheelAt = { x: 0, y: 0 };
  desk.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey || !paperShown()) return;
      e.preventDefault();
      if (!live) {
        wheelScale = 1;
        wheelAt = { x: e.clientX, y: e.clientY };
        startLive(e.clientX, e.clientY);
      }
      wheelScale *= Math.exp(-e.deltaY / 250);
      moveLive(wheelScale);
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => endLive(wheelAt.x, wheelAt.y), 180);
    },
    { passive: false },
  );

  // Fit-width zoom follows the screen (rotation, window resize, keyboard does not matter: width only).
  let lastW = desk.clientWidth;
  let fitTimer: number | undefined;
  new ResizeObserver(() => {
    if (desk.clientWidth === lastW) return;
    lastW = desk.clientWidth;
    // The panel slides in/out over ~200ms: re-fit once at the end, not on every frame.
    window.clearTimeout(fitTimer);
    fitTimer = window.setTimeout(() => apply(true), 180);
  }).observe(desk);
  matchMedia(PHONE).addEventListener('change', () => apply());

  const centre = () => {
    const r = desk.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 3;
    const p = paper.getBoundingClientRect();
    return { x, y, px: (x - p.left) / p.width, py: (y - p.top) / p.height };
  };

  return {
    apply: () => apply(),
    step(dir) {
      const z = currentZoom();
      // Skip a step too close to where we are (49% → 50% would look like nothing happened).
      const next = dir > 0 ? STEPS.find((s) => s > z * 1.06) ?? MAX : [...STEPS].reverse().find((s) => s < z / 1.06) ?? MIN;
      commit(next, centre(), false);
    },
    fit() {
      const c = centre();
      setPrefs({ zoom: null });
      setZoom(fitZoom(), c);
    },
    toggleView() {
      setPrefs({ view: isPageView() ? 'flow' : 'page' });
      apply();
    },
  };
}
