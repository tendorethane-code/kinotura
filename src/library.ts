// Naskah saya: every script on this device, in folders (one folder = one project: drafts, episodes, a pitch).

import { choiceDialog, confirmDialog, promptDialog } from './ask';
import { icon } from './icons';
import { PROFILES } from './model/elements';
import type { FormatId } from './model/types';
import type { StoredScript } from './storage/db';
import { esc } from './ui';

const FOLDERS_KEY = 'kinotura:folders';
const CLOSED_KEY = 'kinotura:folders-closed';
const SORT_KEY = 'kinotura:lib-sort';

export interface LibraryHost {
  list(): Promise<StoredScript[]>;
  currentId(): string | undefined;
  open(id: string): Promise<void>;
  rename(id: string): Promise<void>;
  remove(rec: StoredScript): Promise<void>;
  duplicate(id: string): Promise<void>;
  compare(id: string): Promise<void>;
  setFolder(id: string, folder: string | undefined): Promise<void>;
  /** One .kinotura file with these scripts. */
  exportAll(recs: StoredScript[], name: string): Promise<void>;
  newIn(folder: string | undefined): void;
  icon(f: FormatId): string;
  time(t: number): string;
  say(m: string, ms?: number): void;
}

const read = (k: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const byName = (a: string, b: string) => a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });

/** Folders with their scripts, by name; scripts without one last. Folders made but still empty are remembered apart. */
export function groupByFolder(recs: StoredScript[], known: string[]): { folder: string | undefined; recs: StoredScript[] }[] {
  const names = [...new Set([...known, ...recs.map((r) => r.folder ?? '')].filter(Boolean))].sort(byName);
  return [...names.map((folder) => ({ folder, recs: recs.filter((r) => r.folder === folder) })), { folder: undefined, recs: recs.filter((r) => !r.folder) }];
}

