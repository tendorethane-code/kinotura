// Small pieces shared by the full-page screens (Story Map, Beat Board, Tokoh, Produksi).

import { formatEighths } from './reports';

export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Length in eighths of a page, in words. */
export const pages = (e: number): string => `${formatEighths(e)} hal.`;
/** Colours can come from an imported file: only a plain #rrggbb goes into the page. */
export const hex = (c: string | undefined): string | undefined => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined);
export const pct = (x: number): string => `${Math.round(x * 1e4) / 100}%`;

/** − value + with the number itself editable. */
export function stepper(name: string, value: number | undefined, label: string, step = 1): string {
  return `<span class="stepper" data-step="${step}"><button type="button" data-by="-1" aria-label="Kurangi ${label}">−</button><input name="${name}" inputmode="numeric" maxlength="3" value="${value ?? ''}" placeholder="–" aria-label="${label}" /><button type="button" data-by="1" aria-label="Tambah ${label}">+</button></span>`;
}

/** The colours offered for cards, beats and people, with a button for none. */
export function swatches(colors: string[], current: string | undefined, none = false): string {
  return `<span class="st-colors">${colors.map((c) => `<button type="button" data-color="${c}" style="--c:${c}" aria-label="Warna ${c}" aria-pressed="${c === current}"></button>`).join('')}${none ? `<button type="button" data-color="" class="none" aria-label="Tanpa warna" aria-pressed="${!current}"></button>` : ''}</span>`;
}

/** The browser can size a textarea to its text by itself (features.css, `field-sizing`): nothing to measure then. */
const SIZES_ITSELF = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

/** Textareas as tall as their text (no inner scrolling on a phone). All at once: one layout, not one for each. */
export function autosize(...list: HTMLTextAreaElement[]): void {
  if (SIZES_ITSELF) return;
  for (const t of list) t.style.height = 'auto';
  const heights = list.map((t) => t.scrollHeight + 2);
  list.forEach((t, k) => (t.style.height = `${heights[k]}px`));
}
