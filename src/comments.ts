// Comments and bookmarks: the panel that lists them, the sheet to write one, and the small menu beside Undo. They live
// in the project (.kinotura), never in .fdx or the PDF.

import { confirmDialog, promptDialog } from './ask';
import { MARK_EVENT, movedMarks, setMarks } from './editor/marks';
import { insertOld, removeAdded, restoreText } from './editor/restore';
import { putBack, takeOut } from './editor/scraps';
import { showTracked } from './editor/track';
import { NOT_TYPED } from './editor/typed';
import type { Transaction } from 'prosemirror-state';
import { cursorParagraph } from './editor/view';
import { icon } from './icons';
import { locate, spanOf, type Span } from './model/anchor';
import { BASE } from './model/elements';
import { buried, changed } from './model/merge';
import { acceptChange, startTracking, trackedChanges, type TrackedChange } from './model/track';
import { ROLES, inOrder, openComments, orNone, roleOf, toggleBookmark } from './model/marks';
import type { Layout } from './layout/paginate';
import { newId, paragraphText, type Bookmark, type Comment, type Scrap, type Script } from './model/types';
import type { AppHost } from './sheet';
import { autosize, esc } from './ui';

const ME_KEY = 'kinotura:me';
interface Me {
  name: string;
  role: string;
}
export function me(): Me {
  try {
    const m = JSON.parse(localStorage.getItem(ME_KEY) ?? '{}') as Partial<Me>;
    return { name: typeof m.name === 'string' ? m.name : '', role: roleOf(m.role).id };
  } catch {
    return { name: '', role: ROLES[0].id };
  }
}

