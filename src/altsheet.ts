// Versi lain baris ini: every version of a line to compare, and a place to write another one.

import { nameDialog } from './a11y';
import { ALT_EVENT, addVersion, dropVersion, useVersion, versionsOf } from './editor/alts';
import { cursorParagraph, focusEditor } from './editor/view';
import { icon } from './icons';
import { BASE } from './model/elements';
import type { AppHost } from './sheet';
import { esc } from './ui';

export function initAlternates(host: AppHost): { open(id?: string): void } {
  function open(id?: string): void {
    const view = host.view();
    if (!view) return;
    const para = id ?? cursorParagraph(view.state).id;
    const node = host.paragraphs().find((p) => p.id === para);
    if (!node || node.omitted) return host.say('Letakkan kursor di baris yang ingin ditulis dengan cara lain.');
    const d = document.createElement('dialog');
    d.className = 'sheet lh-sheet';
    const draw = () => {
      const v = versionsOf(view.state.doc, para)!;
      d.innerHTML = `<div class="sheet-body"><div class="sheet-head"><h2>Versi lain baris ini</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div>
        <p class="note">Simpan beberapa cara mengatakan baris yang sama, lalu pilih yang dipakai. Yang tercetak hanya yang sedang dipakai.</p>
        <div class="alt-list">${v.list
          .map((runs, k) => {
            const text = runs.map((r) => r.text).join('');
            return `<div class="df${k === v.at ? ' lh-now' : ''}" data-k="${k}"><div class="df-h"><b>Versi ${k + 1}</b><small>${k === v.at ? 'sedang dipakai' : ''}</small>${k === v.at ? '' : '<button type="button" class="pill" data-use>Pakai</button>'}${v.list.length > 1 ? `<button type="button" class="ib danger" data-drop aria-label="Hapus versi ${k + 1}" title="Hapus">${icon('trash')}</button>` : ''}</div><p class="df-t">${esc(text) || '<i>(kosong)</i>'}</p></div>`;
          })
          .join('')}</div>
        <button type="button" class="wide" data-new>${icon('plus')} Tulis versi baru</button></div>`;
    };
    draw();
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === d || t.closest('[data-x]')) return d.close();
      const k = Number(t.closest<HTMLElement>('[data-k]')?.dataset.k);
      if (t.closest('[data-use]')) {
        const tr = useVersion(view.state, para, k);
        if (tr) view.dispatch(tr);
        return draw();
      }
      if (t.closest('[data-drop]')) {
        const tr = dropVersion(view.state, para, k);
        if (tr) view.dispatch(tr);
        host.say('Versi dihapus. Urungkan mengembalikannya.');
        return draw();
      }
      if (t.closest('[data-new]')) {
        const tr = addVersion(view.state, para);
        if (tr) view.dispatch(tr);
        d.close();
        host.jump(host.paragraphs().findIndex((p) => p.id === para));
        focusEditor(view);
        host.say(`Baris dikosongkan untuk versi baru. Versi ${BASE[node.type].label} sebelumnya tersimpan.`, 4500);
      }
    });
    d.addEventListener('close', () => d.remove());
    document.body.appendChild(d);
    nameDialog(d);
    host.showDialog(d);
  }
  document.querySelector('#paper')!.addEventListener(ALT_EVENT, (e) => {
    const { id, to } = (e as CustomEvent<{ id: string; to?: number }>).detail;
    const view = host.view();
    if (!view) return;
    if (to === undefined) return open(id);
    const tr = useVersion(view.state, id, to);
    if (tr) view.dispatch(tr);
  });
  return { open };
}
