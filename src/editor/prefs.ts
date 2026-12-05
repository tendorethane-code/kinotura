// Editor preferences of this device (not of the script), kept in localStorage.

export interface EditorPrefs {
  /** Keep the line being typed near the middle of the screen. */
  typewriter: boolean;
  theme: 'system' | 'light' | 'dark';
  suggestions: boolean;
  /** INT./EXT., TO:, NAME:, "(" and all-caps lines change the element automatically. */
  autodetect: boolean;
}

const KEY = 'kinotura:prefs';
const DEFAULTS: EditorPrefs = { typewriter: false, theme: 'system', suggestions: true, autodetect: true };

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

export function applyTheme(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (current.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = current.theme;
}