const when = (t: number) => (t ? new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const byline = (c: { author?: string; role?: string }) => [c.author, roleOf(c.role).label].filter(Boolean).join(' · ');

export function initComments(host: AppHost & { pageOf(l: Layout): Map<number, string>; openPanel(): void; adopt(p: Partial<Script>): void; lineHistory(): void; alternates(): void }) {
  const pane = document.querySelector<HTMLElement>('.pane[data-pane="marks"]')!;
  const box = pane.querySelector<HTMLElement>('.mk-body')!;
  const badge = document.querySelector<HTMLElement>('.rail [data-pane="marks"] .rail-n')!;
  const fab = document.querySelector<HTMLButtonElement>('#fab-mark')!;
  const pop = document.querySelector<HTMLElement>('#mark-pop')!;
  let tab: 'comments' | 'bookmarks' | 'scraps' | 'track' = 'comments';
  let showDone = false;
  let current = '';

  const comments = (): Comment[] => host.script()?.comments ?? [];
  const bookmarks = (): Bookmark[] => host.script()?.bookmarks ?? [];
  const scraps = (): Scrap[] => host.script()?.scraps ?? [];
  const store = (c: Comment[]) => {
    host.patch({ comments: orNone(c) });
    update();
  };
  const storeMarks = (b: Bookmark[]) => {
    host.patch({ bookmarks: orNone(b) });
    update();
  };

  /** Place of each comment and bookmark as the editor last got it; it follows the words from there. */
  const tracked = new Map<string, { para: string; span?: Span }>();

  /** Write down where the words of each comment and bookmark went through the edits since the last time. */
  function settle(): void {
    const view = host.view();
    if (!view || (!comments().length && !bookmarks().length)) return;
    const at = movedMarks(view.state);
    if (!at.size) return;
    let changed = false;
    const on = <T extends Comment | Bookmark>(x: T): T => {
      const m = at.get(x.id);
      const t = tracked.get(x.id);
      const span = (x as Comment).span;
      // Only what the editor is following: not one that came from elsewhere since (a merged file, a restored version).
      if (!m || !t || t.para !== x.para || t.span !== span || (m.para === x.para && (!m.span || JSON.stringify(m.span) === JSON.stringify(span)))) return x;
      changed = true;
      tracked.set(x.id, { para: m.para, span: m.span ?? span });
      return { ...x, ...m };
    };
    const c = comments().map(on);
    const b = bookmarks().map(on);
    if (changed) host.adopt({ comments: orNone(c), bookmarks: orNone(b) });
  }

  /** The editor's margin and highlights. Cheap to call: nothing happens for a script without any. */
  function syncEditor(): void {
    const view = host.view();
    const s = host.script();
    if (!view || !s) return;
    const taken = setMarks(view, { comments: comments(), bookmarks: bookmarks(), people: s.highlight && Object.values(s.people ?? {}).some((p) => p.color) ? s.people : undefined, current });
    if (!taken) return;
    tracked.clear();
    for (const x of [...comments(), ...bookmarks()]) tracked.set(x.id, { para: x.para, span: (x as Comment).span });
  }

  // ---------- the panel ----------
  const sceneOf = (para: number, ps: ReturnType<AppHost['paragraphs']>): string => {
    let n = 0;
    let out = '';
    for (let i = 0; i <= para; i++) if (ps[i].type === 'scene') out = `Scene ${++n}`;
    return out;
  };

  const commentCard = (c: Comment, para: number, ps: ReturnType<AppHost['paragraphs']>, pages: Map<number, string>): string => {
    const text = para < 0 ? '' : paragraphText(ps[para]);
    const about = c.quote || text;
    const found = para < 0 || !c.quote ? null : locate(text, c.span, c.quote);
    const gone = !c.para ? 'Letaknya tidak bisa dipastikan' : para < 0 ? 'Teksnya sudah dihapus' : found === 'unsure' ? 'Kata-katanya ada di beberapa tempat' : found === 'gone' || (found && text.slice(...found) !== c.quote) ? 'Teksnya sudah berubah' : '';
    const place = para < 0 ? '' : [sceneOf(para, ps), pages.get(para) ? `hal. ${pages.get(para)}` : ''].filter(Boolean).join(' · ');
    return `<li class="cm${c.done ? ' done' : ''}${c.id === current ? ' now' : ''}" data-id="${esc(c.id)}" style="--c:${roleOf(c.role).color}">
      <button type="button" class="cm-main" data-do="jump">
        <span class="cm-by"><i></i><b>${esc(byline(c))}</b><small>${esc(when(c.at))}</small></span>
        ${about ? `<q>${esc(about.length > 90 ? `${about.slice(0, 90).trimEnd()}…` : about)}</q>` : ''}
        <span class="cm-text">${esc(c.text)}</span>
        ${(c.replies ?? []).map((r) => `<span class="cm-reply" style="--c:${roleOf(r.role).color}"><b>${esc(byline(r))}</b> ${esc(r.text)}</span>`).join('')}
        <small class="cm-place">${esc([place, gone].filter(Boolean).join(' · '))}</small>
      </button>
      <div class="cm-acts">
        <button type="button" class="pill" data-do="reply">Balas</button>
        <button type="button" class="pill" data-do="done">${c.done ? 'Buka lagi' : 'Selesai'}</button>
        <button type="button" class="ib" data-do="edit" aria-label="Ubah komentar" title="Ubah">${icon('pad')}</button>
        <button type="button" class="ib danger" data-do="remove" aria-label="Hapus komentar" title="Hapus">${icon('trash')}</button>
      </div>
    </li>`;
  };

  function render(): void {
    const s = host.script();
    const n = openComments(s?.comments);
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.hidden = !n;
    if (!s || pane.hidden || !pane.offsetParent) return;
    const ps = host.paragraphs();
    const l = host.layout();
    const pages = l ? host.pageOf(l) : new Map<number, string>();
    const marks = bookmarks();
    const done = comments().length - n;
    const track = s.track;
    if (!track && tab === 'track') tab = 'comments';
    const edits = track ? trackedChanges(track, ps) : [];
    const tabs = `<div class="seg${track ? ' four' : ''}" role="tablist"><button type="button" role="tab" data-tab2="comments" aria-selected="${tab === 'comments'}">Komentar${n ? ` ${n}` : ''}</button><button type="button" role="tab" data-tab2="bookmarks" aria-selected="${tab === 'bookmarks'}">Penanda${marks.length ? ` ${marks.length}` : ''}</button><button type="button" role="tab" data-tab2="scraps" aria-selected="${tab === 'scraps'}">Laci${scraps().length ? ` ${scraps().length}` : ''}</button>${track ? `<button type="button" role="tab" data-tab2="track" aria-selected="${tab === 'track'}">Perubahan${edits.length ? ` ${edits.length}` : ''}</button>` : ''}</div>`;
    let html: string;
    if (tab === 'comments') {
      const list = inOrder(comments().filter((c) => showDone || !c.done), ps);
      html = `<button type="button" class="doc-add mk-new" data-do="new">${icon('comment')} Komentar di baris kursor</button>
        ${list.length ? `<ul class="cm-list">${list.map((x) => commentCard(x.item, x.para, ps, pages)).join('')}</ul>` : `<p class="note mk-none">${done ? 'Semua komentar sudah selesai.' : 'Belum ada komentar. Pilih teks di naskah, lalu tekan tombol pena di samping Urungkan.'}</p>`}
        ${done ? `<button type="button" class="linkish" data-do="show-done">${showDone ? 'Sembunyikan' : 'Tampilkan'} ${done} yang sudah selesai</button>` : ''}`;
    } else if (tab === 'track') {
      const word = (w: { k: string; text: string }) => (w.k === 'same' ? esc(w.text) : `<${w.k === 'add' ? 'ins' : 'del'}>${esc(w.text)}</${w.k === 'add' ? 'ins' : 'del'}>`);
      html = `<p class="note mk-none">Dicatat sejak ${esc(when(track!.at))}${track!.by ? ` oleh ${esc(track!.by)}` : ''}. Yang baru digarisbawahi, yang dibuang dicoret. PDF dan .fdx selalu memakai teks terbaru.</p>
        ${edits.length ? `<div class="cm-acts tr-all"><button type="button" class="pill" data-do="take-all">Terima semua</button><button type="button" class="pill" data-do="refuse-all">Tolak semua</button></div>` : '<p class="note mk-none">Belum ada perubahan.</p>'}
        <ul class="cm-list">${edits
          .slice(0, 200)
          .map((c) => `<li class="cm tr" data-id="${esc(c.id)}"><button type="button" class="cm-main" data-do="change"><span class="cm-by"><b>${{ mod: 'Diubah', add: 'Ditambah', del: 'Dihapus' }[c.k]}${c.type ? `, ${BASE[c.type[0]].label} jadi ${BASE[c.type[1]].label}` : ''}</b><small>${esc([c.by, c.at ? when(c.at) : ''].filter(Boolean).join(' · '))}</small></span><span class="cm-text">${c.words.map(word).join('')}</span><small class="cm-place">${esc(c.para < ps.length ? [sceneOf(c.para, ps), pages.get(c.para) ? `hal. ${pages.get(c.para)}` : ''].filter(Boolean).join(' · ') : 'Di akhir naskah')}</small></button><div class="cm-acts"><button type="button" class="pill" data-do="take">Terima</button><button type="button" class="pill" data-do="refuse">Tolak</button></div></li>`)
          .join('')}</ul>${edits.length > 200 ? `<p class="note mk-none">dan ${edits.length - 200} perubahan lagi.</p>` : ''}
        <button type="button" class="linkish" data-do="track-stop">Berhenti melacak</button>`;
    } else if (tab === 'scraps') {
      html = `<button type="button" class="doc-add mk-new" data-do="scrap">${icon('drawer')} Pindahkan teks terpilih ke laci</button>
        ${
          scraps().length
            ? `<ul class="cm-list">${[...scraps()]
                .reverse()
                .map((x) => `<li class="sc" data-id="${esc(x.id)}"><div class="sc-text">${x.paragraphs.slice(0, 5).map((p) => `<p class="t-${p.type}">${esc(paragraphText(p)) || '&nbsp;'}</p>`).join('')}${x.paragraphs.length > 5 ? `<small>dan ${x.paragraphs.length - 5} baris lagi</small>` : ''}</div><small class="cm-place">${esc([x.scene, when(x.at)].filter(Boolean).join(' · '))}</small><div class="cm-acts"><button type="button" class="pill" data-do="put">Taruh di kursor</button><button type="button" class="ib danger" data-do="remove" aria-label="Buang potongan" title="Buang">${icon('trash')}</button></div></li>`)
                .join('')}</ul>`
            : '<p class="note mk-none">Laci masih kosong. Pilih teks yang ingin dikeluarkan dari naskah tetapi sayang dibuang, misalnya satu dialog atau satu scene.</p>'
        }`;
    } else {
      const list = inOrder(marks, ps);
      html = `<button type="button" class="doc-add mk-new" data-do="mark">${icon('bookmark')} Tandai baris kursor</button>
        ${
          list.length
            ? `<ul class="cm-list">${list
                .map(({ item, para }) => {
                  const text = para < 0 ? 'Barisnya sudah dihapus' : paragraphText(ps[para]) || '(baris kosong)';
                  const place = para < 0 ? '' : [sceneOf(para, ps), pages.get(para) ? `hal. ${pages.get(para)}` : ''].filter(Boolean).join(' · ');
                  return `<li class="bm" data-id="${esc(item.id)}"><button type="button" class="cm-main" data-do="jump">${icon('bookmark')}<span><b>${esc(item.label || (text.length > 70 ? `${text.slice(0, 70).trimEnd()}…` : text))}</b><small>${esc(place)}</small></span></button><button type="button" class="ib" data-do="label" aria-label="Beri nama penanda" title="Beri nama">${icon('pad')}</button><button type="button" class="ib danger" data-do="remove" aria-label="Hapus penanda" title="Hapus">${icon('trash')}</button></li>`;
                })
                .join('')}</ul>`
            : '<p class="note mk-none">Belum ada penanda. Tandai tempat yang ingin kamu datangi lagi, misalnya dialog yang belum pas.</p>'
        }`;
    }
    const top = pane.scrollTop;
    box.innerHTML = tabs + html;
    pane.scrollTop = top;
  }

  function update(): void {
    settle();
    syncEditor();
    const view = host.view();
    if (view) showTracked(view, tracked_());
    render();
  }

  box.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.tab2) {
      tab = b.dataset.tab2 as typeof tab;
      return render();
    }
    const id = b.closest<HTMLElement>('li')?.dataset.id ?? '';
    const c = comments().find((x) => x.id === id);
    const m = bookmarks().find((x) => x.id === id);
    switch (b.dataset.do) {
      case 'new':
        return void write();
      case 'change': {
        const x = tracked_().find((y) => y.id === id);
        if (x) host.jump(Math.min(x.para, host.paragraphs().length - 1));
        return;
      }
      case 'take':
      case 'take-all': {
        const t = host.script()?.track;
        if (!t) return;
        host.patch({ track: b.dataset.do === 'take' ? acceptChange(t, host.paragraphs(), id) : startTracking(host.paragraphs(), me().name, Date.now()) });
        return update();
      }
      case 'refuse':
        return refuse(tracked_().filter((x) => x.id === id));
      case 'refuse-all':
        if (await confirmDialog({ title: 'Tolak semua perubahan?', message: 'Naskah kembali seperti saat pelacakan dimulai. Urungkan bisa membatalkannya.', ok: 'Tolak semua', danger: true })) refuse(tracked_());
        return;
      case 'track-stop':
        if (!tracked_().length || (await confirmDialog({ title: 'Berhenti melacak?', message: 'Semua perubahan diterima dan tandanya hilang. Teks naskah tidak berubah.', ok: 'Berhenti' }))) {
          host.patch({ track: undefined });
          update();
        }
        return;
      case 'mark':
        return mark();
      case 'scrap':
        return toDrawer();
      case 'put': {
        const x = scraps().find((y) => y.id === id);
        const view = host.view();
        if (!x || !view) return;
        const { tr, para } = putBack(view.state, x.paragraphs);
        view.dispatch(tr);
        host.jump(para);
        return host.say('Potongan ditaruh di naskah dan tetap ada di laci.');
      }
      case 'show-done':
        showDone = !showDone;
        return render();
      case 'jump': {
        const para = host.paragraphs().findIndex((p) => p.id === (c ?? m)?.para);
        if (para < 0) return host.say('Teksnya sudah dihapus dari naskah. Urungkan bisa mengembalikannya.');
        if (c) current = c.id;
        host.jump(para);
        return update();
      }
      case 'reply':
        if (c) void write({ reply: c });
        return;
      case 'edit':
        if (c) void write({ edit: c });
        return;
      case 'done':
        return store(comments().map((x) => (x.id === id ? changed(x, { done: !x.done }) : x)));
      case 'label': {
        const name = await promptDialog({ title: 'Nama penanda', value: m?.label ?? '', placeholder: 'Misalnya: dialog belum pas', ok: 'Simpan' });
        if (name !== null) storeMarks(bookmarks().map((x) => (x.id === id ? { ...x, label: name.trim().slice(0, 80) || undefined } : x)));
        return;
      }
      case 'remove':
        if (tab === 'scraps') {
          if (await confirmDialog({ title: 'Buang potongan ini?', message: 'Potongan ini tidak bisa dikembalikan.', ok: 'Buang', danger: true })) {
            host.patch({ scraps: orNone(scraps().filter((x) => x.id !== id)) });
            render();
          }
          return;
        }
        if (m) return storeMarks(bookmarks().filter((x) => x.id !== id));
        if (c && (await confirmDialog({ title: 'Hapus komentar?', message: `${c.replies?.length ? 'Balasannya ikut dihapus. ' : ''}Naskah tidak berubah.`, ok: 'Hapus', danger: true }))) {
          const now = comments().find((x) => x.id === id) ?? c;
          host.patch({ comments: orNone(comments().filter((x) => x.id !== id)), gone: buried(host.script()?.gone, now) });
          update();
        }
    }
  });

  // ---------- tracked changes ----------
  const tracked_ = () => {
    const t = host.script()?.track;
    return t ? trackedChanges(t, host.paragraphs()) : [];
  };
  /** Put these back as they were, in one undo step. Removed lines first: the others are found by id. */
  function refuse(list: TrackedChange[]): void {
    const view = host.view();
    const base = host.script()?.track?.base;
    if (!view || !base || !list.length) return;
    let state = view.state;
    const tr = state.tr;
    const run = (make: (s: typeof state) => Transaction | null | undefined) => {
      const step = make(state);
      if (!step) return;
      step.steps.forEach((x) => tr.step(x));
      state = state.apply(step);
    };
    // In the old order, each behind the nearest line above it that is (again) in the script.
    const back = new Set(list.filter((x) => x.k === 'del').map((x) => x.id));
    base.forEach((p, i) => {
      if (!back.has(p.id)) return;
      run((s) => {
        const have = new Set<string>();
        s.doc.forEach((n) => void have.add(n.attrs.id as string));
        let k = i - 1;
        while (k >= 0 && !have.has(base[k].id)) k--;
        return insertOld(s, p, k < 0 ? null : base[k].id)?.tr;
      });
    });
    for (const x of list) if (x.k === 'mod') run((s) => restoreText(s, x.id, base.find((p) => p.id === x.id)!));
    for (const x of list) if (x.k === 'add') run((s) => removeAdded(s, x.id));
    if (!tr.docChanged) return;
    view.dispatch(tr.setMeta(NOT_TYPED, true));
    update();
    host.say(list.length > 1 ? `${list.length} perubahan ditolak.` : 'Perubahan ditolak. Teks lamanya kembali.');
  }

  // ---------- writing one ----------
  /** The line at the cursor and the selected words in it (a selection over several lines counts for its first line). */
  const target = (): { para: string; quote?: string; span?: Span; text: string } | null => {
    const view = host.view();
    if (!view) return null;
    const { $from, from, to } = view.state.selection;
    const node = $from.node(1) ?? view.state.doc.firstChild;
    if (!node?.attrs.id) return null;
    const text = node.textContent;
    const raw = to > from ? text.slice($from.parentOffset, Math.min(text.length, $from.parentOffset + to - from)) : '';
    const quote = raw.trim();
    const at = $from.parentOffset + raw.length - raw.trimStart().length;
    return { para: node.attrs.id as string, ...(quote ? { quote, span: spanOf(text, at, at + quote.length) } : {}), text };
  };

  async function write(o: { reply?: Comment; edit?: Comment } = {}): Promise<void> {
    const at = o.reply || o.edit ? null : target();
    if (!o.reply && !o.edit && !at) return;
    const who = me();
    const d = document.createElement('dialog');
    d.className = 'sheet cm-sheet';
    const about = o.edit?.quote ?? o.reply?.text ?? at?.quote ?? at?.text ?? '';
    d.innerHTML = `<form method="dialog" class="sheet-body">
      <div class="sheet-head"><h2>${o.reply ? 'Balas komentar' : o.edit ? 'Ubah komentar' : 'Komentar baru'}</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div>
      <q class="cm-about"></q>
      <textarea name="text" rows="3" placeholder="Tulis komentarmu" aria-label="Isi komentar"></textarea>
      ${
        o.edit
          ? ''
          : `<div class="cm-me"><span class="lbl">Sebagai</span><div class="cm-roles" role="radiogroup" aria-label="Peran">${ROLES.map((r) => `<button type="button" role="radio" class="chip" data-role="${r.id}" style="--c:${r.color}"><i></i>${r.label}</button>`).join('')}</div>
             <input name="name" placeholder="Nama (boleh kosong)" aria-label="Nama" maxlength="40" autocomplete="off" /></div>`
      }
      <button class="primary wide">${o.reply ? 'Kirim balasan' : 'Simpan'}</button>
      <p class="note">Komentar tidak ikut dicetak dan tidak masuk ke .fdx. Untuk mengirimnya ke orang lain, ekspor sebagai Proyek Kinotura.</p>
    </form>`;
    const q = d.querySelector<HTMLElement>('.cm-about')!;
    q.textContent = about.length > 160 ? `${about.slice(0, 160).trimEnd()}…` : about;
    q.hidden = !about;
    const text = d.querySelector('textarea')!;
    text.value = o.edit?.text ?? '';
    const name = d.querySelector<HTMLInputElement>('[name="name"]');
    if (name) name.value = who.name;
    const marked = () => d.querySelectorAll<HTMLElement>('[data-role]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.role === who.role)));
    marked();
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === d || t.closest('[data-x]')) return void leave();
      const r = t.closest<HTMLElement>('[data-role]');
      if (r) {
        who.role = r.dataset.role!;
        marked();
      }
    });
    text.addEventListener('input', () => autosize(text));
    // Ctrl/⌘+Enter saves, as in most comment boxes.
    text.addEventListener('keydown', (e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing && d.querySelector('form')!.requestSubmit());
    /** Closing with words in it: ask, never throw them away. */
    const leave = async () => {
      if (text.value.trim() && text.value.trim() !== (o.edit?.text ?? '') && !(await confirmDialog({ title: 'Buang tulisan ini?', message: 'Komentarnya belum disimpan.', ok: 'Buang', danger: true }))) return;
      d.close();
    };
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      void leave();
    });
    d.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = text.value.trim();
      if (!t) return text.focus();
      const by = { ...(name?.value.trim() ? { author: name.value.trim() } : {}), role: who.role };
      if (!o.edit) localStorage.setItem(ME_KEY, JSON.stringify({ name: name?.value.trim() ?? '', role: who.role }));
      if (o.edit) store(comments().map((c) => (c.id === o.edit!.id && c.text !== t ? changed(c, { text: t }) : c)));
      else if (o.reply) store(comments().map((c) => (c.id === o.reply!.id ? changed(c, { reply: { id: newId(), text: t, at: Date.now(), ...by } }) : c)));
      else {
        const c: Comment = { id: newId(), para: at!.para, ...(at!.quote ? { quote: at!.quote, span: at!.span } : {}), text: t, at: Date.now(), ...by };
        current = c.id;
        tab = 'comments';
        store([...comments(), c]);
        host.say('Komentar disimpan. Semua komentar ada di panel Komentar.');
      }
      d.close();
    });
    d.addEventListener('close', () => d.remove());
    document.body.appendChild(d);
    host.showDialog(d);
    autosize(text);
    // Writing is what this sheet is for, and the writer asked for it: here the keyboard may come up.
    text.focus();
  }

  function mark(): void {
    const view = host.view();
    if (!view) return;
    const r = toggleBookmark(bookmarks(), cursorParagraph(view.state).id, newId());
    storeMarks(r.list);
    host.say(r.added ? 'Penanda dipasang. Daftarnya ada di panel Komentar.' : 'Penanda dilepas.');
  }

  /** Out of the script, into the drawer. Undo brings the text back; the piece stays in the drawer. */
  function toDrawer(): void {
    const view = host.view();
    const out = view && takeOut(view.state);
    if (!view || !out) return host.say('Pilih dulu teks di naskah yang ingin dipindahkan ke laci.');
    view.dispatch(out.tr);
    host.patch({ scraps: [...scraps(), out.scrap] });
    render();
    host.say('Dipindahkan ke laci. Isinya ada di panel Komentar, tab Laci.');
  }

  // ---------- the small menu beside Undo and Redo ----------
  const setPop = (open: boolean) => {
    if (open) {
      const has = bookmarks().some((b) => b.para === (host.view() ? cursorParagraph(host.view()!.state).id : ''));
      pop.querySelector('[data-mk="mark"] b')!.textContent = has ? 'Lepas penanda' : 'Pasang penanda';
    }
    pop.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
  };
  // Pressing these must leave the selection (and the keyboard) where they are.
  for (const el of [fab, pop]) el.addEventListener('pointerdown', (e) => e.preventDefault());
  fab.addEventListener('click', () => setPop(pop.hidden === true));
  pop.addEventListener('click', (e) => {
    const what = (e.target as HTMLElement).closest<HTMLElement>('[data-mk]')?.dataset.mk;
    if (!what) return;
    setPop(false);
    if (what === 'comment') void write();
    else if (what === 'mark') mark();
    else if (what === 'scrap') toDrawer();
    else if (what === 'history') host.lineHistory();
    else if (what === 'alts') host.alternates();
    else host.openPanel();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!pop.hidden && !(e.target as HTMLElement).closest('.undo-fab, #mark-pop')) setPop(false);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.hidden) setPop(false);
    if (!(e.ctrlKey || e.metaKey) || !e.altKey || e.isComposing || document.querySelector('dialog[open]')) return;
    if (e.code !== 'KeyM' && e.code !== 'KeyB') return;
    e.preventDefault();
    if (e.code === 'KeyM') void write();
    else mark();
  });

  // ---------- markers in the margin ----------
  document.querySelector('#paper')!.addEventListener(MARK_EVENT, (e) => {
    const d = (e as CustomEvent<{ comment?: string; bookmark?: string }>).detail;
    tab = d.comment ? 'comments' : 'bookmarks';
    current = d.comment ?? '';
    host.openPanel();
    update();
    box.querySelector(`[data-id="${CSS.escape(d.comment ?? d.bookmark ?? '')}"]`)?.scrollIntoView({ block: 'nearest' });
  });

  return {
    render,
    settle,
    /** Start tracking, or show what was tracked. */
    track() {
      if (!host.script()?.track) {
        host.patch({ track: startTracking(host.paragraphs(), me().name, Date.now()) });
        host.say('Mulai sekarang setiap perubahan dicatat. Daftarnya ada di panel Komentar, tab Perubahan.', 5000);
      }
      tab = 'track';
      host.openPanel();
      update();
    },
    /** After a new layout or another script: the marks in the editor and the list. */
    update,
    /** Another script was opened. */
    reset() {
      current = '';
      showDone = false;
      update();
    },
  };
}
