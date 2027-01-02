import { confirmDialog, promptDialog } from './ask';
// The writing room around the script: an icon rail (Dokumen, Adegan, Kartu, Laporan, Atur), a side
// panel, and documents other than the script (title page, private pad, any note). WriterDuet's
// project panel was the reference; here it is one panel at a time and works as a drawer on a phone.

import { BackLayer } from './back';
import { icon } from './icons';
import { paperOf } from './model/elements';
import { TITLE_FIELD_LABELS, fieldsFromLines, titleLinesFromFields } from './model/titlepage';
import { newId, type NoteDoc, type Script, type TitleFields } from './model/types';
import { PendingWrites } from './pending';

/** Rail buttons that open a screen or dialog of their own (the others switch the side panel). */
export type RailAction = 'cards' | 'beats' | 'mind' | 'story' | 'people' | 'production' | 'report' | 'settings';

export interface WorkspaceHost {
  script(): Script | undefined;
  title(): string;
  setNotes(notes: NoteDoc[]): void;
  setTitleFields(fields: TitleFields, stacked: boolean): void;
  rail(action: RailAction): void;
  /** Close the scene cards (they cover the page) when another panel is chosen; true if they were open. */
  closeCards(): boolean;
  /** The script editor is shown again (focus it). */
  backToScript(): void;
  /** A side panel is shown (its contents may have to be drawn). */
  onPane(pane: string): void;
  say(msg: string): void;
}

type Pane = 'docs' | 'scenes' | 'marks';
const PANE_KEY = 'kinotura:pane';
const TITLE_KEYS = Object.keys(TITLE_FIELD_LABELS) as (keyof TitleFields)[];
const PRIVATE: NoteDoc = { id: 'private', title: 'Catatan pribadi', text: '', kind: 'private' };

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
/** Tablet and laptop: the panel sits beside the page and stays until closed (like an iPad sidebar). */
const docked = () => !matchMedia('(max-width: 640px)').matches;
const phone = () => matchMedia('(max-width: 640px)').matches;

