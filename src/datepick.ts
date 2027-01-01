// A calendar of our own: the same on every device, in the app's look.

import { nameDialog } from './a11y';
import { icon } from './icons';
import { dateOf, iso } from './model/production';

/** The chosen date, '' for none, or null when nothing was chosen. */
export function pickDate(o: { title: string; value?: string; clear?: boolean }): Promise<string | null> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheet date-sheet';
    let at = o.value ? dateOf(o.value) : new Date();
    at = new Date(at.getFullYear(), at.getMonth(), 1, 12);
    let result: string | null = null;
    d.innerHTML = `<div class="sheet-body"><div class="sheet-head"><h2></h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div><div class="dp"></div>${o.clear ? '<button type="button" class="wide" data-none>Tanpa tanggal</button>' : ''}</div>`;
    d.querySelector('h2')!.textContent = o.title;
    const draw = () => {
      const first = (at.getDay() + 6) % 7; // weeks begin on Monday
      const today = iso(new Date());
      const cells = Array.from({ length: 42 }, (_, i) => {
        const x = new Date(at.getFullYear(), at.getMonth(), 1 - first + i, 12);
        const s = iso(x);
        return `<button type="button" data-day="${s}" class="${x.getMonth() === at.getMonth() ? '' : 'out'}${s === today ? ' now' : ''}" aria-pressed="${s === o.value}" aria-label="${x.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}">${x.getDate()}</button>`;
      }).join('');
      d.querySelector('.dp')!.innerHTML = `<div class="dp-head"><button type="button" class="ib" data-by="-1" aria-label="Bulan sebelumnya">${icon('left')}</button><b aria-live="polite">${at.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</b><button type="button" class="ib" data-by="1" aria-label="Bulan berikutnya">${icon('right')}</button></div><div class="dp-grid"><i>Sen</i><i>Sel</i><i>Rab</i><i>Kam</i><i>Jum</i><i>Sab</i><i>Min</i>${cells}</div>`;
    };
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const by = t.closest<HTMLElement>('[data-by]')?.dataset.by;
      if (by) {
        at = new Date(at.getFullYear(), at.getMonth() + Number(by), 1, 12);
        draw();
        return d.querySelector<HTMLElement>(`[data-by="${by}"]`)?.focus();
      }
      const day = t.closest<HTMLElement>('[data-day]')?.dataset.day;
      if (day) result = day;
      else if (t.closest('[data-none]')) result = '';
      if (result !== null || t === d || t.closest('[data-x]')) d.close();
    });
    d.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      const cur = (e.target as HTMLElement).closest<HTMLElement>('[data-day]')?.dataset.day;
      if (!step || !cur) return;
      e.preventDefault();
      const x = dateOf(cur);
      x.setDate(x.getDate() + step);
      if (x.getMonth() !== at.getMonth()) {
        at = new Date(x.getFullYear(), x.getMonth(), 1, 12);
        draw();
      }
      d.querySelector<HTMLElement>(`[data-day="${iso(x)}"]`)?.focus();
    });
    const opener = document.activeElement as HTMLElement | null;
    d.addEventListener('close', () => {
      d.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve(result);
    });
    document.body.appendChild(d);
    draw();
    nameDialog(d);
    d.showModal();
    d.querySelector<HTMLElement>('[aria-pressed="true"], .now, [data-day]')?.focus();
  });
}
