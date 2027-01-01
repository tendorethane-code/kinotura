// Choose one or more scenes from a list (beats, setup and payoff). Shows numbers, headings and pages, with a search.

import { nameDialog } from './a11y';
import { icon } from './icons';
import type { MapScene } from './model/structure';
import { esc } from './ui';

export function pickScenes(o: { title: string; note?: string; scenes: MapScene[]; selected: string[]; multi: boolean }): Promise<string[] | null> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheet pick-sheet';
    const chosen = new Set(o.selected);
    d.innerHTML = `<div class="sheet-body">
      <div class="sheet-head"><h2></h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div>
      <p class="note" ${o.note ? '' : 'hidden'}></p>
      ${o.scenes.length > 12 ? '<input class="pick-q" type="search" placeholder="Cari scene" aria-label="Cari scene" />' : ''}
      <div class="ds-list">${o.scenes
        .map((s) => `<button type="button" data-scene="${esc(s.id)}" aria-pressed="${chosen.has(s.id)}"><span class="num">${esc(s.number)}</span><span><b>${esc(s.heading || '(scene tanpa heading)')}</b><small>Halaman ${s.page}</small></span>${o.multi ? `<span class="tick">${icon('check')}</span>` : ''}</button>`)
        .join('')}</div>
      ${o.scenes.length ? '' : '<p class="note">Belum ada scene di naskah.</p>'}
      ${o.multi ? '<button type="button" class="primary wide" data-ok>Simpan</button>' : chosen.size ? '<button type="button" class="wide" data-none>Kosongkan pilihan</button>' : ''}
    </div>`;
    d.querySelector('h2')!.textContent = o.title;
    d.querySelector('.note')!.textContent = o.note ?? '';
    let result: string[] | null = null;
    const done = (r: string[]) => {
      result = r;
      d.close();
    };
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === d || t.closest('[data-x]')) return d.close();
      if (t.closest('[data-ok]')) return done(o.scenes.map((s) => s.id).filter((id) => chosen.has(id)));
      if (t.closest('[data-none]')) return done([]);
      const b = t.closest<HTMLElement>('[data-scene]');
      if (!b) return;
      const id = b.dataset.scene!;
      if (!o.multi) return done([id]);
      if (!chosen.delete(id)) chosen.add(id);
      b.setAttribute('aria-pressed', String(chosen.has(id)));
    });
    d.querySelector<HTMLInputElement>('.pick-q')?.addEventListener('input', (e) => {
      const q = (e.target as HTMLInputElement).value.trim().toUpperCase();
      d.querySelectorAll<HTMLElement>('[data-scene]').forEach((b) => (b.hidden = !!q && !b.textContent!.toUpperCase().includes(q)));
    });
    const opener = document.activeElement as HTMLElement | null;
    d.addEventListener('close', () => {
      d.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve(result);
    });
    document.body.appendChild(d);
    nameDialog(d);
    d.showModal();
    d.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
  });
}
