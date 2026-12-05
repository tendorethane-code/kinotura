import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/400-italic.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/courier-prime/700-italic.css';
import './style.css';

import type { EditorView } from 'prosemirror-view';
import { registerSW } from 'virtual:pwa-register';
import { createEditor, jumpToParagraph, setElementInView } from './editor/view';
import { FdxError, parseFdx, serializeFdx } from './fdx/fdx';
import { active } from './editor/active';
import { applyTheme, prefs, setPrefs } from './editor/prefs';
import { parseFountain, serializeFountain } from './fountain/fountain';
import { pickFdx, safeFileName, saveFdx, savePdf, saveText, type FsFileHandle } from './fileio';
import { paginate, type Layout } from './layout/paginate';
import { FORMAT_ORDER, PROFILES, specsFor } from './model/elements';
import { TITLE_FIELD_LABELS, fieldsFromLines, hasTitlePage, titleLines } from './model/titlepage';
import { newId, paragraphText, type ElementType, type FormatId, type Paragraph, type Script, type TitleFields } from './model/types';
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
  toolbar.replaceChildren();
  active.profile.toolbar.forEach((type, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.type = type;
    b.textContent = active.specs[type].label;
    b.title = `${active.specs[type].label} (Ctrl+${i + 1})`;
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
    const label = current?.script.print?.sceneNumbers ? p.extraAttrs?.Number || String(n) : String(n);
    b.innerHTML = `<span class="num"></span><span class="txt"></span><span class="pg">${pages.get(i) ?? ''}</span>`;
    (b.querySelector('.num') as HTMLElement).textContent = label;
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
  view = createEditor(paper, { ...rec.script, format: rec.script.format ?? 'film' }, {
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
  buildToolbar();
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
    const base = f.name.replace(/\.(fdx|fountain|spmd|txt)$/i, '');
    const isFdx = /\.fdx$/i.test(f.name) || f.text.trimStart().startsWith('<?xml') || f.text.includes('<FinalDraft');
    const isFountain = /\.(fountain|spmd|txt)$/i.test(f.name);
    if (!isFdx && !isFountain) {
      say('Kinotura bisa membuka .fdx (Final Draft) dan .fountain.');
      return;
    }
    const { script, warnings } = isFdx ? parseFdx(f.text, base) : parseFountain(f.text, base);
    await createAndOpen(script);
    if (f.handle && isFdx) handles.set(current!.id, f.handle);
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
  $<HTMLInputElement>('#pdf-numbers').checked = !!current?.script.print?.sceneNumbers;
  $('#pdf-title-row').hidden = !hasTitlePage(current?.script.titlePage);
  dlgPdf.showModal();
}

async function actionFountain(): Promise<void> {
  if (!current) return;
  await flushSave();
  const how = await saveText(serializeFountain(currentScript()), `${safeFileName(current.title)}.fountain`, 'text/plain');
  if (how !== 'cancelled') say(how === 'shared' ? 'File .fountain dibagikan.' : 'File .fountain diunduh.');
}

// ---------- new script and settings ----------

const dlgNew = $<HTMLDialogElement>('#dlg-new');
const dlgSettings = $<HTMLDialogElement>('#dlg-settings');

function renderFormats(container: HTMLElement, name: string, selected: FormatId): void {
  container.replaceChildren(
    ...FORMAT_ORDER.map((id) => {
      const p = PROFILES[id];
      const label = document.createElement('label');
      label.className = 'format';
      label.innerHTML = `<input type="radio" name="${name}" value="${id}"><span><strong></strong><small></small></span>`;
      (label.querySelector('strong') as HTMLElement).textContent = p.label;
      (label.querySelector('small') as HTMLElement).textContent = p.description;
      (label.querySelector('input') as HTMLInputElement).checked = id === selected;
      return label;
    }),
  );
}

function chosenFormat(container: HTMLElement): FormatId {
  return ((container.querySelector('input:checked') as HTMLInputElement | null)?.value as FormatId) ?? 'film';
}

function actionNew(): void {
  renderFormats($('#new-formats'), 'new-format', 'film');
  $<HTMLInputElement>('#new-title').value = '';
  dlgLibrary.close();
  dlgNew.showModal();
}

$('#new-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const format = chosenFormat($('#new-formats'));
  const title = $<HTMLInputElement>('#new-title').value.trim() || 'Naskah baru';
  dlgNew.close();
  await createAndOpen(emptyScript(title, format));
});

const TITLE_KEYS = Object.keys(TITLE_FIELD_LABELS) as (keyof TitleFields)[];

function actionSettings(): void {
  if (!current) return;
  const s = current.script;
  renderFormats($('#set-formats'), 'set-format', s.format ?? 'film');
  $('#set-format-note').hidden = !s.elementOverrides;
  $<HTMLInputElement>('#set-numbers').checked = !!s.print?.sceneNumbers;
  $<HTMLInputElement>('#set-contd').checked = s.print?.autoContd !== false;
  $<HTMLInputElement>('#set-more').checked = (s.print?.more ?? '(MORE)') !== '';
  $<HTMLSelectElement>('#set-grid').value = s.print?.grid ?? 'standard';
  $<HTMLSelectElement>('#set-paper').value = s.print?.pageSize ?? 'letter';
  $<HTMLInputElement>('#set-firstnum').checked = !!s.print?.numberFirstPage;
  $<HTMLSelectElement>('#set-sides').value = s.print?.sceneNumberSides ?? 'both';
  $<HTMLInputElement>('#set-scenestart').value = String(s.print?.sceneNumberStart ?? 1);
  $<HTMLInputElement>('#set-splitdlg').checked = s.print?.splitDialogue !== false;
  $<HTMLInputElement>('#set-splitact').checked = s.print?.splitAction !== false;
  $<HTMLInputElement>('#set-header').value = s.print?.header ?? '';
  $<HTMLInputElement>('#set-footer').value = s.print?.footer ?? '';
  const pr = prefs();
  $<HTMLInputElement>('#pref-suggest').checked = pr.suggestions;
  $<HTMLInputElement>('#pref-detect').checked = pr.autodetect;
  $<HTMLInputElement>('#pref-typewriter').checked = pr.typewriter;
  $<HTMLSelectElement>('#pref-theme').value = pr.theme;
  const fields: TitleFields = s.titlePage?.fields ?? (s.titlePage?.lines ? fieldsFromLines(s.titlePage.lines) : { title: current.title });
  const box = $('#set-title-fields');
  box.replaceChildren(
    ...TITLE_KEYS.map((k) => {
      const label = document.createElement('label');
      label.textContent = TITLE_FIELD_LABELS[k];
      const multi = k === 'contact' || k === 'notes';
      const input = document.createElement(multi ? 'textarea' : 'input') as HTMLInputElement | HTMLTextAreaElement;
      input.name = k;
      input.value = fields[k] ?? '';
      if (multi) (input as HTMLTextAreaElement).rows = 3;
      label.appendChild(input);
      return label;
    }),
  );
  dlgSettings.showModal();
}

$('#settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  await flushSave();
  const s = currentScript();
  const format = chosenFormat($('#set-formats'));
  if (format !== (s.format ?? 'film')) {
    s.format = format;
    delete s.elementOverrides;
  }
  const more = $<HTMLInputElement>('#set-more').checked;
  s.print = {
    ...s.print,
    sceneNumbers: $<HTMLInputElement>('#set-numbers').checked,
    autoContd: $<HTMLInputElement>('#set-contd').checked,
    more: more ? s.print?.more || '(MORE)' : '',
    contd: more ? s.print?.contd || " (CONT'D)" : '',
    grid: $<HTMLSelectElement>('#set-grid').value as 'standard' | 'writerduet',
    pageSize: $<HTMLSelectElement>('#set-paper').value as 'letter' | 'a4',
    numberFirstPage: $<HTMLInputElement>('#set-firstnum').checked,
    sceneNumberSides: $<HTMLSelectElement>('#set-sides').value as 'both' | 'left' | 'right',
    sceneNumberStart: Math.max(1, Number($<HTMLInputElement>('#set-scenestart').value) || 1),
    splitDialogue: $<HTMLInputElement>('#set-splitdlg').checked,
    splitAction: $<HTMLInputElement>('#set-splitact').checked,
    header: $<HTMLInputElement>('#set-header').value.trim(),
    footer: $<HTMLInputElement>('#set-footer').value.trim(),
  };
  setPrefs({
    suggestions: $<HTMLInputElement>('#pref-suggest').checked,
    autodetect: $<HTMLInputElement>('#pref-detect').checked,
    typewriter: $<HTMLInputElement>('#pref-typewriter').checked,
    theme: $<HTMLSelectElement>('#pref-theme').value as 'system' | 'light' | 'dark',
  });
  const fields: TitleFields = {};
  for (const k of TITLE_KEYS) {
    const v = ($('#set-title-fields').querySelector(`[name="${k}"]`) as HTMLInputElement).value.trim();
    if (v) fields[k] = v;
  }
  const before = JSON.stringify(s.titlePage?.fields ?? (s.titlePage?.lines ? fieldsFromLines(s.titlePage.lines) : { title: current.title }));
  if (JSON.stringify(fields) !== before) s.titlePage = { ...s.titlePage, fields, edited: true };
  current.script = s;
  current.updatedAt = Date.now();
  await putScript(current);
  dlgSettings.close();
  openInEditor(current);
  say('Pengaturan disimpan.');
});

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
  const style = $<HTMLSelectElement>('#wm-style').value as 'pattern' | 'center' | 'both';
  const watermark = wmOn.checked && text ? { text, recipient: to || undefined, date, opacity, style } : undefined;
  const numbers = $<HTMLInputElement>('#pdf-numbers').checked;
  if (numbers !== !!current.script.print?.sceneNumbers) {
    current.script.print = { ...current.script.print, sceneNumbers: numbers };
    dirty = true;
  }
  try {
    const { layoutToPdf } = await import('./pdf/export');
    const s = currentScript();
    const layout = paginate(paragraphs, { specs: specsFor(s), print: s.print });
    const withTitle = $<HTMLInputElement>('#pdf-title').checked && hasTitlePage(s.titlePage);
    const bytes = await layoutToPdf(layout, { title: current.title, watermark, print: s.print, date, titlePage: withTitle ? titleLines(s.titlePage) : undefined });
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
  new: actionNew,
  open: actionOpen,
  save: actionSave,
  fountain: actionFountain,
  settings: actionSettings,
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
$('#btn-new').addEventListener('click', actionNew);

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
  applyTheme();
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
