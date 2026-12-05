import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/400-italic.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/courier-prime/700-italic.css';
import './style.css';

import type { EditorView } from 'prosemirror-view';
import { registerSW } from 'virtual:pwa-register';
import { createEditor, jumpToParagraph, setElementInView } from './editor/view';
import { FdxError, parseFdx, serializeFdx } from './fdx/fdx';
import { pickFdx, safeFileName, saveFdx, savePdf, type FsFileHandle } from './fileio';
import { paginate, type Layout } from './layout/paginate';
import { ELEMENTS, TOOLBAR_ORDER } from './model/elements';
import { newId, paragraphText, type ElementType, type Paragraph, type Script } from './model/types';
import { emptyScript, sampleScript } from './sample';
import {
  SNAPSHOT_EVERY_MS,
  addSnapshot,
  deleteScript,
  getScript,
  listScripts,
  listSnapshots,
  putScript,
  requestPersistence,
  type StoredScript,
} from './storage/db';

registerSW({ immediate: true });

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const paper = $('#paper');
const titleInput = $<HTMLInputElement>('#title');
const statusEl = $('#status');
const toolbar = $('#toolbar');
const sceneList = $('#scene-list');
const pageCount = $('#page-count');
const toast = $('#toast');
const LAST_KEY = 'kinotura:last';

let current: StoredScript | undefined;
let view: EditorView | undefined;
let paragraphs: Paragraph[] = [];
let layout: Layout | undefined;
let saveTimer: number | undefined;
let lastSnapshotAt = 0;
let dirty = false;
const handles = new Map<string, FsFileHandle>();

// ---------- feedback ----------

let toastTimer: number | undefined;
function say(msg: string, ms = 3200): void {
  toast.textContent = msg;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), ms);
}

function setStatus(text: string, kind: 'ok' | 'busy' | 'error' = 'ok'): void {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind;
}

// ---------- saving ----------

function currentScript(): Script {
  return { ...current!.script, title: current!.title, paragraphs };
}

async function flushSave(): Promise<void> {
  if (!current || !dirty) return;
  window.clearTimeout(saveTimer);
  saveTimer = undefined;
  dirty = false;
  current.script = currentScript();
  current.updatedAt = Date.now();
  setStatus('Menyimpan…', 'busy');
  try {
    await putScript(current);
    if (Date.now() - lastSnapshotAt >= SNAPSHOT_EVERY_MS) {
      lastSnapshotAt = Date.now();
      await addSnapshot(current.id, current.script);
    }
    if (!dirty) setStatus('Tersimpan');
  } catch (e) {
    dirty = true;
    setStatus('Gagal menyimpan!', 'error');
    say(`Gagal menyimpan ke perangkat: ${(e as Error).message}. Simpan .fdx sekarang sebagai cadangan.`, 8000);
  }
}

function scheduleSave(): void {
  dirty = true;
  setStatus('Belum tersimpan…', 'busy');
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushSave, 700);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flushSave();
});
window.addEventListener('pagehide', () => void flushSave());

// ---------- editor ----------

function renderToolbar(active?: ElementType): void {
  toolbar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.type === active);
    b.setAttribute('aria-pressed', String(b.dataset.type === active));
  });
}

function buildToolbar(): void {
  TOOLBAR_ORDER.forEach((type, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.type = type;
    b.textContent = ELEMENTS[type].label;
    b.title = `${ELEMENTS[type].label} (Ctrl+${i + 1})`;
    // Keep focus (and the on-screen keyboard) in the editor.
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', () => view && setElementInView(view, type));
    toolbar.appendChild(b);
  });
}

function pageOfParagraph(l: Layout): Map<number, number> {
  const map = new Map<number, number>();
  l.pages.forEach((p, i) => p.lines.forEach((line) => line && !map.has(line.para) && map.set(line.para, i + 1)));
  return map;
}

function renderScenes(): void {
  if (!layout) return;
  const pages = pageOfParagraph(layout);
  sceneList.replaceChildren();
  let n = 0;
  paragraphs.forEach((p, i) => {
    if (p.type !== 'scene') return;
    n += 1;
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.innerHTML = `<span class="num">${n}</span><span class="txt"></span><span class="pg">${pages.get(i) ?? ''}</span>`;
    (b.querySelector('.txt') as HTMLElement).textContent = paragraphText(p).toUpperCase() || '(adegan tanpa judul)';
    b.addEventListener('click', () => {
      if (view) jumpToParagraph(view, i);
      document.body.classList.remove('scenes-open');
    });
    li.appendChild(b);
    sceneList.appendChild(li);
  });
  if (n === 0) sceneList.innerHTML = '<li class="empty">Belum ada adegan. Ketik INT. atau EXT. untuk mulai.</li>';
  const total = layout.pages.length;
  pageCount.textContent = `· ${total} hal.`;
}

