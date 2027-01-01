// Keyboard and screen reader behaviour shared by every screen: arrow keys inside button groups and menus, and a name for
// every dialog.

const GROUPS = '[role="radiogroup"], [role="tablist"], [role="menu"]';
const ITEMS = '[role="radio"], [role="tab"], [role="menuitem"]';

export function initKeyboard(): void {
  document.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const at = (e.target as HTMLElement).closest?.<HTMLElement>(ITEMS);
    const group = at?.closest<HTMLElement>(GROUPS);
    if (!at || !group) return;
    const items = [...group.querySelectorAll<HTMLButtonElement>(ITEMS)].filter((b) => !b.disabled && (b.checkVisibility ? b.checkVisibility() : b.offsetParent !== null));
    const next = items[(items.indexOf(at as HTMLButtonElement) + step + items.length) % items.length];
    if (!next || next === at) return;
    e.preventDefault();
    const k = items.indexOf(next);
    const where = group.id ? `#${CSS.escape(group.id)}` : '';
    next.focus();
    // In a menu the arrows only move; in the others they choose, as with real radio buttons.
    if (group.getAttribute('role') === 'menu') return;
    next.click();
    // Choosing may have drawn the group again: stay on the same button.
    if (!next.isConnected && where) document.querySelectorAll<HTMLElement>(`${where} :is(${ITEMS})`)[k]?.focus();
    else if (!next.isConnected) document.querySelector<HTMLElement>(`[role="${next.getAttribute('role')}"][aria-checked="true"], [role="${next.getAttribute('role')}"][aria-selected="true"]`)?.focus();
  });
}

let n = 0;
/** A dialog is announced by its heading. */
export function nameDialog(d: HTMLDialogElement): void {
  if (d.hasAttribute('aria-label') || d.hasAttribute('aria-labelledby')) return;
  const h = d.querySelector('h1, h2, h3');
  if (!h) return;
  h.id ||= `dlg-h-${++n}`;
  d.setAttribute('aria-labelledby', h.id);
}
