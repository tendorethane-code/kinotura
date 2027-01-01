// Editor preferences of this device (not of the script), kept in localStorage.

export interface EditorPrefs {
  /** Keep the line being typed near the middle of the screen. */
  typewriter: boolean;
  theme: 'system' | 'light' | 'dark';
  suggestions: boolean;
  /** INT./EXT., TO:, NAME:, "(" and all-caps lines change the element automatically. */
  autodetect: boolean;
  /**
   * 'page' = sheets like the PDF (real page height, margins, (MORE)/(CONT'D) at the breaks);
   * 'flow' = continuous text (on a phone: no paper, indents scaled to the screen);
   * 'auto' = page on tablet/desktop, flow on a phone.
   */
  view: 'auto' | 'page' | 'flow';
  /** Paper zoom, 1 = actual size (1in = 96px); null = fit the width of the screen. */
  zoom: number | null;
  /** Element bar: 'auto' = top on a laptop (wide screen + mouse), bottom on touch screens. */
  toolbarPos: 'auto' | 'top' | 'bottom';
  /** Size of panels, menus and dialogs (not of the script), 1 = normal. */
  uiSize: number;
  /** The browser's spell checker in the script; names of characters are left out (names.ts). */
  spellcheck: boolean;
}

const KEY = 'kinotura:prefs';
const DEFAULTS: EditorPrefs = { typewriter: false, theme: 'system', suggestions: true, autodetect: true, view: 'auto', zoom: null, toolbarPos: 'auto', uiSize: 1, spellcheck: true };

let current: EditorPrefs = load();

function load(): EditorPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function prefs(): EditorPrefs {
  return current;
}

export function setPrefs(p: Partial<EditorPrefs>): void {
  current = { ...current, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: keep in memory */
  }
  applyTheme();
}

/** Laptop/desktop: wide screen whose main pointer is a mouse or trackpad. */
export const DESKTOP_QUERY = '(min-width: 1001px) and (hover: hover) and (pointer: fine)';
export const isDesktop = () => typeof matchMedia !== 'undefined' && matchMedia(DESKTOP_QUERY).matches;

/** Where the element bar goes (body.tb-top / body.tb-bottom). */
export function applyToolbarPos(): void {
  if (typeof document === 'undefined') return;
  const pos = current.toolbarPos ?? 'auto';
  const top = pos === 'top' || (pos === 'auto' && isDesktop());
  document.body.classList.toggle('tb-top', top);
  document.body.classList.toggle('tb-bottom', !top);
  document.body.classList.toggle('is-desktop', isDesktop());
}

export function applyTheme(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const z = [0.92, 1, 1.14, 1.28].includes(current.uiSize) ? current.uiSize : 1;
  root.style.setProperty('--uz', String(z));
  root.classList.toggle('ui-zoomed', z !== 1);
  if (current.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = current.theme;
}