function openInEditor(rec: StoredScript): void {
  void flushSave();
  current = rec;
  paragraphs = rec.script.paragraphs;
  lastSnapshotAt = 0;
  titleInput.value = rec.title;
  localStorage.setItem(LAST_KEY, rec.id);
  view?.destroy();
  paper.replaceChildren();
  view = createEditor(paper, rec.script, {
    onChange(ps) {
      paragraphs = ps;
      scheduleSave();
    },
    onCursor: renderToolbar,
    onLayout(l, ps) {
      layout = l;
      paragraphs = ps;
      renderScenes();
    },
  });
  setStatus('Tersimpan');
  view.focus();
}

async function createAndOpen(script: Script): Promise<void> {
  const rec: StoredScript = { id: newId(), title: script.title, updatedAt: Date.now(), script };
  await putScript(rec);
  openInEditor(rec);
}

titleInput.addEventListener('input', () => {
  if (!current) return;
  current.title = titleInput.value;
  scheduleSave();
});

// ---------- actions ----------

async function actionOpen(): Promise<void> {
  try {
    const f = await pickFdx();
    if (!f) return;
    if (!/\.fdx$/i.test(f.name) && !f.text.includes('<FinalDraft')) {
      say('File ini bukan .fdx (Final Draft).');
      return;
    }
    const { script, warnings } = parseFdx(f.text, f.name.replace(/\.fdx$/i, ''));
    await createAndOpen(script);
    if (f.handle) handles.set(current!.id, f.handle);
    say(warnings.length ? `Dibuka, dengan catatan: ${warnings[0]}` : `“${script.title}” dibuka.`);
  } catch (e) {
    say(e instanceof FdxError ? e.message : `Gagal membuka file: ${(e as Error).message}`, 6000);
  }
}

async function actionSave(): Promise<void> {
  if (!current) return;
  await flushSave();
  try {
    const xml = serializeFdx(currentScript());
    const res = await saveFdx(xml, `${safeFileName(current.title)}.fdx`, handles.get(current.id));
    if (res.handle) handles.set(current.id, res.handle);
    const msg = { 'in-place': `Tersimpan ke ${res.handle?.name ?? 'file'}.`, shared: 'File .fdx dibagikan.', downloaded: 'File .fdx diunduh.', cancelled: '' }[res.how];
    if (msg) say(msg);
  } catch (e) {
    say(`Gagal menyimpan .fdx: ${(e as Error).message}`, 6000);
  }
}

const dlgMenu = $<HTMLDialogElement>('#dlg-menu');
const dlgLibrary = $<HTMLDialogElement>('#dlg-library');
const dlgPdf = $<HTMLDialogElement>('#dlg-pdf');