export function initLibrary(root: HTMLElement, host: LibraryHost): { render(): Promise<void> } {
  let recs: StoredScript[] = [];
  let query = '';
  let sort: 'new' | 'name' = localStorage.getItem(SORT_KEY) === 'name' ? 'name' : 'new';

  const row = (r: StoredScript) => {
    const f = r.script.format ?? 'film';
    const cur = r.id === host.currentId();
    return `<li class="${cur ? 'current' : ''}" data-id="${esc(r.id)}"><button type="button" class="open"${cur ? ' aria-current="true"' : ''}><span class="lib-ic">${icon(host.icon(f))}</span><span class="lib-t"><strong>${esc(r.title || 'Tanpa judul')}</strong><small>${cur ? 'Sedang dibuka · ' : ''}${esc(PROFILES[f]?.label ?? '')} · ${host.time(r.updatedAt)}</small></span></button><button type="button" class="ib" data-do="menu" aria-label="Pilihan untuk ${esc(r.title || 'Tanpa judul')}" title="Pilihan">${icon('more')}</button></li>`;
  };

  const draw = () => {
    const sorted = [...recs].sort(sort === 'name' ? (a, b) => byName(a.title, b.title) : (a, b) => b.updatedAt - a.updatedAt);
    const q = query.trim().toLowerCase();
    const list = q ? sorted.filter((r) => `${r.title} ${r.folder ?? ''}`.toLowerCase().includes(q)) : sorted;
    const groups = groupByFolder(list, q ? [] : read(FOLDERS_KEY));
    const closed = new Set(read(CLOSED_KEY));
    const hasFolders = groups.length > 1;
    // Drawing again must not take the keyboard focus away from the row it was on.
    const on = document.activeElement as HTMLElement | null;
    const at = on && root.contains(on) ? { id: on.closest<HTMLElement>('li')?.dataset.id, what: on.dataset.do } : undefined;
    root.querySelector('.lib-list')!.innerHTML =
      groups
        .filter((g) => g.folder || g.recs.length)
        .map((g) => {
          const shut = !q && !!g.folder && closed.has(g.folder);
          const head = g.folder
            ? `<div class="lib-folder"><button type="button" class="lib-fold" data-do="fold" aria-expanded="${!shut}">${icon('folder')}<b>${esc(g.folder)}</b><small>${g.recs.length || 'kosong'}</small>${icon('down')}</button><button type="button" class="ib" data-do="folder" aria-label="Pilihan folder ${esc(g.folder)}" title="Pilihan folder">${icon('more')}</button></div>`
            : hasFolders
              ? '<h4 class="lib-loose">Di luar folder</h4>'
              : '';
          return `<section data-folder="${esc(g.folder ?? '')}">${head}${shut ? '' : `<ul class="list">${g.recs.map(row).join('')}</ul>`}</section>`;
        })
        .join('') || `<p class="note lib-none">${q ? 'Tidak ada naskah yang cocok.' : 'Belum ada naskah.'}</p>`;
    if (at?.id) root.querySelector<HTMLElement>(`li[data-id="${CSS.escape(at.id)}"] ${at.what ? `[data-do="${at.what}"]` : '.open'}`)?.focus({ preventScroll: true });
    root.querySelector<HTMLElement>('.lib-tools')!.hidden = recs.length < 2;
    root.querySelectorAll<HTMLElement>('[data-sort]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.sort === sort)));
  };

  async function render(): Promise<void> {
    recs = await host.list();
    draw();
  }

  const remember = (name: string) => localStorage.setItem(FOLDERS_KEY, JSON.stringify([...new Set([...read(FOLDERS_KEY), name])]));
  const askName = async (title: string, value = '') => (await promptDialog({ title, message: 'Misalnya judul film atau series. Semua draf dan episodenya bisa disimpan di satu folder.', value, placeholder: 'Nama folder', ok: 'Simpan' }))?.replace(/\s+/g, ' ').trim().slice(0, 60);

  async function moveTo(r: StoredScript): Promise<void> {
    const names = groupByFolder(recs, read(FOLDERS_KEY)).flatMap((g) => (g.folder ? [g.folder] : []));
    const NEW = '\u0000baru';
    const OUT = '\u0000luar';
    const to = await choiceDialog({ title: 'Pindah ke folder', message: r.title, choices: [...names.map((n) => ({ id: n, label: n, primary: n === r.folder })), { id: NEW, label: 'Folder baru…' }, ...(r.folder ? [{ id: OUT, label: 'Keluarkan dari folder' }] : [])] });
    if (!to) return;
    const name = to === NEW ? await askName('Folder baru') : to === OUT ? '' : to;
    if (name === undefined || (to === NEW && !name)) return;
    if (name) remember(name);
    await host.setFolder(r.id, name || undefined);
    await render();
    host.say(name ? `Dipindahkan ke “${name}”.` : 'Dikeluarkan dari folder.');
  }

  root.addEventListener('input', (e) => {
    if (!(e.target as HTMLElement).matches('.lib-q')) return;
    query = (e.target as HTMLInputElement).value;
    draw();
  });
  root.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.sort) {
      sort = b.dataset.sort as typeof sort;
      localStorage.setItem(SORT_KEY, sort);
      return draw();
    }
    if (b.dataset.do === 'new-folder') {
      const name = await askName('Folder baru');
      if (!name) return;
      remember(name);
      return draw();
    }
    const folder = b.closest<HTMLElement>('section')?.dataset.folder ?? '';
    const r = recs.find((x) => x.id === b.closest<HTMLElement>('li')?.dataset.id);
    if (r && b.classList.contains('open')) return host.open(r.id);
    if (r && b.dataset.do === 'menu') {
      const what = await choiceDialog({
        title: r.title || 'Tanpa judul',
        choices: [
          { id: 'rename', label: 'Ganti nama' },
          { id: 'move', label: r.folder ? 'Pindah ke folder lain' : 'Masukkan ke folder' },
          { id: 'copy', label: 'Buat salinan', hint: 'Untuk mencoba draf lain tanpa mengubah yang ini' },
          ...(r.id === host.currentId() ? [] : [{ id: 'compare', label: 'Bandingkan dengan naskah yang terbuka' }]),
          { id: 'remove', label: 'Hapus', danger: true },
        ],
      });
      if (what === 'rename') await host.rename(r.id);
      if (what === 'move') return moveTo(r);
      if (what === 'copy') await host.duplicate(r.id);
      if (what === 'compare') return host.compare(r.id);
      if (what === 'remove') await host.remove(r);
      return what ? render() : undefined;
    }
    if (b.dataset.do === 'fold') {
      const closed = new Set(read(CLOSED_KEY));
      if (!closed.delete(folder)) closed.add(folder);
      localStorage.setItem(CLOSED_KEY, JSON.stringify([...closed]));
      draw();
      return root.querySelector<HTMLElement>(`section[data-folder="${CSS.escape(folder)}"] .lib-fold`)?.focus({ preventScroll: true });
    }
    if (b.dataset.do === 'folder') {
      const inside = recs.filter((x) => x.folder === folder);
      const what = await choiceDialog({
        title: folder,
        choices: [
          { id: 'new', label: 'Naskah baru di folder ini' },
          { id: 'rename', label: 'Ganti nama folder' },
          ...(inside.length ? [{ id: 'export', label: 'Cadangkan folder ini', hint: `${inside.length} naskah dalam satu file .kinotura` }] : []),
          { id: 'remove', label: 'Hapus folder', hint: inside.length ? 'Naskah di dalamnya tidak ikut terhapus' : undefined, danger: true },
        ],
      });
      if (what === 'new') return host.newIn(folder);
      if (what === 'export') return host.exportAll(inside, folder);
      if (what === 'rename') {
        const name = await askName('Ganti nama folder', folder);
        if (!name || name === folder) return;
        localStorage.setItem(FOLDERS_KEY, JSON.stringify([...new Set([...read(FOLDERS_KEY).filter((x) => x !== folder), name])]));
        for (const x of inside) await host.setFolder(x.id, name);
        return render();
      }
      if (what === 'remove') {
        if (inside.length && !(await confirmDialog({ title: `Hapus folder “${folder}”?`, message: `${inside.length} naskah di dalamnya dipindahkan ke luar folder, tidak dihapus.`, ok: 'Hapus folder', danger: true }))) return;
        localStorage.setItem(FOLDERS_KEY, JSON.stringify(read(FOLDERS_KEY).filter((x) => x !== folder)));
        for (const x of inside) await host.setFolder(x.id, undefined);
        return render();
      }
    }
  });
  return { render };
}