export function initWorkspace(host: WorkspaceHost) {
  const panel = $('#panel');
  const docList = $('#doc-list');
  const docview = $('#docview');
  const docBody = $('#doc-body');
  const docTitle = $<HTMLInputElement>('#doc-title');
  let pane: Pane | null = (localStorage.getItem(PANE_KEY) as Pane | null) ?? (docked() ? 'scenes' : null);
  if (pane !== null && pane !== 'docs' && pane !== 'scenes' && pane !== 'marks') pane = null;
  /** 'script' | 'title' | a note id */
  let openDoc = 'script';
  /** Typing in a note or the title page, stored a moment later; flushed before anything leaves this script. */
  const pending = new PendingWrites();
  // Android's Back button closes these before it leaves the app.
  const drawerBack = new BackLayer(() => {
    if (phone()) setPane(null);
  });
  const docBack = new BackLayer(() => show('script'));

  const notes = (): NoteDoc[] => {
    const n = host.script()?.notes ?? [];
    return n.some((d) => d.kind === 'private') ? n : [PRIVATE, ...n];
  };

  // ---------- rail and panel ----------
  // Rail icons drawn from the app's icon set.
  document.querySelectorAll<HTMLButtonElement>('.rail button').forEach((b) => {
    const name = b.dataset.pane ?? b.dataset.rail ?? 'docs';
    b.querySelector('svg')!.outerHTML = icon(name === 'marks' ? 'comment' : name);
  });
  const applyPane = () => {
    const show = pane !== null && (docked() || document.body.classList.contains('drawer-open'));
    document.body.classList.toggle('panel-open', !!pane && show);
    document.body.classList.toggle('panel-docked', !!pane && docked());
    drawerBack.set(phone() && document.body.classList.contains('drawer-open'));
    panel.querySelectorAll<HTMLElement>('.pane').forEach((p) => (p.hidden = p.dataset.pane !== pane));
    document.querySelectorAll<HTMLButtonElement>('.rail [data-pane]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pane === pane)));
    if (pane && show) host.onPane(pane);
  };
  const setPane = (p: Pane | null) => {
    pane = p;
    if (docked()) localStorage.setItem(PANE_KEY, p ?? '');
    if (!p) document.body.classList.remove('drawer-open');
    applyPane();
  };
  document.querySelectorAll<HTMLButtonElement>('.rail [data-pane]').forEach((b) =>
    b.addEventListener('click', () => {
      // Coming back from the cards: show this panel, do not toggle it away.
      const fromCards = host.closeCards();
      setPane(pane === b.dataset.pane && !fromCards ? null : (b.dataset.pane as Pane));
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('.rail [data-rail]').forEach((b) =>
    b.addEventListener('click', () => {
      if (phone()) setPane(null);
      host.rail(b.dataset.rail as RailAction);
    }),
  );
  panel.querySelectorAll('.pane-x').forEach((x) => x.addEventListener('click', () => setPane(null)));
  // The panel never closes by itself: only its rail icon, ✕ or ☰ close it.
  matchMedia('(max-width: 640px)').addEventListener('change', applyPane);

  /** The ☰ button: on a phone it opens a drawer with the rail and the last pane. */
  const toggleDrawer = () => {
    if (!phone() && !docked() && pane) return setPane(null);
    if (phone()) {
      const open = !document.body.classList.contains('drawer-open');
      document.body.classList.toggle('drawer-open', open);
      // Over Cards the drawer opens on the rail alone (Cards stays highlighted); otherwise on Dokumen.
      if (open && !pane && !document.body.classList.contains('cards-open')) pane = 'docs';
      if (!open) pane = null;
      applyPane();
      return;
    }
    setPane(pane ? null : 'docs');
  };

  // ---------- documents ----------
  const renderDocs = () => {
    $('#proj-name').textContent = 'Dokumen proyek';
    const items: { id: string; label: string; hint: string; icon: string }[] = [
      { id: 'script', label: 'Naskah', hint: 'dicetak & disimpan ke .fdx', icon: 'script' },
      { id: 'title', label: 'Halaman judul', hint: 'sampul PDF', icon: 'titlepage' },
      ...notes().map((n) => ({ id: n.id, label: n.title || 'Tanpa nama', hint: n.kind === 'private' ? 'ide, riset, coretan; tidak dicetak' : 'dokumen tambahan', icon: n.kind === 'private' ? 'pad' : 'note' })),
    ];
    docList.replaceChildren(
      ...items.map((it) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.doc = it.id;
        b.setAttribute('aria-current', String(openDoc === it.id));
        b.innerHTML = '<span class="di"></span><span class="dt"><b></b><small></small></span>';
        (b.querySelector('.di') as HTMLElement).innerHTML = icon(it.icon);
        (b.querySelector('b') as HTMLElement).textContent = it.label;
        (b.querySelector('small') as HTMLElement).textContent = it.hint;
        li.appendChild(b);
        // Added documents can be renamed right here; the script itself is renamed in the top bar (owner).
        if (it.id !== 'script' && it.id !== 'title' && it.id !== PRIVATE.id) {
          const r = document.createElement('button');
          r.type = 'button';
          r.className = 'doc-ren';
          r.dataset.ren = it.id;
          r.setAttribute('aria-label', `Ganti nama ${it.label}`);
          r.title = 'Ganti nama';
          r.innerHTML = icon('pad');
          li.appendChild(r);
        }
        return li;
      }),
    );
  };
  docList.addEventListener('click', async (e) => {
    const ren = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ren]');
    if (ren) {
      const id = ren.dataset.ren!;
      const doc = notes().find((n) => n.id === id);
      if (!doc) return;
      const name = (await promptDialog({ title: 'Ganti nama dokumen', value: doc.title, placeholder: 'Nama dokumen', ok: 'Simpan' }))?.trim();
      if (!name || name === doc.title) return;
      save(id, { title: name.slice(0, 60) });
      if (openDoc === id) docTitle.value = name.slice(0, 60);
      return;
    }
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-doc]');
    if (b) show(b.dataset.doc!);
  });
  $('#doc-add').addEventListener('click', async () => {
    const id = await add();
    if (id) show(id);
  });

  const hideDoc = () => {
    docview.hidden = true;
    document.body.classList.remove('doc-open');
    docBack.closed();
  };
  const show = (id: string) => {
    pending.flush(); // the document being left keeps its last words
    host.closeCards();
    openDoc = id;
    renderDocs();
    if (phone()) setPane(null);
    if (id === 'script') {
      hideDoc();
      host.backToScript();
      return;
    }
    document.body.classList.add('doc-open');
    docview.hidden = false;
    docBack.opened();
    if (id === 'title') renderTitlePage();
    else renderNote(id);
  };

  // ---------- a note ----------
  const renderNote = (id: string) => {
    const doc = notes().find((n) => n.id === id);
    if (!doc) return show('script');
    docTitle.value = doc.title;
    docTitle.readOnly = doc.kind === 'private';
    $('#doc-delete').hidden = doc.kind === 'private';
    const ta = document.createElement('textarea');
    ta.className = 'note-text';
    ta.placeholder =
      doc.kind === 'private'
        ? 'Catatan pribadi proyek ini: ide, riset, potongan dialog, daftar yang harus diperbaiki… Tidak ikut dicetak dan tidak masuk .fdx.'
        : 'Tulis di sini…';
    docBody.replaceChildren(ta);
    bind(ta, id);
  };
  /** Text boxes on a document: here, and beside the script (src/split.ts). The same document can be open in both. */
  const boxes = new Map<HTMLTextAreaElement, string>();
  const bind = (ta: HTMLTextAreaElement, id: string) => {
    pending.flush();
    for (const t of boxes.keys()) if (!t.isConnected) boxes.delete(t);
    const first = !boxes.has(ta);
    boxes.set(ta, id);
    ta.value = notes().find((n) => n.id === id)?.text ?? '';
    if (!first) return;
    ta.addEventListener('input', () => {
      const at = boxes.get(ta)!;
      const text = ta.value;
      for (const [t, doc] of boxes) if (t !== ta && doc === at) t.value = text;
      pending.schedule(`note:${at}`, () => save(at, { text }));
    });
    ta.addEventListener('blur', () => pending.flush());
  };
  const add = async (): Promise<string | null> => {
    const name = await promptDialog({ title: 'Dokumen baru', message: 'Beri nama dokumennya, misalnya Bible tokoh, Outline, atau Riset.', value: '', placeholder: 'Nama dokumen', ok: 'Buat' });
    if (!name?.trim()) return null;
    const doc: NoteDoc = { id: newId(), title: name.trim().slice(0, 60), text: '', updatedAt: Date.now() };
    host.setNotes([...notes(), doc]);
    renderDocs();
    return doc.id;
  };
  const save = (id: string, patch: Partial<NoteDoc>) => {
    host.setNotes(notes().map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)));
    renderDocs();
  };
  docTitle.addEventListener('input', () => {
    if (openDoc !== 'title' && openDoc !== 'script') save(openDoc, { title: docTitle.value.trim() || 'Tanpa nama' });
  });
  $('#doc-delete').addEventListener('click', async () => {
    const doc = notes().find((n) => n.id === openDoc);
    if (!doc || doc.kind === 'private') return;
    if (!(await confirmDialog({ title: 'Hapus dokumen?', message: `“${doc.title}” akan dihapus dari proyek ini.`, ok: 'Hapus', danger: true }))) return;
    pending.cancel(`note:${doc.id}`);
    host.setNotes(notes().filter((n) => n.id !== doc.id));
    host.say('Dokumen dihapus.');
    show('script');
  });
  $('#doc-back').addEventListener('click', () => show('script'));

  // ---------- the title page, with a preview of the PDF cover ----------
  const renderTitlePage = () => {
    const s = host.script();
    docTitle.value = 'Halaman judul';
    docTitle.readOnly = true;
    $('#doc-delete').hidden = true;
    const fields: TitleFields = s?.titlePage?.fields ?? (s?.titlePage?.lines ? fieldsFromLines(s.titlePage.lines) : { title: host.title() });
    const wrap = document.createElement('div');
    wrap.className = 'tp-wrap';
    const form = document.createElement('div');
    form.className = 'tp-form';
    form.innerHTML = '<p class="note">Sampul di halaman pertama PDF. Isi yang diperlukan saja; kolom kosong tidak dicetak. Ikut tersimpan di file .fdx dan terbaca di Final Draft.</p>';
    const preview = document.createElement('div');
    preview.className = 'tp-preview';
    preview.setAttribute('aria-label', 'Pratinjau halaman judul');
    const read = (): TitleFields => {
      const f: TitleFields = {};
      for (const k of TITLE_KEYS) {
        const v = (form.querySelector(`[name="${k}"]`) as HTMLInputElement).value.trim();
        if (v) f[k] = v;
      }
      return f;
    };
    let stacked = !!s?.titlePage?.stacked;
    const store = (f: TitleFields) => pending.schedule('title', () => host.setTitleFields(f, stacked));
    const draw = (f: TitleFields) => {
      const lines = titleLinesFromFields(f, paperOf(s?.print).lines, !stacked);
      preview.replaceChildren(
        ...lines.map((l) => {
          const d = document.createElement('div');
          d.textContent = l.text || ' ';
          d.style.textAlign = l.align;
          if (l.bold) d.style.fontWeight = '700';
          return d;
        }),
      );
    };
    const CREDITS = ['Written by', 'Screenplay by', 'Teleplay by', 'Story by', 'Ditulis oleh', 'Skenario oleh', 'Naskah oleh'];
    for (const k of TITLE_KEYS) {
      const label = document.createElement('label');
      label.textContent = TITLE_FIELD_LABELS[k];
      if (k === 'credit') {
        // A common credit to pick, or one's own words.
        const cur = fields.credit ?? 'Written by';
        // Chips instead of the phone's native picker: one tap for a common credit, or one's own words.
        const sel = document.createElement('div');
        sel.className = 'chips';
        sel.setAttribute('role', 'radiogroup');
        const input = document.createElement('input');
        input.name = 'credit';
        input.value = cur;
        input.placeholder = 'Misalnya: Diadaptasi oleh';
        input.hidden = CREDITS.includes(cur);
        const mark = () => sel.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === (input.hidden ? input.value : ''))));
        for (const c of [...CREDITS, '']) {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.v = c;
          b.setAttribute('role', 'radio');
          b.textContent = c || 'Tulis sendiri';
          b.addEventListener('click', () => {
            input.hidden = c !== '';
            input.value = c;
            mark();
            if (!c) input.focus();
            input.dispatchEvent(new Event('input'));
          });
          sel.appendChild(b);
        }
        mark();
        input.addEventListener('input', () => {
          const f = read();
          draw(f);
          store(f);
        });
        label.append(sel, input);
        form.appendChild(label);
        continue;
      }
      const multi = k === 'contact' || k === 'notes';
      const input = document.createElement(multi ? 'textarea' : 'input') as HTMLInputElement | HTMLTextAreaElement;
      input.name = k;
      input.value = fields[k] ?? '';
      if (multi) (input as HTMLTextAreaElement).rows = 3;
      if (k === 'contact') input.placeholder = `Production House\n© ${new Date().getFullYear()}\nEmail · Telepon`;
      input.addEventListener('input', () => {
        const f = read();
        draw(f);
        store(f);
      });
      label.appendChild(input);
      form.appendChild(label);
    }
    const row = document.createElement('label');
    row.className = 'switch';
    row.innerHTML = '<input type="checkbox" name="row" /> <span>Draf/tanggal sebaris dengan kontak</span>';
    const box2 = row.querySelector('input')!;
    box2.checked = !stacked;
    box2.addEventListener('change', () => {
      stacked = !box2.checked;
      draw(read());
      store(read());
    });
    form.appendChild(row);
    draw({ ...fields, credit: fields.credit ?? 'Written by' });
    const box = document.createElement('div');
    box.className = 'tp-box';
    box.appendChild(preview);
    wrap.append(box, form);
    docBody.replaceChildren(wrap);
  };

  /** The panel, put away by the split screen and not by the writer: it comes back. */
  let tucked: Pane | null = null;

  applyPane();
  renderDocs();
  return {
    docs: { list: notes, bind, add },
    /** Both halves of the split screen need the panel's room; `false` brings the panel back. Not remembered. */
    tuck(on: boolean) {
      if (on === !!tucked || (on && (!pane || !docked()))) return;
      const back = tucked;
      tucked = on ? pane : null;
      if (!on && pane) return; // opened again by the writer meanwhile
      pane = on ? null : back;
      applyPane();
    },
    toggleDrawer,
    /** Store what was just typed in a note or the title page, now. */
    flush: () => pending.flush(),
    /** A script was opened: back to it, refresh the document list. */
    reset() {
      openDoc = 'script';
      hideDoc();
      renderDocs();
    },
    renderDocs,
    /** Show a side panel (on a phone: open the drawer with it). */
    openPane(p: Pane) {
      if (phone()) document.body.classList.add('drawer-open');
      setPane(p);
    },
    /** Back to the script from the title page or a note (without focusing the editor). */
    toScript() {
      if (openDoc === 'script') return;
      pending.flush();
      openDoc = 'script';
      hideDoc();
      renderDocs();
    },
    /** After jumping to a scene: on a phone the drawer covers the page, so it closes. */
    closeOverlay() {
      if (phone()) setPane(null);
    },
  };
}