function fmtTime(t: number): string {
  return new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

async function renderLibrary(): Promise<void> {
  const list = $('#script-list');
  list.replaceChildren();
  for (const rec of await listScripts()) {
    const li = document.createElement('li');
    li.className = rec.id === current?.id ? 'current' : '';
    li.innerHTML = `<button class="open"><strong></strong><small>${fmtTime(rec.updatedAt)}</small></button><button class="ghost danger" aria-label="Hapus">Hapus</button>`;
    (li.querySelector('strong') as HTMLElement).textContent = rec.title || 'Tanpa judul';
    li.querySelector('.open')!.addEventListener('click', async () => {
      const fresh = await getScript(rec.id);
      if (fresh) openInEditor(fresh);
      dlgLibrary.close();
    });
    li.querySelector('.danger')!.addEventListener('click', async () => {
      if (!confirm(`Hapus “${rec.title}” dari perangkat ini? Riwayatnya ikut terhapus.`)) return;
      await deleteScript(rec.id);
      if (rec.id === current?.id) {
        const rest = await listScripts();
        if (rest[0]) openInEditor(rest[0]);
        else await createAndOpen(emptyScript());
      }
      await renderLibrary();
    });
    list.appendChild(li);
  }

  const snaps = $('#snapshot-list');
  snaps.replaceChildren();
  const items = current ? await listSnapshots(current.id) : [];
  if (!items.length) snaps.innerHTML = '<li class="empty">Belum ada.</li>';
  for (const s of items) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${fmtTime(s.at)} · ${s.script.paragraphs.length} paragraf</span><button class="ghost">Pulihkan</button>`;
    li.querySelector('button')!.addEventListener('click', async () => {
      if (!current || !confirm('Pulihkan versi ini? Versi sekarang disimpan dulu ke riwayat.')) return;
      await flushSave();
      await addSnapshot(current.id, currentScript());
      current.script = { ...s.script, title: current.title };
      current.updatedAt = Date.now();
      await putScript(current);
      openInEditor(current);
      dlgLibrary.close();
      say('Versi lama dipulihkan.');
    });
    snaps.appendChild(li);
  }
}

async function actionLibrary(): Promise<void> {
  await flushSave();
  await renderLibrary();
  dlgLibrary.showModal();
}

function renderShares(): void {
  const list = $('#share-list');
  list.replaceChildren();
  const shares = current?.shares ?? [];
  if (!shares.length) list.innerHTML = '<li class="empty">Belum pernah.</li>';
  for (const s of [...shares].reverse()) {
    const li = document.createElement('li');
    li.textContent = `${s.to} · ${new Date(s.at).toLocaleDateString('id-ID')} · ${s.watermark}`;
    list.appendChild(li);
  }
}

function actionPdf(): void {
  renderShares();
  dlgPdf.showModal();
}

const wmOn = $<HTMLInputElement>('#wm-on');
wmOn.addEventListener('change', () => ($('#wm-fields').hidden = !wmOn.checked));

$('#pdf-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  await flushSave();
  const text = $<HTMLInputElement>('#wm-text').value.trim();
  const to = $<HTMLInputElement>('#wm-to').value.trim();
  const opacity = Number($<HTMLInputElement>('#wm-opacity').value) / 100;
  const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const watermark = wmOn.checked && text ? { text, recipient: to || undefined, date, opacity } : undefined;
  try {
    const { layoutToPdf } = await import('./pdf/export');
    const bytes = await layoutToPdf(paginate(paragraphs), { title: current.title, watermark });
    const base = safeFileName(current.title);
    const how = await savePdf(bytes, watermark && to ? `${base} - untuk ${safeFileName(to)}.pdf` : `${base}.pdf`);
    if (how === 'cancelled') return;
    if (watermark && to) {
      current.shares = [...(current.shares ?? []), { to, at: new Date().toISOString(), watermark: text }];
      dirty = true;
      await flushSave();
    }
    dlgPdf.close();
    say(how === 'shared' ? 'PDF dibagikan.' : 'PDF diunduh.');
  } catch (err) {
    say(`Gagal bikin PDF: ${(err as Error).message}`, 6000);
  }
});

const ACTIONS: Record<string, () => unknown> = {
  library: actionLibrary,
  open: actionOpen,
  save: actionSave,
  pdf: actionPdf,
};

document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
  b.addEventListener('click', () => {
    dlgMenu.close();
    void ACTIONS[b.dataset.action!]?.();
  }),
);
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((b) =>
  b.addEventListener('click', () => (b.closest('dialog') as HTMLDialogElement).close()),
);
document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  }),
);
$('#btn-menu').addEventListener('click', () => dlgMenu.showModal());
$('#btn-scenes').addEventListener('click', () => document.body.classList.toggle('scenes-open'));
$('#btn-new').addEventListener('click', async () => {
  dlgLibrary.close();
  await createAndOpen(emptyScript());
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void actionSave();
  }
});

// Keep the element toolbar above the on-screen keyboard (iOS does not resize the layout viewport).
const vv = window.visualViewport;
if (vv) {
  const place = () => {
    const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', `${covered}px`);
  };
  vv.addEventListener('resize', place);
  vv.addEventListener('scroll', place);
  place();
}

// ---------- start ----------

async function start(): Promise<void> {
  buildToolbar();
  const persisted = await requestPersistence().catch(() => 'unsupported' as const);
  if (persisted !== true) {
    const note = $('#persist-note');
    note.hidden = false;
    note.textContent = 'Browser belum menjamin penyimpanan permanen di perangkat ini. Rajin-rajin “Simpan .fdx” sebagai cadangan.';
  }
  const all = await listScripts();
  const last = localStorage.getItem(LAST_KEY);
  const rec = all.find((r) => r.id === last) ?? all[0];
  if (rec) openInEditor(rec);
  else await createAndOpen(sampleScript());
}

void start();
