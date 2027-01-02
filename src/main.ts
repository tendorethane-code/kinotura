import { whenClosing, whenOpenedWith } from './native';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './fonts/tinta.css';
import interRegular from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import tintaRegular from './fonts/tinta-latin-400-normal.woff?url';
import tintaBold from './fonts/tinta-latin-700-normal.woff?url';
import tintaItalic from './fonts/tinta-latin-400-italic.woff?url';
import tintaBoldItalic from './fonts/tinta-latin-700-italic.woff?url';
import interBold from '@fontsource/inter/files/inter-latin-700-normal.woff?url';
import './style.css';
import './features.css';

import type { EditorView } from 'prosemirror-view';
import { registerSW } from 'virtual:pwa-register';
import { createEditor, cursorParagraph, focusEditor, runEdit, toggleDualInView, jumpToParagraph, relayout, setElementInView, setFindHighlight, setReading } from './editor/view';
import { clearSceneNumbers, fixedSceneNumbers, isCentered } from './editor/commands';
import { docToParagraphs } from './editor/schema';
import { findAll, replaceAll, replaceCurrent, selectNext } from './editor/find';
import { TableRead, castFor, speechSupported } from './editor/tableread';
import { setActivePrint, setActiveTitle, setRevisionMode } from './editor/active';
import { REVISION_SETS, clearRevision } from './model/revisions';
import { buildReport, formatEighths, reportCsv, type Report } from './reports';
import { FdxError, serializeFdx } from './fdx/fdx';
import { active } from './editor/active';
import { applyTheme, applyToolbarPos, prefs, setPrefs, DESKTOP_QUERY } from './editor/prefs';
import { initZoom, isPageView } from './editor/zoom';
import { initCards } from './cards';
import { initStory } from './story';
import { initBeats } from './beats';
import { initPeople, renameDialog } from './people';
import { initSplit } from './split';
import { initMind, mindStore, type MindHost } from './mind';
import type { AppHost } from './sheet';
import { initComments, me } from './comments';
import { initAlternates } from './altsheet';
import { signChanges } from './model/track';
import { initCompare } from './compare';
import { initLibrary } from './library';
import { initLanes } from './lanes';
import { structureLines, type StructureLine } from './model/lanes';
import { buildStoryMap } from './model/structure';
import { initTimeline } from './timeline';
import { deviceId, exported, textState, touched } from './device';
import { driveForget, driveOn, initDrive } from './drivesync';
import { initProduction } from './production';
import { parasOfScenes, pickPages, scenesOf } from './model/pick';
import { pickScenes } from './scenepick';
import { initNavigator } from './navigator';
import { initWriting } from './writing';
import { NOT_TYPED, TypedCount } from './editor/typed';
import { mergeComments } from './model/merge';
import { logWriting } from './model/writing';
import { inOrder, openComments, plain, roleOf, speechColors } from './model/marks';
import { initWorkspace, type RailAction } from './workspace';
import { icon } from './icons';
import type { DocOptions } from './convert/blocks';
import type { Imported } from './convert/import';
import { serializeFountain } from './fountain/fountain';
import { pickFile, safeFileName, saveFdx, savePdf, saveBlob, saveProject, saveText, type FsFileHandle, type OpenedFile } from './fileio';
import { ProjectError, backupState, compareWithLocal, looksLikeProject, mergeEdits, parseProject, serializeProject } from './project';
import { pageName, paginate, type Layout } from './layout/paginate';
import { bandDate, sameBands } from './model/bands';
import { FORMAT_ORDER, PROFILES, sceneLabel, specsFor } from './model/elements';
import { hasTitlePage } from './model/titlepage';
import { pdfParts, type PdfContent } from './pdf/compose';
import { isMac, shortcutGroups } from './shortcuts';
import { choiceDialog, confirmDialog, infoDialog, promptDialog } from './ask';
import type { Lock } from './pdf/encrypt';
import { newTraceCode, type SecurityLevel } from './pdf/tracecode';
import { initKeyboard, nameDialog } from './a11y';
import { initCheckup } from './checkup';
import { checkScript } from './health';
import { esc } from './ui';
import { openLineHistory } from './linehistory';
import { keepLastWords, restoreLastWords } from './lastwords';
import { SaveQueue } from './saves';
import { renderTips, resetTips } from './tips';
import { PositionMemory, resolveResume, sceneAt } from './position';
import { newId, paragraphText, type ElementType, type FormatId, type Paragraph, type Script } from './model/types';
import { astray } from './model/anchor';
import { SAMPLE_TITLE, emptyScript, sampleScript } from './sample';
import {
  SNAPSHOT_EVERY_MS,
  addSnapshot,
  changeScript,
  deleteScript,
  getScript,
  listScripts,
  listSnapshots,
  nameSnapshot,
  putScript,
  seenScript,
  seenState,
  letGo,
  requestPersistence,
  type StoredScript,
  type ExportKind,
} from './storage/db';


const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

// New version: never reload on our own (GPT review: autoUpdate could reload before the last edit was stored). A small
// bar offers "Perbarui"; it saves first and reloads only when the save succeeded. A tab left open (the owner's
// laptop) checks again whenever it comes back to the front and every 30 minutes.
let updateWaiting = false;
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateWaiting = true;
    showUpdateBar();
  },
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => void reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      check();
      if (updateWaiting) showUpdateBar();
    });
    window.setInterval(check, 30 * 60 * 1000);
  },
});
function showUpdateBar(): void {
  $('#update-bar').hidden = false;
}
$('#update-later').addEventListener('click', () => ($('#update-bar').hidden = true));
$('#update-go').addEventListener('click', async () => {
  const go = $<HTMLButtonElement>('#update-go');
  go.disabled = true;
  if (await saveConfirmed()) {
    // Nothing may be typed between this moment and the reload: it could no longer be stored.
    document.body.inert = true;
    await updateSW(true).catch(() => {});
    // A page that was never controlled by the old worker (first visit) gets no "controlling" event, so no reload
    // comes; the work is stored at this point, so reload ourselves.
    window.setTimeout(() => location.reload(), 3000);
    return;
  }
  go.disabled = false;
  say('Naskah belum berhasil disimpan, jadi pembaruan ditunda. Coba lagi sebentar lagi.', 6000);
});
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
let paraCache: Paragraph[] = [];
let paraDoc: unknown;
/** The script's paragraphs, built from the editor only when needed (not on every keystroke). */
function paras(): Paragraph[] {
  if (view && view.state.doc !== paraDoc) {
    paraDoc = view.state.doc;
    paraCache = docToParagraphs(view.state.doc);
  }
  return paraCache;
}
let layout: Layout | undefined;
/** The document `layout` was made from: page numbers of an older document are never shown as current. */
let layoutDoc: unknown;
/**
 * The layout of the script as it is now. The editor's own layout when it is up to date; otherwise (opened right
 * after typing, or before the first layout of a script) laid out here, once.
 */
function freshLayout(): Layout {
  if (layout && view && layoutDoc === view.state.doc) return layout;
  const s = currentScript();
  layout = paginate(paras(), { specs: specsFor(s), print: s.print });
  layoutDoc = view?.state.doc;
  return layout;
}
let saveTimer: number | undefined;
let dirty = false;
const handles = new Map<string, FsFileHandle>();

// ---------- icons: every <i data-ic="name"> becomes the app's own SVG icon ----------

function hydrateIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('i[data-ic]').forEach((el) => (el.outerHTML = icon(el.dataset.ic!)));
}
hydrateIcons();

// ---------- page view and zoom ----------

const viewBtn = $<HTMLButtonElement>('#btn-view');
const zoom = initZoom({
  desk: $('.desk'),
  paper,
  label: $('#zoom-label'),
  onChange() {
    const page = isPageView();
    viewBtn.setAttribute('aria-pressed', String(page));
    viewBtn.title = page ? 'Tampilan halaman (ketuk untuk tampilan alir)' : 'Tampilan alir (ketuk untuk tampilan halaman)';
  },
});
zoom.apply();
applyToolbarPos();
matchMedia(DESKTOP_QUERY).addEventListener('change', () => {
  applyToolbarPos();
  zoom.apply();
});
viewBtn.addEventListener('click', () => {
  zoom.toggleView();
  say(isPageView() ? 'Tampilan halaman. Cubit dengan dua jari atau pakai tombol − dan + untuk memperbesar.' : 'Tampilan alir: teks mengikuti lebar layar.');
  if (view) focusEditor(view);
});
// Lock typing: read and zoom without the keyboard coming up on every tap (this session only).
let typingLocked = false;
const lockBtn = $<HTMLButtonElement>('#zoom-lock');
function applyLock(): void {
  view?.setProps({ editable: () => !typingLocked });
  document.body.classList.toggle('typing-locked', typingLocked);
  lockBtn.setAttribute('aria-pressed', String(typingLocked));
}
lockBtn.addEventListener('pointerdown', (e) => e.preventDefault());
lockBtn.addEventListener('click', () => {
  typingLocked = !typingLocked;
  if (typingLocked) (document.activeElement as HTMLElement | null)?.blur();
  applyLock();
  say(typingLocked ? 'Mode baca aktif: keyboard tidak muncul saat naskah disentuh. Ketuk gembok lagi untuk kembali menulis.' : 'Mode tulis aktif kembali.');
  if (!typingLocked && view) focusEditor(view);
});
for (const [id, fn] of [['#zoom-in', () => zoom.step(1)], ['#zoom-out', () => zoom.step(-1)], ['#zoom-fit', () => zoom.fit()]] as const) {
  const b = $<HTMLButtonElement>(id);
  b.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the keyboard up
  b.addEventListener('click', fn);
}

// Theme choices apply at once (preview), saved with the settings.
document.querySelectorAll<HTMLInputElement>('input[name="pref-theme"]').forEach((r) =>
  r.addEventListener('change', () => setPrefs({ theme: r.value as 'system' | 'light' | 'dark' })),
);
$('#pref-ui').addEventListener('change', (e) => {
  setPrefs({ uiSize: Number((e.target as HTMLSelectElement).value) });
  applyToolbarGroup();
});
// Header/footer: insert a field where the cursor was in the last focused box.
let lastHF: HTMLInputElement = $<HTMLInputElement>('#set-header');
document.querySelectorAll<HTMLInputElement>('.band-set input[type="text"]').forEach((i) => i.addEventListener('focus', () => (lastHF = i)));
document.querySelectorAll<HTMLButtonElement>('[data-ins]').forEach((b) =>
  b.addEventListener('click', () => {
    const at = lastHF.selectionStart ?? lastHF.value.length;
    lastHF.value = lastHF.value.slice(0, at) + b.dataset.ins + lastHF.value.slice(lastHF.selectionEnd ?? at);
    lastHF.focus();
  }),
);

// ---------- workspace: rail, panel, documents ----------

const workspace = initWorkspace({
  script: () => current?.script,
  title: () => current?.title ?? '',
  setNotes(notes) {
    if (!current) return;
    current.script = { ...currentScript(), notes };
    scheduleSave();
    split.refresh();
  },
  setTitleFields(fields, stacked) {
    if (!current) return;
    const s = currentScript();
    if (JSON.stringify(s.titlePage?.fields ?? {}) === JSON.stringify(fields) && s.titlePage?.edited && !!s.titlePage.stacked === stacked) return;
    const { stacked: _old, ...tp } = s.titlePage ?? {};
    current.script = { ...s, titlePage: { ...tp, fields, edited: true, ...(stacked ? { stacked } : {}) } };
    scheduleSave();
  },
  rail(action) {
    // Cards, Story Map… cover the page: one at a time, and their button closes them again.
    const sheet = screens()[action];
    const wasOpen = sheet?.isOpen();
    closeScreens();
    if (sheet) return wasOpen ? undefined : sheet.open();
    void ACTIONS[action]?.();
  },
  closeCards: closeScreens,
  backToScript() {
    if (!typingLocked && view) focusEditor(view);
  },
  onPane: (p) => p === 'marks' && window.setTimeout(() => marks.render(), 0),
  say: (m) => say(m),
});

// Quick theme switch in the ⋯ menu.
function markTheme(): void {
  document.querySelectorAll<HTMLButtonElement>('.menu-theme [data-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === prefs().theme)));
}
document.querySelectorAll<HTMLButtonElement>('.menu-theme [data-theme]').forEach((b) =>
  b.addEventListener('click', () => {
    setPrefs({ theme: b.dataset.theme as 'system' | 'light' | 'dark' });
    markTheme();
  }),
);
markTheme();

// First visit: choose a theme and a view before writing.
const WELCOME_KEY = 'kinotura:welcomed';
/** The app in Indonesian or English: known before anything is drawn (index.html), so choosing another one starts it again. */
const LANG_KEY = 'kinotura:lang';
const language = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'id';
document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
  b.setAttribute('aria-checked', String(b.dataset.lang === language));
  b.addEventListener('click', async () => {
    if (b.dataset.lang === language) return;
    if (!(await saveConfirmed())) return say('Naskah belum berhasil disimpan, jadi bahasanya belum diganti. Coba lagi sebentar lagi.', 6000);
    localStorage.setItem(LANG_KEY, b.dataset.lang!);
    location.reload();
  });
});

function welcome(): void {
  if (localStorage.getItem(WELCOME_KEY)) return;
  const dlg = $<HTMLDialogElement>('#dlg-welcome');
  const phone = matchMedia('(max-width: 640px)').matches;
  dlg.querySelector<HTMLInputElement>(`input[name="welcome-view"][value="${phone ? 'flow' : 'page'}"]`)!.checked = true;
  // On a laptop the page view is always used: no need to ask.
  dlg.querySelectorAll<HTMLElement>('.welcome-view').forEach((e) => (e.hidden = !phone));
  dlg.querySelectorAll<HTMLInputElement>('input[name="welcome-theme"]').forEach((r) => r.addEventListener('change', () => setPrefs({ theme: r.value as 'system' | 'light' | 'dark' })));
  $('#welcome-go').addEventListener('click', () => {
    const v = dlg.querySelector<HTMLInputElement>('input[name="welcome-view"]:checked')?.value as 'page' | 'flow';
    setPrefs({ view: v });
    zoom.apply();
    markTheme();
    localStorage.setItem(WELCOME_KEY, '1');
    dlg.close();
    if (view) focusEditor(view);
  });
  showDialog(dlg);
}

// ---------- scene cards ----------

const cards = initCards($('#cards'), {
  view: () => view,
  paragraphs: () => paras(),
  layout: () => (current && view ? freshLayout() : layout),
  print: () => current?.script.print ?? {},
  jump: (i) => goToParagraph(i),
  say: (m) => say(m),
});

// ---------- story map ----------

const story = initStory($('#story'), {
  view: () => view,
  paragraphs: () => paras(),
  layout: () => (current && view ? freshLayout() : layout),
  print: () => current?.script.print ?? {},
  format: () => current?.script.format ?? 'film',
  structure: () => current?.script.structure,
  setStructure(structure) {
    if (!current) return;
    current.script = { ...currentScript(), structure };
    scheduleSave();
    lanes.refresh();
  },
  jump: (i) => goToParagraph(i),
  say: (m) => say(m),
  showDialog: (d) => showDialog(d),
  openTimeline: () => timeline.open(),
});

// ---------- beat board, characters ----------

const appHost: AppHost = {
  view: () => view,
  paragraphs: () => paras(),
  layout: () => (current && view ? freshLayout() : layout),
  print: () => current?.script.print ?? {},
  script: () => current?.script,
  patch(p) {
    if (!current) return;
    current.script = { ...currentScript(), ...p };
    scheduleSave();
    if ('people' in p || 'highlight' in p) marks.update();
    if ('beats' in p || 'plots' in p) lanes.refresh();
    if ('people' in p || 'mind' in p || 'beats' in p) split.refresh();
  },
  jump: (i) => goToParagraph(i),
  say: (m, ms) => say(m, ms),
  showDialog: (d) => showDialog(d),
};
const beats = initBeats({ ...appHost, openStory: () => story.open() });
const people = initPeople(appHost);
const mindHost: MindHost = {
  ...appHost,
  scriptId: () => current?.id ?? '',
  title: () => current?.title ?? '',
  cursorPara: () => view?.state.selection.$head.index(0) ?? 0,
  openBeat(id) {
    closeScreens();
    beats.openAt(id);
  },
  openPerson(name) {
    closeScreens();
    people.showPerson(name);
  },
  async saveImage(blob) {
    const how = await saveBlob(blob, `${safeFileName(current?.title ?? '')} - mind map.png`);
    if (how !== 'cancelled') say(how === 'shared' ? 'Gambar dibagikan.' : 'Gambar disimpan.');
  },
};
const ideas = mindStore(appHost);
const mind = initMind(mindHost, ideas);
const timeline = initTimeline({ ...appHost, openStory: () => story.open() });
const alternates = initAlternates(appHost);
const marks = initComments({ ...appHost, alternates: () => alternates.open(), pageOf: (l) => pageOfParagraph(l), openPanel: () => workspace.openPane('marks'), adopt: (p) => current && (current.script = { ...current.script, ...p }), lineHistory: async () => current && openLineHistory(appHost, await listSnapshots(current.id), fmtTime) });

const production = initProduction({
  ...appHost,
  async giveProduction(kind, d, dayId) {
    if (!current) return false;
    try {
      const m = await import('./model/production');
      const name = safeFileName(current.title);
      const { prod, rows } = d;
      const give = (data: string | Uint8Array, file: string, type: string) => saveBlob(new Blob([data as BlobPart], { type }), `${name} - ${file}`);
      let how;
      // With the mark that tells Excel it is UTF-8.
      if (kind === 'breakdown-csv') how = await give(`\uFEFF${m.breakdownCsv(prod, rows)}`, 'breakdown.csv', 'text/csv');
      else if (kind === 'schedule-csv') how = await give(`\uFEFF${m.scheduleCsv(prod, rows)}`, 'jadwal.csv', 'text/csv');
      else if (kind === 'ics') {
        if (!prod.days?.some((x) => x.date)) {
          say('Isi dulu tanggal syutingnya di Jadwal.');
          return false;
        }
        how = await give(m.calendarIcs(current.title, prod, rows), 'jadwal.ics', 'text/calendar');
      } else {
        say('Menyiapkan PDF…', 20_000);
        const pdf = await import('./pdf/sheets');
        const get = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
        const [regular, bold] = await Promise.all([get(interRegular), get(interBold)]);
        const job = { title: current.title || 'Tanpa judul', prod, rows, fonts: { regular, bold }, a4: current.script.print?.pageSize === 'a4' };
        const at = m.dayViews(prod, rows).find((v) => v.day.id === dayId);
        if (kind === 'breakdown-pdf') how = await savePdf(await pdf.breakdownPdf(job), `${name} - breakdown.pdf`);
        else if (kind === 'schedule-pdf') how = await savePdf(await pdf.schedulePdf(job), `${name} - jadwal.pdf`);
        else if (kind === 'dood-pdf') how = await savePdf(await pdf.doodPdf(job), `${name} - day out of days.pdf`);
        else if (at) how = await savePdf(await pdf.callSheetPdf(job, at.day.id), `${name} - call sheet hari ${at.n}.pdf`);
        if (how && how !== 'cancelled') {
          if (kind === 'sheet-pdf' && at) appHost.patch({ production: m.sentSheet(prod, at) });
          if (kind === 'schedule-pdf') appHost.patch({ production: m.sharedPlan(prod) });
        }
      }
      if (!how || how === 'cancelled') {
        hideToast();
        return false;
      }
      say(how === 'shared' ? 'File dibagikan.' : 'File diunduh.');
      return true;
    } catch (err) {
      say(`File gagal dibuat: ${(err as Error).message}`, 7000);
      return false;
    }
  },
  setPrint(p) {
    if (!current) return;
    current.script = { ...currentScript(), print: { ...current.script.print, ...p } };
    setActivePrint(current.script.print!);
    layoutDoc = undefined; // other page breaks for the same text
    relayout();
    scheduleSave();
  },
  setRevision(r) {
    if (!current) return;
    current.script = { ...currentScript(), revisionMode: r };
    setRevisionMode(r);
    renderToolbar(view?.state.selection.$from.parent.attrs.type as ElementType | undefined);
    scheduleSave();
  },
  exportRevised: () => openExport('pdf', 'revised'),
});
const compare = initCompare(appHost);
const checkup = initCheckup(appHost);
const navigator2 = initNavigator({
  ...appHost,
  async saveCsv(text) {
    // BOM so Excel reads UTF-8 correctly.
    await saveText(`\uFEFF${text}`, `${safeFileName(current?.title ?? '')} - scene.csv`, 'text/csv');
  },
});
const lanes = initLanes({
  ...appHost,
  cursorPara: () => view?.state.selection.$head.index(0) ?? 0,
  openBeat: (id) => {
    closeScreens();
    beats.openAt(id);
  },
  setBeatPages: (id, pages) => appHost.patch({ beats: current?.script.beats?.map((b) => (b.id === id ? { ...b, pages } : b)) }),
});

// ---------- split screen ----------

const split = initSplit($('#split'), $('#split-bar'), ideas, {
  ...mindHost,
  others: async () => (await readScripts()).filter((r) => r.id !== current?.id).map(({ id, title, script }) => ({ id, title, script })),
  docs: workspace.docs,
  tuck: workspace.tuck,
  openScreen(name, who) {
    closeScreens();
    if (name === 'people' && who) people.showPerson(who);
    else screens()[name]!.open();
  },
});
function toggleSplit(): void {
  closeScreens();
  if (!split.toggle()) say('Layar ini terlalu sempit untuk dibagi dua. Pakai tablet, laptop, atau jendela yang lebih lebar.', 4500);
}

function toggleLanes(): void {
  workspace.toScript();
  closeScreens();
  lanes.toggle();
  say(lanes.isOn() ? (current?.script.structure ? 'Garis struktur ditampilkan. Ketuk satu bagian untuk membukanya di naskah.' : 'Garis struktur ditampilkan. Bagi naskah ke dalam Act lewat Story Map supaya warnanya terisi.') : 'Garis struktur disembunyikan.', 4500);
}
const writing = initWriting({ ...appHost, flush: () => void flushSave() });

/** The screens that cover the page, by rail button. */
function screens(): Partial<Record<RailAction | 'compare' | 'navigator' | 'checkup' | 'timeline', { open(): void; close(): void; refresh(): void; flush(): void; isOpen(): boolean }>> {
  return { cards, beats, mind, story, people, compare, checkup, timeline, production, navigator: navigator2 };
}
/** True when one was open. */
function closeScreens(): boolean {
  const open = Object.values(screens()).filter((s) => s.isOpen());
  open.forEach((s) => s.close());
  return open.length > 0;
}

// ---------- feedback ----------

let toastTimer: number | undefined;
function hideToast(): void {
  window.clearTimeout(toastTimer);
  toast.classList.remove('show');
}

function say(msg: string, ms = 3200): void {
  if (!msg) return hideToast();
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
  return { ...current!.script, title: current!.title, paragraphs: paras() };
}

/** Last history version per script, by the clock of this session. */
const snapshotAt = new Map<string, number>();
const saves = new SaveQueue<StoredScript>(
  async (rec) => {
    if (await putScript(rec)) say('Naskah ini juga ditulis di tab lain. Versi dari sana disimpan di Riwayat versi.', 6000);
    otherTabs?.postMessage({ id: rec.id, updatedAt: rec.updatedAt });
    drive.soon();
    if (Date.now() - (snapshotAt.get(rec.id) ?? 0) < SNAPSHOT_EVERY_MS) return;
    snapshotAt.set(rec.id, Date.now());
    // The script itself is stored by now: a full history must not count as an unsaved script.
    await addSnapshot(rec.id, rec.script).catch(() => say('Naskah tersimpan, tetapi riwayat versinya tidak bisa ditambah. Penyimpanan perangkat mungkin penuh.', 6000));
  },
  (rec, error, first) => {
    if (noted && saves.clean) note();
    window.clearTimeout(retryTimer);
    if (saves.hasFailed) retryTimer = window.setTimeout(() => void saves.settle(), 10_000);
    const open = rec.id === current?.id;
    if (error) {
      setStatus(open ? 'Gagal menyimpan' : 'Ada naskah yang belum tersimpan', 'error');
      if (first) say(`${open ? 'Naskah ini' : `“${rec.title || 'Tanpa judul'}”`} gagal disimpan di perangkat (${error.message}). Kinotura akan mencoba lagi. Jangan tutup aplikasinya; ${open ? 'ekspor sekarang' : 'buka naskah itu, lalu ekspor'} sebagai cadangan.`, 10_000);
    } else if (saves.hasFailed) setStatus('Ada naskah yang belum tersimpan', 'error');
    else if (!dirty && (open || statusEl.dataset.kind === 'error')) setStatus('Tersimpan');
  },
);
let retryTimer: number | undefined;
/** A stored script with what is not written yet: storage alone can be older. */
const readScript = async (id: string): Promise<StoredScript | undefined> => saves.peek(id) ?? (await getScript(id));
async function readScripts(): Promise<StoredScript[]> {
  const stored = await listScripts();
  const newer = saves.all();
  if (!newer.length) return stored;
  return [...newer, ...stored.filter((r) => !saves.peek(r.id))].sort((a, b) => b.updatedAt - a.updatedAt);
}

async function flushSave(): Promise<void> {
  // Words just typed in a note, the title page or a card are still waiting for their own timer: take them along.
  flushPending();
  const rec = takeDirty();
  if (rec) {
    setStatus('Menyimpan…', 'busy');
    void saves.put(rec);
  }
  await saves.settle();
}

/** The open script with everything typed so far, if it has unsaved changes; it counts as handed over for saving. */
function takeDirty(): StoredScript | undefined {
  if (!current || !dirty) return undefined;
  window.clearTimeout(saveTimer);
  saveTimer = undefined;
  dirty = false;
  marks.settle();
  current.script = currentScript();
  touched(current);
  const textWas = textChanged;
  noteWriting(current);
  if (textWas && current.script.track) current.script = { ...current.script, track: signChanges(current.script.track, current.script.paragraphs, me().name, Date.now()) };
  return current;
}

const typed = new TypedCount();
/** Whether the text (not a note or a card) changed since the last save. */
let textChanged = false;
let lastMinute = 0;
function noteWriting(rec: StoredScript): void {
  if (!textChanged) return;
  textChanged = false;
  const minute = Math.floor(Date.now() / 60_000);
  const log = logWriting(rec.script.writing, Date.now(), typed.take(), minute !== lastMinute);
  lastMinute = minute;
  if (log === rec.script.writing) return;
  const was = rec.script.writing?.days ?? {};
  const sum = (d: Record<string, { w: number }>) => Object.values(d).reduce((n, x) => n + x.w, 0);
  rec.script = { ...rec.script, writing: log };
  if (rec === current) writing.wrote(sum(log!.days) - sum(was));
}

function flushPending(): void {
  workspace.flush();
  Object.values(screens()).forEach((s) => s.flush());
  split.flush();
}

/** Save now and say whether everything typed so far is really stored (gate for reloading into a new version). */
async function saveConfirmed(): Promise<boolean> {
  await flushSave();
  return !dirty && saves.clean;
}

function scheduleSave(): void {
  dirty = true;
  setStatus('Belum tersimpan…', 'busy');
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushSave, 700);
}

/** What is not stored yet, put down so that it survives the page (src/lastwords.ts). */
let noted = false;
function note(): boolean {
  const rest = saves.all().map((rec) => ({ rec, base: seenState(rec.id) }));
  noted = rest.length > 0;
  return keepLastWords(rest);
}
const leaving = (): boolean => {
  void flushSave();
  return note();
};
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && leaving());
window.addEventListener('pagehide', () => leaving() && letGo());
// Back from the browser's memory: another page may have gone on with the script meanwhile.
window.addEventListener('pageshow', (e) => e.persisted && location.reload());
// Only when storing really failed: leaving now would lose the words that are in memory alone.
window.addEventListener('beforeunload', (e) => saves.hasFailed && e.preventDefault());

// ---------- the same script in two tabs or windows ----------

/** Every save is announced, so another tab with that script open goes on from it instead of writing its older copy over it. */
const otherTabs = 'BroadcastChannel' in window ? new BroadcastChannel('kinotura-saved') : undefined;
if (otherTabs)
  otherTabs.onmessage = async (e: MessageEvent<{ id: string; updatedAt: number }>) => {
    const mine = current;
    if (!mine || e.data.id !== mine.id) return;
    const theirs = await getScript(mine.id);
    if (!theirs || current !== mine || theirs.updatedAt <= mine.updatedAt) return;
    if (dirty || saves.peek(mine.id) || document.querySelector('dialog[open]')) {
      // Typed in both at the same moment: this tab goes on, the other version stays in the history.
      await addSnapshot(theirs.id, theirs.script, theirs.updatedAt);
      seenScript(theirs);
      say('Naskah ini juga ditulis di tab lain. Versi dari sana disimpan di Riwayat versi.', 6000);
      return;
    }
    const at = view ? cursorParagraph(view.state).index : 0;
    const desk = $('.desk');
    const top = desk.scrollTop;
    openInEditor(theirs);
    if (view && !document.hasFocus()) desk.scrollTop = top;
    else if (view) jumpToParagraph(view, at);
  };

// ---------- editor ----------

toolbar.addEventListener('scroll', () => toolbar.classList.toggle('at-end', toolbar.scrollLeft + toolbar.clientWidth >= toolbar.scrollWidth - 4), { passive: true });

function renderToolbar(active?: ElementType): void {
  toolbar.querySelectorAll<HTMLButtonElement>('button[data-type]').forEach((b) => {
    b.classList.toggle('active', b.dataset.type === active);
    b.setAttribute('aria-pressed', String(b.dataset.type === active));
  });
  // Dual dialogue applies on a speech: dimmed elsewhere, renamed inside one.
  const dual = toolbar.querySelector<HTMLButtonElement>('.tb-dual');
  if (dual) {
    dual.classList.toggle('dim', !(active === 'character' || active === 'dialogue' || active === 'parenthetical'));
    const inDual = !!view?.state.selection.$from.parent.attrs.dualGroup;
    dual.querySelector('span')!.textContent = inDual ? 'Pisahkan' : 'Berdampingan';
  }
  toolbar.querySelector('.tb-rev')?.setAttribute('aria-pressed', String(!!current?.script.revisionMode?.active));
  markCenter();
  currentType = active ?? currentType;
  labelSwitch();
  const on = toolbar.querySelector<HTMLElement>('button[data-type].active');
  if (on && on.offsetParent && toolbar.scrollWidth > toolbar.clientWidth) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

/** The Tengah button follows the line at the cursor. */
function markCenter(): void {
  const a = view?.state.selection.$from.parent.attrs;
  const on = String(!!a && isCentered(a.type, a.extraAttrs));
  const b = toolbar.querySelector('.tb-center');
  // Runs on every keystroke: writing the same value again would still make the browser restyle.
  if (b && b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
}

/** While the tools are shown, the switch names the element at the cursor, so the writer always knows it. */
let currentType: ElementType | undefined;
function labelSwitch(): void {
  const sw = toolbar.querySelector<HTMLElement>('.tb-switch');
  if (!sw) return;
  const span = sw.querySelector('span')!;
  if (currentType && !active.specs[currentType]) currentType = undefined; // another format may not have it
  if (toolbarGroup === 'el' || !currentType) {
    span.textContent = toolbarGroup === 'el' ? 'Alat' : 'Elemen';
    sw.querySelector('svg')?.replaceWith(document.createRange().createContextualFragment(icon('swap')));
  } else {
    span.textContent = active.specs[currentType].label === 'Parenthetical' ? 'Parens' : active.specs[currentType].label;
    sw.querySelector('svg')?.replaceWith(document.createRange().createContextualFragment(icon(currentType)));
  }
}

// Undo / redo as a small floating pair at the bottom right (owner's request), above the zoom bar, always reachable.
for (const [id, cmd] of [['#fab-undo', 'undo'], ['#fab-redo', 'redo']] as const) {
  const b = $<HTMLButtonElement>(id);
  b.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the keyboard and the cursor where they are
  b.addEventListener('click', () => view && runEdit(view, cmd));
}
// It fades while the writer types or scrolls (it can sit over right-aligned text such as a TRANSITION on a phone)
// and comes back after a short pause, on hover, or as soon as it is touched (owner's choice).
const fab = $('.undo-fab');
let fabTimer = 0;
let fabHeldUntil = 0;
function dimFab(): void {
  // Right after a tap on undo/redo the editor scrolls to the change: stay solid so the next tap is easy to aim.
  if (performance.now() < fabHeldUntil) return;
  document.body.classList.add('fab-dim');
  window.clearTimeout(fabTimer);
  fabTimer = window.setTimeout(() => document.body.classList.remove('fab-dim'), 1200);
}
document.addEventListener(
  'beforeinput',
  (e) => {
    if (e.target instanceof Element && e.target.closest('.ProseMirror')) dimFab();
  },
  true,
);
document.addEventListener(
  'scroll',
  (e) => {
    const t = e.target;
    if (t instanceof Element && t.closest('dialog, .panel, .cards')) return; // only the script itself
    dimFab();
  },
  { capture: true, passive: true },
);
fab.addEventListener('pointerdown', () => {
  fabHeldUntil = performance.now() + 1500;
  window.clearTimeout(fabTimer);
  document.body.classList.remove('fab-dim');
});

/** Which half of the element bar shows when both do not fit: elements or tools (like WriterDuet). */
let toolbarGroup: 'el' | 'tools' = 'el';

function buildToolbar(): void {
  toolbar.replaceChildren();
  const btn = (cls: string, iconName: string, label: string, title: string, fn: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.title = title;
    b.innerHTML = `${icon(iconName)}<span>${label}</span>`;
    // Keep focus (and the on-screen keyboard) in the editor.
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', fn);
    return b;
  };
  const sw = btn('tb-switch', 'swap', 'Alat', 'Ganti: elemen / alat', () => {
    toolbarGroup = toolbarGroup === 'el' ? 'tools' : 'el';
    applyToolbarGroup();
  });
  const els = document.createElement('div');
  els.className = 'tb-group tb-els';
  els.setAttribute('role', 'group');
  els.setAttribute('aria-label', 'Elemen naskah');
  // Long names shortened on the bar (full name in the tooltip), like WriterDuet's "Parens".
  const SHORT: Partial<Record<ElementType, string>> = { parenthetical: 'Parens' };
  active.profile.toolbar.forEach((type, i) => {
    const full = active.specs[type].label;
    const label = SHORT[type] ?? (full === 'Stage Direction' ? 'Direction' : full);
    const b = btn('tb-el', type, label, i < 9 ? `${full} (Ctrl+${i + 1})` : full, () => view && setElementInView(view, type));
    b.dataset.type = type;
    els.appendChild(b);
  });
  const tools = document.createElement('div');
  tools.className = 'tb-group tb-tools';
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', 'Alat tulis');
  const dual = btn('tb-tool tb-dual', 'dual', 'Berdampingan', 'Dialog berdampingan: ucapan ini + ucapan berikutnya dua kolom (Ctrl+D)', () => ACTIONS.dual());
  tools.append(
    btn('tb-tool tb-b', 'general', 'Tebal', 'Tebal (Ctrl+B)', () => view && runEdit(view, 'bold')),
    btn('tb-tool tb-i', 'general', 'Miring', 'Miring (Ctrl+I)', () => view && runEdit(view, 'italic')),
    btn('tb-tool tb-u', 'general', 'Garis', 'Garis bawah (Ctrl+U)', () => view && runEdit(view, 'underline')),
    btn('tb-tool tb-s', 'general', 'Coret', 'Coret (Ctrl+Shift+X)', () => view && runEdit(view, 'strike')),
    dual,
    btn('tb-tool', 'caps', 'Kapital', 'Huruf besar untuk teks yang dipilih', () => view && runEdit(view, 'caps')),
    btn('tb-tool tb-center', 'center', 'Tengah', 'Tulis di tengah halaman, misalnya THE END (Ctrl+E)', () => view && runEdit(view, 'center')),
    btn('tb-tool tb-np', 'newpage', 'Hal. baru', 'Paragraf ini mulai di halaman baru', () => view && runEdit(view, 'newpage')),
    btn('tb-tool', 'find', 'Cari', 'Cari & ganti (Ctrl+F)', () => ACTIONS.find()),
    btn('tb-tool tb-rev', 'revision', 'Revisi', 'Mode revisi', () => ACTIONS.revision()),
    btn('tb-tool', 'read', 'Baca', 'Baca naskah dengan suara', () => ACTIONS.read()),
  );
  // B / I / U show the letter itself instead of an icon.
  for (const [cls, ch] of [['.tb-b', 'B'], ['.tb-i', 'I'], ['.tb-u', 'U'], ['.tb-s', 'S']] as const) tools.querySelector(cls)!.querySelector('svg')!.outerHTML = `<b class="tb-letter">${ch}</b>`;
  toolbar.append(sw, els, tools);
  applyToolbarGroup();
}

/** Both groups when they fit; otherwise one at a time with a switch in front. */
/** Tallest viewport seen per width: the on-screen keyboard (Android) must not flip the toolbar while typing (Gemini). */
const tallest = new Map<number, number>();
function applyToolbarGroup(): void {
  toolbar.classList.remove('tabbed', 'stacked', 'tight');
  document.body.classList.remove('tb-stacked');
  let fits = toolbar.scrollWidth <= toolbar.clientWidth + 2;
  // A tablet on its side keeps one row (owner, decision 51): first a little less air, and B I U S without their names.
  if (!fits && innerWidth > innerHeight && innerWidth >= 1000 && !matchMedia(DESKTOP_QUERY).matches) {
    toolbar.classList.add('tight');
    fits = toolbar.scrollWidth <= toolbar.clientWidth + 2;
    if (!fits) toolbar.classList.remove('tight');
  }
  // Two rows (elements above, tools below; owner's choice) on a laptop/desktop always, and on a tablet when one
  // row is too narrow but each group fits on its own (iPad portrait). Otherwise one group at a time (phone).
  const els = toolbar.querySelector<HTMLElement>('.tb-els');
  const tools = toolbar.querySelector<HTMLElement>('.tb-tools');
  const room = toolbar.clientWidth - 24;
  const eachFits = !!els && !!tools && els.scrollWidth <= room && tools.scrollWidth <= room;
  // (Height check: a phone turned sideways is wide but too short for two rows.)
  tallest.set(innerWidth, Math.max(tallest.get(innerWidth) ?? 0, innerHeight));
  const stacked = matchMedia(DESKTOP_QUERY).matches || (!fits && eachFits && innerWidth >= 700 && tallest.get(innerWidth)! >= 700);
  toolbar.classList.remove('tools-tall');
  document.body.classList.remove('tb-tools-tall');
  toolbar.classList.toggle('stacked', stacked);
  document.body.classList.toggle('tb-stacked', stacked);
  // The tools row is icon-beside-label when it fits; on a narrower screen (iPad 11" portrait) icon over label.
  if (stacked && tools && contentWidth(tools) > room) {
    toolbar.classList.add('tools-tall');
    document.body.classList.add('tb-tools-tall');
  }
  toolbar.classList.toggle('tabbed', !stacked && !fits);
  toolbar.dataset.show = toolbarGroup;
  labelSwitch();
  toolbar.scrollLeft = 0;
}
new ResizeObserver(() => applyToolbarGroup()).observe(document.body);

/**
 * Hide / show the element bar for more writing room (owner: a laptop in landscape loses a lot of height). Laptop and
 * tablet only: on a phone the bar is how elements are chosen. Remembered on this device. Ctrl/⌘+\ toggles it.
 */
const TB_HIDDEN_KEY = 'kinotura:tb-hidden';
const tbBtn = $<HTMLButtonElement>('#btn-tb');
function applyToolbarHidden(): void {
  const hidden = localStorage.getItem(TB_HIDDEN_KEY) === '1' && !matchMedia('(max-width: 640px)').matches;
  const was = document.body.classList.contains('tb-hidden');
  document.body.classList.toggle('tb-hidden', hidden);
  tbBtn.setAttribute('aria-pressed', String(hidden));
  const label = hidden ? 'Tampilkan toolbar' : 'Sembunyikan toolbar';
  tbBtn.setAttribute('aria-label', label);
  tbBtn.title = `${label} (${isMac() ? '⌘' : 'Ctrl'}+\\)`;
  tbBtn.innerHTML = icon(hidden ? 'tbshow' : 'tbhide');
  if (was && !hidden) applyToolbarGroup();
}
function toggleToolbarHidden(): void {
  localStorage.setItem(TB_HIDDEN_KEY, document.body.classList.contains('tb-hidden') ? '0' : '1');
  applyToolbarHidden();
  say(document.body.classList.contains('tb-hidden') ? 'Toolbar disembunyikan. Pintasan keyboard tetap berfungsi.' : 'Toolbar ditampilkan lagi.');
}
tbBtn.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the cursor (and keyboard) where it is
tbBtn.addEventListener('click', toggleToolbarHidden);
matchMedia('(max-width: 640px)').addEventListener('change', applyToolbarHidden);
applyToolbarHidden();
/** Width of a group's visible buttons, whatever width the group box itself was given. */
function contentWidth(group: HTMLElement): number {
  const kids = [...group.children].filter((k) => (k as HTMLElement).offsetParent !== null).map((k) => k.getBoundingClientRect());
  return kids.length ? Math.max(...kids.map((r) => r.right)) - Math.min(...kids.map((r) => r.left)) : 0;
}

function pageOfParagraph(l: Layout): Map<number, string> {
  const map = new Map<number, string>();
  l.pages.forEach((p, i) => p.lines.forEach((line) => line && !map.has(line.para) && map.set(line.para, pageName(l, i))));
  return map;
}

let scenesKey = '';
function renderScenes(): void {
  if (!layout) return;
  const pages = pageOfParagraph(layout);
  const items: { i: number; label: string; text: string; page: string }[] = [];
  let n = 0;
  paras().forEach((p, i) => {
    if (p.type !== 'scene') return;
    n += 1;
    items.push({
      i,
      label: sceneLabel(p, n, current?.script.print),
      text: paragraphText(p).toUpperCase() || '(scene tanpa judul)',
      page: String(pages.get(i) ?? ''),
    });
  });
  const total = layout.pages.length;
  renderProjectCard(total, n);
  renderDocsExtras();
  // Rebuilding a long list on every pause in typing is what makes a phone stutter: skip if unchanged.
  const key = `${total}\u0001${items.map((x) => `${x.i}\u0002${x.label}\u0002${x.text}\u0002${x.page}`).join('\u0001')}`;
  if (key === scenesKey) return;
  scenesKey = key;
  const frag = document.createDocumentFragment();
  for (const it of items) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.dataset.para = String(it.i);
    b.innerHTML = '<span class="num"></span><span class="sc-body"><span class="txt"></span><span class="pg"></span></span>';
    (b.querySelector('.num') as HTMLElement).textContent = it.label;
    (b.querySelector('.txt') as HTMLElement).textContent = it.text;
    (b.querySelector('.pg') as HTMLElement).textContent = it.page ? `Halaman ${it.page}` : '';
    b.title = `${it.text}${it.page ? ` (mulai di halaman ${it.page})` : ''}`;
    li.appendChild(b);
    frag.appendChild(li);
  }
  sceneList.replaceChildren(frag);
  if (!items.length) sceneList.innerHTML = '<li class="empty">Belum ada scene. Awali baris dengan INT. atau EXT. untuk membuat scene.</li>';
  pageCount.textContent = `· ${total} hal.`;
  markCurrentScene();
}

sceneList.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-para]');
  if (b) goToParagraph(Number(b.dataset.para));
});

function openInEditor(rec: StoredScript): void {
  // Hand over the script being left before `current` and `view` change. Waiting for a running save first (as
  // flushSave does) would read the new script instead and lose the last words of the old one.
  // Reopening the same script (version restored, settings changed) has saved already, and `rec` holds the new content:
  // reading the old editor here would put the old text back.
  if (current !== rec) {
    flushPending();
    const leaving = takeDirty();
    if (leaving) void saves.put(leaving);
  }
  if (current !== rec) writing.reset();
  typed.reset();
  textChanged = false;
  current = rec;
  seenScript(rec);
  layout = undefined;
  layoutDoc = undefined;
  paraCache = rec.script.paragraphs;
  paraDoc = undefined;
  scenesKey = '';
  snapshotAt.delete(rec.id);
  titleInput.value = rec.title;
  localStorage.setItem(LAST_KEY, rec.id);
  view?.destroy();
  lanes.reset();
  paper.replaceChildren();
  view = createEditor(paper, { ...rec.script, title: rec.title, format: rec.script.format ?? 'film' }, {
    onChange(words) {
      textChanged = true;
      typed.add(words);
      scheduleSave();
      markCenter();
    },
    // The element at the cursor must reach the toolbar (it highlights the element in use).
    onCursor: (type: ElementType) => renderToolbar(type),
    // Any paragraph change, also between two paragraphs of the same type (GPT review: position and the Scenes
    // highlight used to follow element-type changes only).
    onParagraph: () => {
      markCurrentScene();
      lanes.follow();
      split.follow();
      markCenter();
      rememberPosition();
    },
    onOmitted: (id) => production.showOmitted(id),
    onLayout(l) {
      layout = l;
      layoutDoc = view?.state.doc;
      Object.values(screens()).forEach((s) => s.refresh());
      renderScenes();
      marks.update();
      lanes.refresh(l);
      split.refresh();
    },
  });
  buildToolbar();
  // Initial state of the new editor, now that `view` points at it and the toolbar exists. No position write: opening
  // a script must not overwrite where the writer last was.
  renderToolbar(view.state.selection.$from.parent.attrs.type as ElementType);
  markCurrentScene();
  setStatus(saves.hasFailed ? 'Ada naskah yang belum tersimpan' : 'Tersimpan', saves.hasFailed ? 'error' : 'ok');
  workspace.reset();
  marks.reset();
  ideas.reset();
  split.reset();
  applyLock();
  if (!typingLocked) focusEditor(view);
}

async function createAndOpen(script: Script, folder?: string): Promise<void> {
  const rec: StoredScript = { id: newId(), title: script.title, updatedAt: Date.now(), script, ...(folder ? { folder } : {}) };
  await saves.put(rec);
  openInEditor(rec);
}

// The title in the top bar is the one place to rename the open script (owner); the project card follows as you type.
titleInput.addEventListener('input', () => {
  if (!current) return;
  current.title = titleInput.value;
  const b = document.querySelector<HTMLElement>('#proj-card .pc-t b');
  if (b) b.textContent = current.title || 'Tanpa judul';
  scheduleSave();
  retitle();
});
/** {TITLE} in the header or footer follows the title. */
let retitleTimer: number | undefined;
function retitle(): void {
  setActiveTitle(current?.title ?? '');
  const p = current?.script.print ?? {};
  if (!/\{TITLE\}/i.test([p.header, p.headerLeft, p.headerRight, p.footer, p.footerLeft, p.footerRight].join())) return;
  window.clearTimeout(retitleTimer);
  retitleTimer = window.setTimeout(relayout, 400);
}

// ---------- actions ----------

async function actionOpen(): Promise<void> {
  const f = await pickFile().catch((e: Error) => void say(`Gagal membuka file: ${e.message}`, 6000));
  if (f) await openFile(f);
}

/** Open a file the writer picked, dropped on the window, or opened with Kinotura from the system. */
async function openFile(f: OpenedFile): Promise<void> {
  try {
    await flushSave();
    const bytes = new Uint8Array(await f.file.arrayBuffer());
    const project = projectText(f.name, bytes);
    if (project !== null) return await openProject(parseProject(project));
    const got = await importScript(f.name, bytes);
    if (!got) return;
    if (got.guesses) {
      hideToast();
      const { reviewImport } = await import('./importreview');
      const paragraphs = await reviewImport(f.name, got.guesses);
      if (!paragraphs) return;
      got.script.paragraphs = paragraphs;
    }
    await createAndOpen(got.script);
    if (f.handle && got.inPlace) handles.set(current!.id, f.handle);
    say(got.warnings.length ? `Naskah dibuka dengan catatan: ${got.warnings[0]}` : `“${got.script.title}” dibuka.`);
  } catch (e) {
    sayOpenError(e);
  }
}
const sayOpenError = (e: unknown) => say(e instanceof FdxError || e instanceof ProjectError || (e as Error).name === 'ConvertError' ? (e as Error).message : `Gagal membuka file: ${(e as Error).message}`, 7000);
/** The text of a .kinotura file, or null for any other file. */
function projectText(name: string, bytes: Uint8Array): string | null {
  if (!/\.(kinotura|json)$/i.test(name) && bytes[0] !== 0x7b /* { */) return null;
  const text = new TextDecoder().decode(bytes);
  return looksLikeProject(name, text) ? text : null;
}
/** Any other script file. Null when the writer gave up on a password. */
async function importScript(name: string, bytes: Uint8Array): Promise<Imported | null> {
  const { importFile } = await import('./convert/import');
  let gaveUp = false;
  const got = await importFile(name, bytes, async (b) => {
    say('Membaca PDF…', 60_000);
    const { readScriptPdf } = await import('./pdf/rasterize');
    const res = await readScriptPdf(b, {
      onPage: (n, of) => say(`Membaca halaman ${n} dari ${of}…`, 60_000),
      password: (again) => {
        hideToast();
        return promptDialog({ title: 'PDF ini berkata sandi', message: again ? 'Kata sandinya tidak cocok. Coba lagi.' : 'Masukkan kata sandinya untuk membukanya.', ok: 'Buka' });
      },
    });
    gaveUp = !res;
    return res ?? { lines: [], title: [] };
  }).catch((e) => {
    if (gaveUp) return null;
    throw e;
  });
  return got;
}

/** Put what a .kinotura file holds on this device. A script that is already here is never overwritten silently. */
async function openProject(recs: StoredScript[]): Promise<void> {
  const many = recs.length > 1;
  let added = 0;
  let replaced = 0;
  let kept = 0;
  let carried = 0;
  const names: string[] = [];
  let last: StoredScript | undefined;
  for (const { versions, ...rec } of recs) {
    const local = await readScript(rec.id);
    const keepVersions = (id = rec.id) => takeVersions({ ...rec, versions }, id);
    const how = compareWithLocal(rec, local);
    // The same script, and it came from a file: that copy is a backup of this very state.
    const backup = { at: Date.now(), updatedAt: rec.updatedAt };
    if (how === 'same') {
      await keepVersions();
      kept++;
      last = local;
      continue;
    }
    if (how === 'new') {
      last = { ...rec, backup };
      await saves.put(last);
      await keepVersions();
      added++;
      continue;
    }
    const older = how === 'local-newer';
    const from = rec.by && rec.by.id !== deviceId() ? ` di ${rec.by.name}` : '';
    const mine = mergeComments(local!.script, rec.script);
    const pick = many
      ? older || how === 'differs' || how === 'both' ? 'keep' : 'replace' // a whole library: the newest version of each wins, the other goes to its history
      : await choiceDialog({
          title: how === 'both' ? 'Naskah ini diubah di dua tempat' : older ? 'File ini versi lama' : how === 'file-newer' ? 'File ini lebih baru' : 'Naskah ini sudah ada di perangkat ini',
          message: `“${rec.title || 'Tanpa judul'}” di file disimpan ${fmtTime(rec.updatedAt)}${from}, yang di perangkat ini ${fmtTime(local!.updatedAt)}.${how === 'both' ? ' Masing-masing berisi perubahan yang tidak ada di yang lain. Simpan sebagai naskah terpisah, lalu pakai Bandingkan di Riwayat versi untuk melihat bedanya.' : older ? ' Semua isinya sudah ada di versi perangkat ini.' : ''}`,
          choices: [
            ...(mine.news ? [{ id: 'comments', label: `Ambil komentarnya saja (${mine.news} baru)`, hint: 'Isi naskah di perangkat ini tidak berubah.', primary: older }] : []),
            { id: 'replace', label: 'Pakai isi file', hint: 'Versi di perangkat ini masuk dulu ke Riwayat versi. Komentarnya digabung.', primary: !older && how !== 'both' },
            { id: 'copy', label: 'Simpan sebagai naskah terpisah', hint: 'Keduanya ada di Naskah saya.', primary: how === 'both' || (older && !mine.news) },
          ],
        });
    if (!pick) return;
    if (pick === 'comments') {
      await changeRecord(rec.id, (x) => {
        x.script = { ...x.script, comments: mine.comments, gone: mine.gone };
        touched(x);
      });
      if (rec.id !== current?.id) openInEditor((await readScript(rec.id))!);
      marks.update();
      workspace.openPane('marks');
      return say(`${mine.news} komentar dan balasan baru ditambahkan. Isi naskah tidak berubah.${strays(current?.script)}`, 7000);
    }
    if (pick === 'keep') {
      // Changes that are only in the file: a version with a name, so it is not thrown away when it gets old.
      await addSnapshot(rec.id, rec.script, rec.updatedAt, how === 'both' ? `Dari file${from}` : undefined);
      kept++;
      continue;
    }
    if (pick === 'copy') {
      last = { ...rec, id: newId(), title: `${rec.title || 'Tanpa judul'} (dari file)`, edits: undefined };
      last.script = { ...last.script, title: last.title };
      added++;
    } else {
      await addSnapshot(local!.id, local!.script);
      const both = mergeComments(rec.script, local!.script);
      carried += both.news;
      last = { ...rec, ...(both.news ? {} : { backup }), script: { ...rec.script, comments: both.comments, gone: both.gone }, shares: mergeShares(local!.shares, rec.shares), edits: mergeEdits(local!.edits, rec.edits) };
      names.push(`“${rec.title || 'Tanpa judul'}”`);
      replaced++;
    }
    await saves.put(last);
    await keepVersions(last.id);
  }
  if (!many) {
    if (last) openInEditor(last);
    say(kept ? 'Naskah ini sama persis dengan yang ada di perangkat ini.' : `“${last?.title || 'Tanpa judul'}” dibuka.${carried ? ` ${carried} komentar yang sudah ada di perangkat ini ikut digabung.${strays(last?.script)}` : ''}`, carried ? 7000 : undefined);
    return;
  }
  // The open script may just have been replaced: show what is stored now.
  const open = current && (await readScript(current.id));
  if (open && open.updatedAt !== current!.updatedAt) openInEditor(open);
  await actionLibrary();
  say([added && `${added} naskah ditambahkan`, replaced && `${replaced} diperbarui (${names.slice(0, 3).join(', ')}${names.length > 3 ? ', dan lainnya' : ''}); versi sebelumnya ada di Riwayat versi`, kept && `${kept} sudah yang terbaru`].filter(Boolean).join(', ') + '.', replaced ? 9000 : 6000);
}

/** After comments were put together: how many have to be looked at, because their words are not where they were. */
function strays(s: Script | undefined): string {
  if (!s?.comments?.length) return '';
  const at = new Map(s.paragraphs.map((p) => [p.id, paragraphText(p)]));
  const n = astray(s.comments, (id) => at.get(id));
  return n ? ` ${n} komentar perlu dilihat letaknya, karena tulisannya sudah berubah.` : '';
}

/** Who got which PDF, from both devices. */
function mergeShares(a: StoredScript['shares'] = [], b: StoredScript['shares'] = []): StoredScript['shares'] {
  const seen = new Set<string>();
  return [...a, ...b].filter((s) => !seen.has(`${s.at}${s.code ?? ''}`) && seen.add(`${s.at}${s.code ?? ''}`)).sort((x, y) => x.at.localeCompare(y.at));
}

const projectHandles = new Map<string, FsFileHandle>();
/** Save the open script as a .kinotura file (everything of it). */
async function saveAsProject(name: string): Promise<boolean> {
  if (!current) return false;
  await flushSave();
  const rec = current;
  const stamp = { at: Date.now(), updatedAt: rec.updatedAt };
  const res = await saveProject(serializeProject([await withVersions({ ...rec, script: currentScript() })]), `${name}.kinotura`, projectHandles.get(rec.id));
  if (res.how === 'cancelled') return false;
  if (res.handle) projectHandles.set(rec.id, res.handle);
  await patchRecord(rec.id, { backup: stamp });
  await noteExport('kinotura');
  renderBackup();
  say({ 'in-place': `Cadangan tersimpan ke ${res.handle?.name ?? 'file'}.`, shared: 'File proyek dibagikan.', downloaded: 'File proyek diunduh.' }[res.how], 4000);
  return true;
}

/** "Cadangkan semua": every script on this device in one file. */
async function backupAll(): Promise<void> {
  await flushSave();
  await saveBackup(await readScripts(), `Kinotura - semua naskah ${new Date().toISOString().slice(0, 10)}.kinotura`);
}
/** These scripts in one file, each noted as backed up in the state it was in (patchRecord reads a newer one again). */
async function saveBackup(all: StoredScript[], file: string): Promise<void> {
  const res = await saveProject(serializeProject(await Promise.all(all.map(withVersions))), file);
  if (res.how === 'cancelled') return;
  for (const r of all) await patchRecord(r.id, { backup: { at: Date.now(), updatedAt: r.updatedAt } });
  renderBackup();
  say(`${all.length} naskah dicadangkan dalam satu file. Simpan di tempat yang aman, misalnya Google Drive.`, 6000);
}
$('#btn-backup-all').addEventListener('click', () => void backupAll());

/** Backup line on the project card: when everything of this script last left the device. */
function renderBackup(): void {
  const el = document.getElementById('backup');
  if (!el || !current) return;
  const state = backupState(current, layout?.pages.length ?? 0);
  const when = current.backup ? fmtTime(current.backup.at) : '';
  el.dataset.state = state;
  el.querySelector('b')!.textContent = state === 'fresh' ? 'Cadangan terbaru' : current.backup ? `Cadangan terakhir ${when}` : 'Belum pernah dicadangkan';
  el.querySelector('small')!.textContent = state === 'fresh' ? `Disimpan ${when}` : 'Ketuk untuk menyimpan file proyek';
}

/** At most once in three days, and only when a backup is really overdue. */
const NUDGE_KEY = 'kinotura:backup-nudge';
function nudgeBackup(): void {
  if (!current || backupState(current, layout?.pages.length ?? 0) !== 'due') return;
  if (Date.now() - Number(localStorage.getItem(NUDGE_KEY) ?? 0) < 3 * 24 * 60 * 60 * 1000) return;
  // It can wait: never over another message, or over a dialog somebody is busy with.
  if (toast.classList.contains('show') || document.querySelector('dialog[open]')) return void window.setTimeout(nudgeBackup, 5000);
  localStorage.setItem(NUDGE_KEY, String(Date.now()));
  say(current.backup ? 'Sudah lebih dari seminggu sejak cadangan terakhir. Simpan file proyek lewat tombol Ekspor.' : 'Naskah ini baru ada di perangkat ini. Simpan cadangannya lewat tombol Ekspor, pilih Proyek Kinotura.', 7000);
}

async function actionSave(): Promise<void> {
  if (!current) return;
  await flushSave();
  try {
    const xml = serializeFdx(currentScript());
    const res = await saveFdx(xml, `${safeFileName(current.title)}.fdx`, handles.get(current.id));
    if (res.handle) handles.set(current.id, res.handle);
    const msg = { 'in-place': `Tersimpan ke ${res.handle?.name ?? 'file'}.`, shared: 'File .fdx dibagikan.', downloaded: 'File .fdx diunduh.', cancelled: '' }[res.how];
    if (msg) {
      await noteExport('fdx');
      say(msg);
    }
  } catch (e) {
    say(`Gagal menyimpan .fdx: ${(e as Error).message}`, 6000);
  }
}

/** Open a dialog from its top: a dialog keeps the scroll position it was closed with otherwise. */
function showDialog(d: HTMLDialogElement): void {
  if (d.open) return;
  nameDialog(d);
  d.showModal();
  for (const el of [d, ...d.querySelectorAll<HTMLElement>('.sheet-body, .table-wrap')]) el.scrollTop = 0;
}

const dlgMenu = $<HTMLDialogElement>('#dlg-menu');
const dlgLibrary = $<HTMLDialogElement>('#dlg-library');

function fmtTime(t: number): string {
  return new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Where the writer was, per script, so the Dokumen panel can offer "Lanjut nulis" (src/position.ts). */
const positions = new PositionMemory(localStorage, (id) => {
  if (id === current?.id) renderResume();
});
function rememberPosition(): void {
  if (!view || !current) return;
  const { index, id } = cursorParagraph(view.state);
  positions.schedule(current.id, { pid: id, index });
}
window.addEventListener('pagehide', () => positions.flush());
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && positions.flush());

/**
 * Jump to a paragraph from a panel (Scenes, Lanjut nulis, Cek kesehatan). If the title page or a note is open, go
 * back to the script first (owner: tapping a scene while on the title page showed nothing).
 */
function goToParagraph(index: number): void {
  if (!view) return;
  workspace.toScript();
  jumpToParagraph(view, index);
  workspace.closeOverlay();
}

/** Scenes panel: the scene the cursor is in is highlighted and kept in view; none before the first scene. */
function markCurrentScene(): void {
  if (!view) return;
  const buttons = [...sceneList.querySelectorAll<HTMLElement>('button[data-para]')];
  const k = sceneAt(buttons.map((b) => Number(b.dataset.para)), view.state.selection.$head.index(0));
  buttons.forEach((b, j) => (j === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const best = buttons[k];
  if (best?.offsetParent) best.scrollIntoView({ block: 'nearest' });
}

/** The "Lanjut nulis" button alone: cheap, so it can follow each saved position while the panel is open. */
function renderResume(): void {
  const resume = document.getElementById('resume');
  const card = document.getElementById('proj-card');
  if (!current || !view || !resume || !card || card.offsetParent === null) return;
  const target = resolveResume(positions.read(current.id), paras(), pageOfParagraph(freshLayout()), current.script.print);
  resume.hidden = !target;
  if (!target) return;
  const where = target.scene ? `Scene ${target.scene.number}${target.scene.page ? ` · hal. ${target.scene.page}` : ''}` : 'Sebelum scene pertama';
  // The saved paragraph is gone (deleted or replaced): say the spot is approximate (GPT review).
  $('#resume-where').textContent = target.approximate ? `${where} · posisi perkiraan` : where;
  $('#resume-what').textContent = target.scene?.heading ?? target.text;
  resume.onclick = () => goToParagraph(target.index);
}

/** "Lanjut nulis" + "Cek kesehatan naskah" in the Dokumen panel; computed only while the panel is visible. */
function renderDocsExtras(): void {
  const card = document.getElementById('proj-card');
  if (!current || !view || !card || card.offsetParent === null) return;
  const ps = paras();
  const report = buildReport(ps, freshLayout(), currentScript().print);
  renderResume();
  // Cek kesehatan naskah
  const issues = checkScript(ps, report.scenes, { ignored: current.script.healthOk, cursor: cursorParagraph(view.state).id });
  const box = $('#health');
  const head = `<button type="button" class="health-head" data-all><span class="health-ic ${issues.length ? 'warn' : 'ok'}">${icon(issues.length ? 'find' : 'check')}</span><span><b>Cek kesehatan naskah</b><small>${issues.length ? `${issues.length} hal perlu dicek` : 'Tidak ada masalah yang terdeteksi'}</small></span></button>`;
  box.innerHTML = head + (issues.length ? `<ul>${issues.slice(0, 3).map((_, k) => `<li><button type="button" data-k="${k}"></button></li>`).join('')}</ul><button type="button" class="linkish health-more" data-all>${issues.length > 3 ? `Lihat semua dan betulkan (${issues.length})` : 'Betulkan'}</button>` : '');
  box.querySelectorAll<HTMLButtonElement>('button[data-k]').forEach((b) => {
    const x = issues[Number(b.dataset.k)];
    b.textContent = x.text;
    b.addEventListener('click', () => goToParagraph(x.para));
  });
  box.querySelectorAll<HTMLButtonElement>('[data-all]').forEach((b) => b.addEventListener('click', () => void ACTIONS.checkup()));
}

/** Top of the Dokumen panel: what this script is, at a glance. */
function renderProjectCard(pages: number, scenes: number): void {
  if (!current) return;
  const format = current.script.format ?? 'film';
  const cues = new Set<string>();
  for (const p of paras()) if (p.type === 'character') cues.add(paragraphText(p).replace(/\(.*?\)/g, '').trim().toUpperCase());
  cues.delete('');
  const minutes = pages;
  $('#proj-card').innerHTML =
    `<div class="pc-top"><span class="pc-ic">${icon(FORMAT_ICON[format])}</span><span class="pc-t"><b></b><small>${PROFILES[format].label} · disimpan ${fmtTime(current.updatedAt ?? Date.now())}${current.by && current.by.id !== deviceId() ? ` di ${esc(current.by.name)}` : ''}</small></span></div>` +
    `<div class="pc-stats"><span><b>${pages}</b>halaman</span><span><b>${scenes}</b>scene</span><span><b>${cues.size}</b>tokoh</span><span><b>±${minutes}</b>menit</span></div>` +
    `<button type="button" id="resume" class="resume" hidden><span class="resume-ic">${icon('play')}</span><span class="resume-t"><b>Lanjut nulis</b><small id="resume-where"></small><span id="resume-what"></span></span></button>` +
    `<button type="button" id="writing" class="backup writing"><span class="bk-ic">${icon('timer')}</span><span class="bk-t"><b></b><small></small><span class="wr-bar" hidden><i></i></span></span></button>` +
    `<button type="button" id="backup" class="backup"><span class="bk-ic">${icon('shield')}</span><span class="bk-t"><b></b><small></small></span></button>` +
    `<button type="button" id="exported" class="backup" hidden><span class="bk-ic">${icon('export')}</span><span class="bk-t"><b></b><small></small></span></button>`;
  const lastKind = (Object.entries(current.exports ?? {}) as [ExportKind, { at: number }][]).filter(([k]) => k !== 'kinotura').sort((a, b) => b[1].at - a[1].at)[0]?.[0] ?? 'pdf';
  $('#exported').onclick = () => openExport(lastKind);
  $('#backup').onclick = () => openExport('kinotura');
  $('#writing').onclick = () => writing.open();
  renderBackup();
  renderExported();
  writing.renderCard();
  ($('#proj-card .pc-t b') as HTMLElement).textContent = current.title || 'Tanpa judul';
}

/** Rename a script (the open one or one in Naskah saya). */
async function renameScript(id: string): Promise<void> {
  const rec = id === current?.id ? current : await readScript(id);
  if (!rec) return;
  const name = (await promptDialog({ title: 'Ganti nama naskah', value: rec.title, placeholder: 'Judul naskah', ok: 'Simpan' }))?.trim().slice(0, 120);
  if (!name || name === rec.title) return;
  if (rec === current) {
    current.title = name;
    titleInput.value = name;
    retitle();
    const b = document.querySelector<HTMLElement>('#proj-card .pc-t b');
    if (b) b.textContent = name;
    scheduleSave();
    await flushSave();
  } else {
    await changeRecord(id, (x) => {
      x.title = name;
      touched(x);
    });
  }
  if (dlgLibrary.open) await renderLibrary();
  say(`Nama naskah diganti menjadi “${name}”.`);
}

/** Change a script outside its text, wherever its newest state is: in the editor, waiting to be written, or stored. */
async function changeRecord(id: string, change: (rec: StoredScript) => void): Promise<void> {
  const rec = id === current?.id ? current : saves.peek(id);
  if (!rec) return void (await changeScript(id, change));
  change(rec);
  await saves.put(rec);
}
const patchRecord = (id: string, patch: Partial<Pick<StoredScript, 'backup' | 'folder' | 'exports'>>): Promise<void> => changeRecord(id, (rec) => void Object.assign(rec, patch));

let newFolder: string | undefined;
const library = initLibrary($('#script-list'), {
  list: readScripts,
  currentId: () => current?.id,
  async open(id) {
    const fresh = id === current?.id ? undefined : await readScript(id);
    if (fresh) openInEditor(fresh);
    dlgLibrary.close();
  },
  rename: renameScript,
  async remove(rec) {
    if (!(await confirmDialog({ title: 'Hapus naskah?', message: `“${rec.title}” akan dihapus dari perangkat ini, termasuk riwayat versinya. Tindakan ini tidak bisa dibatalkan.`, ok: 'Hapus', danger: true }))) return;
    const open = rec.id === current?.id;
    if (open) {
      current = undefined; // deleted: nothing of it may be saved again when the next script opens
      dirty = false;
      window.clearTimeout(saveTimer);
    }
    await saves.forget(rec.id);
    await deleteScript(rec.id);
    if (noted) note();
    if (rec.drive || driveOn()) driveForget(rec.id);
    positions.forget(rec.id);
    if (!open) return;
    const rest = await readScripts();
    if (rest[0]) openInEditor(rest[0]);
    else await createAndOpen(emptyScript());
  },
  async duplicate(id) {
    await flushSave();
    const rec = await readScript(id);
    if (!rec) return;
    const title = `${rec.title || 'Tanpa judul'} (salinan)`;
    const { backup: _b, shares: _s, ...rest } = rec;
    const copy: StoredScript = { ...rest, id: newId(), title, updatedAt: 0, edits: undefined, exports: undefined, script: { ...rec.script, title } };
    touched(copy);
    await saves.put(copy);
    say(`“${title}” dibuat.`);
  },
  async compare(id) {
    const rec = await readScript(id);
    if (!rec) return;
    dlgLibrary.close();
    showCompare(rec.script.paragraphs, rec.title || 'Tanpa judul');
  },
  setFolder: (id, folder) => patchRecord(id, { folder }),
  async exportAll(recs, name) {
    await flushSave();
    const all = (await Promise.all(recs.map((r) => readScript(r.id)))).filter((r): r is StoredScript => !!r);
    await saveBackup(all, `${safeFileName(name)}.kinotura`);
  },
  newIn(folder) {
    actionNew();
    newFolder = folder;
  },
  icon: (f) => FORMAT_ICON[f] ?? 'film',
  time: fmtTime,
  say: (m, ms) => say(m, ms),
});
const renderLibrary = () => (drive.render(), library.render());

const drive = initDrive($('#drive'), {
  flush: () => flushSave(),
  // The example and a new empty script are on every device by themselves: nothing to keep the same until they are written in.
  list: async () => (await readScripts()).filter((r) => r.edits || r.drive || (r.title !== SAMPLE_TITLE && r.script.paragraphs.some((x) => paragraphText(x).trim()))),
  /** Only when nothing was typed or stored since: the next round looks again. */
  async swap(was, next) {
    const open = current?.id === next.id;
    if (open && (dirty || saves.peek(next.id) || (view?.composing ?? false))) return false;
    const now = await getScript(next.id);
    if (now?.updatedAt !== was?.updatedAt || (now && JSON.stringify(now.edits) !== JSON.stringify(was!.edits))) return false;
    if (now) seenScript(now);
    await putScript(next);
    if (!open || current?.id !== next.id) return true;
    const same = JSON.stringify(was!.script) === JSON.stringify(next.script);
    if (!same && !dirty) openInEditor(next);
    else {
      // Something was typed in this very instant: it stays in front, and what came in is a version in the history.
      if (!same) await addSnapshot(next.id, next.script, next.updatedAt, `Versi dari ${next.by?.name ?? 'perangkat lain'}`);
      current.drive = next.drive;
      current.edits = mergeEdits(current.edits, next.edits);
    }
    return true;
  },
  snapshot: (id, script, at, name) => addSnapshot(id, script, at, name || undefined),
  touch: touched,
  changed: () => void (dlgLibrary.open && library.render()),
  time: (t) => fmtTime(t),
  say: (m, ms) => say(m, ms),
});

/** Compare the script as it is now with an older or another one. */
function showCompare(old: Paragraph[], name: string): void {
  closeScreens();
  workspace.toScript();
  compare.show(old, name);
}
$('#btn-compare-file').addEventListener('click', async () => {
  const f = await pickFile().catch(() => undefined);
  if (!f) return;
  try {
    const bytes = new Uint8Array(await f.file.arrayBuffer());
    const project = projectText(f.name, bytes);
    const script = project !== null ? (await pickFromProject(parseProject(project)))?.script : (await importScript(f.name, bytes))?.script;
    if (!script) return;
    hideToast();
    dlgHistory.close();
    showCompare(script.paragraphs, f.name);
  } catch (e) {
    sayOpenError(e);
  }
});
/** A file with several scripts: this one if it is in there, else ask. */
async function pickFromProject(recs: StoredScript[]): Promise<StoredScript | undefined> {
  const same = recs.find((r) => r.id === current?.id);
  if (same || recs.length === 1) return same ?? recs[0];
  const id = await choiceDialog({ title: 'Bandingkan dengan naskah yang mana?', choices: recs.map((r) => ({ id: r.id, label: r.title || 'Tanpa judul', hint: fmtTime(r.updatedAt) })) });
  return recs.find((r) => r.id === id);
}

/** Riwayat versi: autosaved snapshots of this script, grouped by day, with what changed since the one before. */
async function renderHistory(): Promise<void> {
  const box = $('#snapshot-list');
  box.replaceChildren();
  const items = current ? await listSnapshots(current.id) : [];
  if (!items.length) {
    box.innerHTML = '<p class="hist-empty">Belum ada versi tersimpan. Riwayat mulai terisi setelah kamu menulis beberapa menit.</p>';
    return;
  }
  let day = '';
  let group: HTMLElement | undefined;
  items.forEach((s, k) => {
    const d = new Date(s.at);
    const dayLabel = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
    if (dayLabel !== day) {
      day = dayLabel;
      const h = document.createElement('h3');
      h.textContent = dayLabel;
      group = document.createElement('div');
      group.className = 'hist-group';
      box.append(h, group);
    }
    const n = s.script.paragraphs.length;
    const older = items[k + 1];
    const diff = older ? n - older.script.paragraphs.length : 0;
    const row = document.createElement('div');
    row.className = 'hist-row';
    row.innerHTML = `<span class="hist-time"></span><span class="hist-meta"></span><button type="button" class="ib" data-name aria-label="Beri nama versi ini" title="Beri nama">${icon(s.name ? 'bookmark' : 'pad')}</button><button type="button" class="pill" data-cmp>Bandingkan</button><button type="button" class="pill" data-back>Pulihkan</button>`;
    row.classList.toggle('named', !!s.name);
    row.querySelector('[data-name]')!.addEventListener('click', async () => {
      const name = await promptDialog({ title: 'Nama versi', value: s.name ?? '', placeholder: 'Misalnya: Draf 1 untuk produser', ok: 'Simpan' });
      if (name === null) return;
      await nameSnapshot(s.id!, name.trim().slice(0, 60));
      await renderHistory();
    });
    row.querySelector('[data-cmp]')!.addEventListener('click', () => {
      dlgHistory.close();
      showCompare(s.script.paragraphs, s.name || `Versi ${fmtTime(s.at)}`);
    });
    (row.querySelector('.hist-time') as HTMLElement).textContent = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    (row.querySelector('.hist-meta') as HTMLElement).innerHTML = s.name ? `<b>${esc(s.name)}</b>` : '';
    (row.querySelector('.hist-meta') as HTMLElement).append(`${n} paragraf${older ? ` · ${diff === 0 ? 'jumlah sama' : diff > 0 ? `+${diff}` : `${diff}`}` : ''}`);
    row.querySelector('[data-back]')!.addEventListener('click', async () => {
      if (!current || !(await confirmDialog({ title: 'Pulihkan versi ini?', message: 'Versi yang sedang terbuka disimpan dulu ke riwayat, jadi tidak ada yang hilang.', ok: 'Pulihkan' }))) return;
      await flushSave();
      await addSnapshot(current.id, currentScript());
      // The writing log is a diary, not part of a version, and comments written since are not thrown away with the text.
      const { comments, gone } = mergeComments(s.script, current.script);
      current.script = { ...s.script, title: current.title, writing: current.script.writing, comments, gone, scraps: current.script.scraps, mind: current.script.mind };
      touched(current);
      await saves.put(current);
      openInEditor(current);
      dlgHistory.close();
      say('Versi lama dipulihkan.');
    });
    group!.appendChild(row);
  });
}

$('#btn-name-version').addEventListener('click', async () => {
  if (!current) return;
  const name = (await promptDialog({ title: 'Nama versi', placeholder: 'Misalnya: Draf 1 untuk produser', ok: 'Simpan' }))?.trim().slice(0, 60);
  if (!name || !current) return;
  await flushSave();
  await addSnapshot(current.id, currentScript(), Date.now(), name);
  await renderHistory();
  say(`Versi “${name}” disimpan.`);
});
/** With the versions that have a name, for a project file. */
async function withVersions(rec: StoredScript): Promise<StoredScript> {
  const named = (await listSnapshots(rec.id)).flatMap((s) => (s.name ? [{ at: s.at, name: s.name, script: s.script }] : []));
  return named.length ? { ...rec, versions: named } : rec;
}
/** Named versions of a project file into the history under this id, unless they are there already. */
async function takeVersions(rec: StoredScript, id = rec.id): Promise<void> {
  if (!rec.versions?.length) return;
  const have = new Set((await listSnapshots(id)).map((s) => `${s.at} ${s.name ?? ''}`));
  for (const v of rec.versions) if (!have.has(`${v.at} ${v.name}`)) await addSnapshot(id, v.script, v.at, v.name);
}

const dlgHistory = $<HTMLDialogElement>('#dlg-history');
async function actionHistory(): Promise<void> {
  await flushSave();
  await renderHistory();
  dlgMenu.close();
  showDialog(dlgHistory);
}

async function actionLibrary(): Promise<void> {
  await flushSave();
  await renderLibrary();
  showDialog(dlgLibrary);
}


// ---------- new script and settings ----------

const dlgNew = $<HTMLDialogElement>('#dlg-new');
const dlgSettings = $<HTMLDialogElement>('#dlg-settings');

const FORMAT_ICON: Record<FormatId, string> = { film: 'film', series: 'tv', sitkom: 'sitcom', teater: 'stage', radio: 'radio', av: 'av' };

function renderFormats(container: HTMLElement, name: string, selected: FormatId): void {
  container.replaceChildren(
    ...FORMAT_ORDER.map((id) => {
      const p = PROFILES[id];
      const label = document.createElement('label');
      label.className = 'format';
      label.innerHTML = `<input type="radio" name="${name}" value="${id}"><span class="fmt-ic">${icon(FORMAT_ICON[id])}</span><span><strong></strong><small></small></span>`;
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
  newFolder = undefined;
  renderFormats($('#new-formats'), 'new-format', 'film');
  $<HTMLInputElement>('#new-title').value = '';
  dlgLibrary.close();
  showDialog(dlgNew);
}

$('#new-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const format = chosenFormat($('#new-formats'));
  const title = $<HTMLInputElement>('#new-title').value.trim() || 'Naskah baru';
  dlgNew.close();
  await createAndOpen(emptyScript(title, format), newFolder);
});

/** Scene numbers that came with an imported file are locked; say so in Pengaturan and offer to renumber. */
function showFixedNumbers(): void {
  const n = view ? fixedSceneNumbers(view.state.doc) : 0;
  $('#set-fixednum').hidden = n === 0;
  $('#set-fixednum-count').textContent = `${n} scene membawa nomor dari file aslinya.`;
}
$('#set-renumber').addEventListener('click', () => {
  if (!view || !clearSceneNumbers(view.state, view.dispatch)) return;
  showFixedNumbers();
  say('Semua scene dinomori ulang dari angka “Mulai dari”. Bisa dibatalkan dengan Urungkan.');
});

const BAND_FIELDS = [['headerleft', 'headerLeft'], ['header', 'header'], ['headerright', 'headerRight'], ['footerleft', 'footerLeft'], ['footer', 'footer'], ['footerright', 'footerRight']] as const;

function actionSettings(): void {
  if (!current) return;
  const s = current.script;
  renderFormats($('#set-formats'), 'set-format', s.format ?? 'film');
  $('#set-format-note').hidden = !s.elementOverrides;
  $<HTMLInputElement>('#set-numbers').checked = !!s.print?.sceneNumbers;
  $<HTMLInputElement>('#set-contd').checked = s.print?.autoContd !== false;
  $<HTMLInputElement>('#set-more').checked = (s.print?.more ?? '(MORE)') !== '';
  $<HTMLInputElement>('#set-repeatcue').checked = s.print?.repeatCue !== false;
  $<HTMLSelectElement>('#set-grid').value = s.print?.grid ?? 'standard';
  $<HTMLSelectElement>('#set-paper').value = s.print?.pageSize ?? 'letter';
  $<HTMLInputElement>('#set-firstnum').checked = s.print?.numberFirstPage === true;
  $<HTMLSelectElement>('#set-sides').value = s.print?.sceneNumberSides ?? 'both';
  $<HTMLInputElement>('#set-scenestart').value = String(s.print?.sceneNumberStart ?? 1);
  showFixedNumbers();
  $<HTMLInputElement>('#set-splitdlg').checked = s.print?.splitDialogue !== false;
  $<HTMLInputElement>('#set-splitact').checked = s.print?.splitAction !== false;
  for (const [id, k] of BAND_FIELDS) $<HTMLInputElement>(`#set-${id}`).value = s.print?.[k] ?? '';
  $<HTMLInputElement>('#set-headerfirst').checked = s.print?.headerFirstPage !== false;
  $<HTMLInputElement>('#set-footerfirst').checked = s.print?.footerFirstPage !== false;
  const pr = prefs();
  $<HTMLInputElement>('#pref-suggest').checked = pr.suggestions;
  $<HTMLInputElement>('#pref-detect').checked = pr.autodetect;
  $<HTMLInputElement>('#pref-spell').checked = pr.spellcheck;
  $<HTMLInputElement>('#pref-typewriter').checked = pr.typewriter;
  document.querySelectorAll<HTMLInputElement>('input[name="pref-theme"]').forEach((r) => (r.checked = r.value === pr.theme));
  $<HTMLSelectElement>('#pref-tbpos').value = pr.toolbarPos ?? 'auto';
  $<HTMLSelectElement>('#pref-ui').value = String(pr.uiSize ?? 1);
  syncSegments();
  showDialog(dlgSettings);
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
    repeatCue: $<HTMLInputElement>('#set-repeatcue').checked,
    pageSize: $<HTMLSelectElement>('#set-paper').value as 'letter' | 'a4',
    numberFirstPage: $<HTMLInputElement>('#set-firstnum').checked,
    sceneNumberSides: $<HTMLSelectElement>('#set-sides').value as 'both' | 'left' | 'right',
    sceneNumberStart: Math.max(1, Number($<HTMLInputElement>('#set-scenestart').value) || 1),
    splitDialogue: $<HTMLInputElement>('#set-splitdlg').checked,
    splitAction: $<HTMLInputElement>('#set-splitact').checked,
    ...Object.fromEntries(BAND_FIELDS.map(([id, k]) => [k, $<HTMLInputElement>(`#set-${id}`).value.trim()])),
    headerFirstPage: $<HTMLInputElement>('#set-headerfirst').checked,
    footerFirstPage: $<HTMLInputElement>('#set-footerfirst').checked,
  };
  if (!sameBands(s.print, current.script.print ?? {})) s.print.bandsEdited = true;
  setPrefs({
    suggestions: $<HTMLInputElement>('#pref-suggest').checked,
    autodetect: $<HTMLInputElement>('#pref-detect').checked,
    spellcheck: $<HTMLInputElement>('#pref-spell').checked,
    typewriter: $<HTMLInputElement>('#pref-typewriter').checked,
    theme: (document.querySelector<HTMLInputElement>('input[name="pref-theme"]:checked')?.value ?? 'system') as 'system' | 'light' | 'dark',
    toolbarPos: $<HTMLSelectElement>('#pref-tbpos').value as 'auto' | 'top' | 'bottom',
  });
  applyToolbarPos();
  current.script = s;
  touched(current);
  await saves.put(current);
  dlgSettings.close();
  openInEditor(current);
  say('Pengaturan disimpan.');
});


// ---------- export: quick PDF, or a dialog with format, file name and options ----------

const dlgExport = $<HTMLDialogElement>('#dlg-export');
const exportPop = $('#export-pop');
const exportBtn = $<HTMLButtonElement>('#btn-export');
type ExportType = 'pdf' | 'fdx' | 'fountain' | 'kinotura' | 'doc';
type DocKind = 'docx' | 'rtf' | 'txt' | 'html';
const docKind = () => $<HTMLSelectElement>('#ex-doc').value as DocKind;
const extOf = (t: ExportType) => `.${t === 'doc' ? docKind() : t}`;
$('#ex-doc').addEventListener('change', () => ($('#ex-ext').textContent = extOf('doc')));
const exType = () => (document.querySelector<HTMLInputElement>('input[name="ex-type"]:checked')?.value ?? 'pdf') as ExportType;

function setExportPop(open: boolean): void {
  exportPop.hidden = !open;
  exportBtn.setAttribute('aria-expanded', String(open));
}
exportBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  setExportPop(exportPop.hidden === true);
});
document.addEventListener('pointerdown', (e) => {
  if (!exportPop.hidden && !(e.target as HTMLElement).closest('.export-wrap')) setExportPop(false);
});
$('#ex-quick').addEventListener('click', () => {
  setExportPop(false);
  void quickPdf();
});
$('#ex-more').addEventListener('click', () => {
  setExportPop(false);
  openExport('pdf');
});

async function writeDocument(kind: DocKind, s: Script, o: DocOptions): Promise<Blob> {
  const mime = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', rtf: 'application/rtf', txt: 'text/plain', html: 'text/html' }[kind];
  const data =
    kind === 'docx' ? (await import('./convert/docx')).writeDocx(s, o) : kind === 'rtf' ? (await import('./convert/rtf')).writeRtf(s, o) : kind === 'html' ? (await import('./convert/html')).writeHtml(s, o) : (await import('./convert/text')).writeText(s, o);
  return new Blob([data as BlobPart], { type: mime });
}

/** This kind of file was made from the open script just now. */
async function noteExport(kind: ExportKind): Promise<void> {
  if (!current) return;
  await patchRecord(current.id, { exports: exported({ ...current, script: currentScript() }, kind) });
  renderExported();
}
const KIND_NAME: Record<ExportKind, string> = { pdf: 'PDF', fdx: 'Final Draft', fountain: 'Fountain', kinotura: 'Proyek Kinotura', doc: 'Dokumen' };
/** When this script last left the device, and whether what was sent still holds. */
function renderExported(): void {
  if (!current) return;
  const all = Object.entries(current.exports ?? {}) as [ExportKind, { at: number; text: string }][];
  const now = all.length ? textState({ paragraphs: paras() }) : '';
  const t = exType();
  const mine = current.exports?.[t];
  const line = $('#ex-last');
  line.hidden = !mine;
  if (mine) line.textContent = `${KIND_NAME[t]} terakhir dibuat ${fmtTime(mine.at)}. ${mine.text === now ? 'Isi naskah masih sama.' : 'Naskah sudah berubah sesudah itu.'}`;
  const last = all.filter(([k]) => k !== 'kinotura').sort((a, b) => b[1].at - a[1].at)[0];
  const card = document.getElementById('exported');
  if (!card) return;
  card.hidden = !last;
  if (!last) return;
  const old = last[1].text !== now;
  card.dataset.state = old ? 'changed' : 'fresh';
  card.querySelector('b')!.textContent = old ? `${KIND_NAME[last[0]]} yang terakhir sudah basi` : `${KIND_NAME[last[0]]} terakhir masih sama`;
  card.querySelector('small')!.textContent = `Dibuat ${fmtTime(last[1].at)}${old ? ', naskah berubah sesudahnya' : ''}`;
}

function renderShares(): void {
  const list = $('#share-list');
  list.replaceChildren();
  const shares = current?.shares ?? [];
  if (!shares.length) list.innerHTML = '<li class="empty">Belum ada PDF yang diekspor dari naskah ini.</li>';
  for (const s of [...shares].reverse().slice(0, 30)) {
    const li = document.createElement('li');
    li.className = 'share';
    li.innerHTML = '<span class="sh-t"><b></b><small></small></span><code></code>';
    (li.querySelector('b') as HTMLElement).textContent = s.to || 'Tanpa nama penerima';
    (li.querySelector('small') as HTMLElement).textContent = [new Date(s.at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }), s.level ? SEC_LABEL[s.level] : '', s.watermark].filter(Boolean).join(' · ');
    (li.querySelector('code') as HTMLElement).textContent = s.code ?? '';
    list.appendChild(li);
  }
}

function syncExportForm(): void {
  const t = exType();
  $('#ex-ext').textContent = extOf(t);
  document.querySelectorAll<HTMLElement>('.ex-opts').forEach((sec) => (sec.hidden = sec.dataset.for !== t));
  $('#ex-go span').textContent = { pdf: 'Ekspor PDF', fdx: 'Simpan .fdx', fountain: 'Ekspor Fountain', kinotura: 'Simpan proyek', doc: 'Ekspor dokumen' }[t];
  $('#ex-inplace').hidden = !(t === 'fdx' && current && handles.has(current.id));
  $('#wm-fields').hidden = !wmOn.checked;
  renderExported();
}

/** Acts and sequences that have a starting scene, for the lines in the PDF's margin. */
function storyLines(): StructureLine[] {
  const s = current?.script;
  return s?.structure ? structureLines(buildStoryMap(s.structure, paras(), freshLayout(), s.print), paras().length) : [];
}

/** What the PDF holds besides the whole script: chosen scenes (heading ids) or one character. */
let exScenes: string[] = [];
let exWho = '';
const exPart = () => $<HTMLSelectElement>('#ex-part').value as 'all' | 'pages' | 'scenes' | 'who' | 'revised';
const exPick = $<HTMLButtonElement>('#ex-pick');
function syncPart(): void {
  const part = exPart();
  $('#ex-pages-row').hidden = part !== 'pages';
  exPick.hidden = part !== 'scenes' && part !== 'who';
  const n = exScenes.length;
  exPick.textContent = part === 'scenes' ? (n ? `${n} scene dipilih. Ganti…` : 'Pilih scene…') : exWho ? `${exWho}, ${scenesOf(paras(), exWho).length} scene. Ganti…` : 'Pilih tokoh…';
}
$('#ex-part').addEventListener('change', () => {
  syncPart();
  // Choosing "Scene" or "Tokoh" goes straight on to which.
  if ((exPart() === 'scenes' && !exScenes.length) || (exPart() === 'who' && !exWho)) exPick.click();
});
exPick.addEventListener('click', async () => {
  if (!current) return;
  if (exPart() === 'scenes') {
    const map = buildStoryMap(undefined, paras(), freshLayout(), current.script.print);
    exScenes = (await pickScenes({ title: 'Scene yang dicetak', scenes: map.scenes, selected: exScenes, multi: true })) ?? exScenes;
  } else {
    const rows = buildReport(paras(), freshLayout(), current.script.print).characters;
    exWho = (await choiceDialog({ title: 'Scene tokoh yang mana?', choices: rows.map((c) => ({ id: c.name, label: c.name, hint: `bicara di ${c.scenes} scene`, primary: c.name === exWho })) })) ?? exWho;
  }
  syncPart();
});

function openExport(type: ExportType, part: 'all' | 'revised' = 'all'): void {
  if (!current) return;
  exScenes = [];
  exWho = '';
  $<HTMLSelectElement>('#ex-part').value = part;
  $<HTMLInputElement>('#ex-pages').value = '';
  const revised = paras().some((p) => p.revision);
  $('#ex-revpaper-row').hidden = !revised;
  $<HTMLSelectElement>('#ex-revpaper').value = part === 'revised' ? 'changed' : 'off';
  $<HTMLSelectElement>('#ex-paper').value = 'white';
  const open = openComments(current.script.comments);
  const exCom = $<HTMLInputElement>('#ex-comments');
  exCom.disabled = !open;
  exCom.checked = false;
  $('#ex-comments-note').textContent = open ? `${open} komentar yang masih terbuka: diberi nomor di tepi halaman, isinya di bagian belakang.` : 'Belum ada komentar yang terbuka.';
  syncPart();
  for (const id of ['#pdf-lock', '#pdf-noprint', '#pdf-nocopy']) $<HTMLInputElement>(id).checked = false;
  $<HTMLInputElement>('#pdf-pw').value = '';
  $('#pdf-pw-row').hidden = true;
  (document.querySelector<HTMLInputElement>(`input[name="ex-type"][value="${type}"]`) as HTMLInputElement).checked = true;
  $<HTMLInputElement>('#ex-name').value = safeFileName(current.title);
  const hasTp = hasTitlePage(current.script.titlePage);
  const exTitle = $<HTMLInputElement>('#ex-title');
  exTitle.disabled = !hasTp;
  exTitle.checked = hasTp;
  $('#ex-title-note').textContent = hasTp ? 'Sampul di bagian depan.' : 'Belum diisi. Isi lewat panel Dokumen, lalu Halaman judul.';
  const notes = current.script.notes?.filter((n) => n.text.trim()) ?? [];
  const colored = Object.entries(current.script.people ?? {}).filter(([, x]) => x.color).map(([n]) => n);
  const exHl = $<HTMLInputElement>('#ex-hl');
  exHl.disabled = !colored.length;
  exHl.checked = false;
  $('#ex-hl-note').textContent = colored.length ? `Untuk latihan baca: ${colored.slice(0, 4).join(', ')}${colored.length > 4 ? ` dan ${colored.length - 4} lainnya` : ''}.` : 'Pilih dulu warna sorotnya di halaman tokoh.';
  const exStruct = $<HTMLInputElement>('#ex-struct');
  const placed = storyLines().length > 0;
  exStruct.disabled = !placed;
  exStruct.checked = false;
  $('#ex-struct-note').textContent = placed ? 'Garis berwarna per Act dan Sequence di margin kiri, dengan namanya.' : 'Tentukan dulu scene awal tiap Act di Story Map.';
  const exNotes = $<HTMLInputElement>('#ex-notes');
  exNotes.disabled = !notes.length;
  exNotes.checked = false;
  $<HTMLInputElement>('#pdf-numbers').checked = !!current.script.print?.sceneNumbers;
  renderShares();
  $<HTMLSelectElement>('#pdf-sec').value = secPref();
  syncExportForm();
  syncSegments();
  showOpacity();
  showDialog(dlgExport);
}
document.querySelectorAll<HTMLInputElement>('input[name="ex-type"]').forEach((r) => r.addEventListener('change', syncExportForm));

const lockOn = $<HTMLInputElement>('#pdf-lock');
lockOn.addEventListener('change', () => {
  $('#pdf-pw-row').hidden = !lockOn.checked;
  if (lockOn.checked) $('#pdf-pw').focus();
});
const wmOn = $<HTMLInputElement>('#wm-on');
const wmOpacity = $<HTMLInputElement>('#wm-opacity');
const showOpacity = () => ($('#wm-opacity-val').textContent = `${wmOpacity.value}%`);
wmOpacity.addEventListener('input', showOpacity);
wmOn.addEventListener('change', syncExportForm);

/**
 * Kinotura Tinta for the PDF (WOFF: fontkit crashes subsetting the WOFF2 files), precached by the service worker so
 * it works offline.
 * Embedded so the script looks identical in every viewer (owner: thin Courier New in OneDrive / on Windows).
 */
let tintaBytes: Promise<{ regular: Uint8Array; bold: Uint8Array; italic: Uint8Array; boldItalic: Uint8Array } | undefined> | undefined;
function scriptFontBytes() {
  return (tintaBytes ??= Promise.all(
    [tintaRegular, tintaBold, tintaItalic, tintaBoldItalic].map((u) =>
      fetch(u).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer().then((b) => new Uint8Array(b));
      }),
    ),
  )
    .then(([regular, bold, italic, boldItalic]) => ({ regular, bold, italic, boldItalic }))
    .catch(() => {
      tintaBytes = undefined; // try again next time
      return undefined;
    }));
}

interface ExportPart {
  pick?: (page: number) => boolean;
  only?: Set<number>;
  /** For the file name. */
  name: string;
}
/** The chosen part of the script, or a sentence on why nothing can be printed. */
function readPart(l: Layout): ExportPart | string {
  const ps = paras();
  const rm = current?.script.revisionMode;
  switch (exPart()) {
    case 'pages': {
      const text = $<HTMLInputElement>('#ex-pages').value.trim();
      if (!text) return 'Tulis dulu halaman yang mau dicetak, misalnya 3-5, 8.';
      const r = pickPages(text, l);
      return 'wrong' in r ? `Halaman “${r.wrong}” tidak ada. Naskah ini berisi halaman ${pageName(l, 0)} sampai ${pageName(l, l.pages.length - 1)}.` : { pick: (i) => r.pages.has(i), name: `hal ${text.replace(/\s+/g, '')}` };
    }
    case 'scenes': {
      if (!exScenes.length) return 'Pilih dulu scene yang mau dicetak.';
      const numbers = buildStoryMap(undefined, ps, l, current!.script.print).scenes.filter((x) => exScenes.includes(x.id)).map((x) => x.number);
      return { only: parasOfScenes(ps, new Set(exScenes)), name: `scene ${numbers.slice(0, 6).join(',')}${numbers.length > 6 ? ' dst' : ''}` };
    }
    case 'who':
      return exWho ? { only: parasOfScenes(ps, new Set(scenesOf(ps, exWho))), name: exWho } : 'Pilih dulu tokohnya.';
    case 'revised': {
      const set = rm?.set ?? 1;
      const hit = new Set(l.pages.flatMap((p, i) => (p.lines.some((x) => x?.revision === set || x?.right?.revision === set) ? [i] : [])));
      return hit.size ? { pick: (i) => hit.has(i), name: 'halaman revisi' } : 'Belum ada halaman yang berubah di set revisi ini.';
    }
  }
  return { name: '' };
}
const PAPERS: Record<string, { paper: string; ink: string } | undefined> = { cream: { paper: '#fbf5e9', ink: '#22201c' }, sepia: { paper: '#f1e3ca', ink: '#3a2a18' }, dark: { paper: '#17171d', ink: '#e6e3dc' } };

/** Open comments as numbered marks beside the text and a list for the back. */
function printedComments(l: Layout): { markers: Map<number, string>; note: { title: string; text: string } } {
  const ps = paras();
  const pages = pageOfParagraph(l);
  const markers = new Map<number, string>();
  const lines: string[] = [];
  inOrder((current?.script.comments ?? []).filter((c) => !c.done), ps).forEach(({ item: c, para }, i) => {
    if (para >= 0) markers.set(para, [markers.get(para), String(i + 1)].filter(Boolean).join(','));
    const by = [c.author, roleOf(c.role).label].filter(Boolean).join(', ');
    lines.push(`${i + 1}. ${para >= 0 ? `Hal. ${pages.get(para) ?? '-'}` : 'Teksnya sudah dihapus'} - ${by}`, ...(c.quote ? [`   "${c.quote.slice(0, 160)}"`] : []), ...c.text.split('\n').map((x) => `   ${x}`), ...(c.replies ?? []).map((r) => `   > ${[r.author, roleOf(r.role).label].filter(Boolean).join(', ')}: ${r.text}`), '');
  });
  return { markers, note: { title: 'Komentar', text: lines.join('\n') } };
}

/** Null when the chosen content would print nothing (see pdfParts). */
async function makePdf(o: PdfContent & { highlight?: boolean; structure?: boolean; part?: ExportPart; colors?: { paper: string; ink: string }; revisionPaper?: 'changed' | 'all'; comments?: boolean; watermark?: import('./pdf/export').Watermark; sceneNumbers?: boolean; security?: SecurityLevel; trace?: string }): Promise<Uint8Array | null> {
  const { layoutToPdf } = await import('./pdf/export');
  const { webFallbackSource } = await import('./pdf/fallback');
  const scriptFonts = await scriptFontBytes();
  if (!scriptFonts)
    say(
      o.security === 'protected'
        ? 'Font naskah belum bisa dimuat, jadi teks PDF ini BELUM terlindungi dari salin. Coba ekspor lagi saat online, atau pilih Maksimal.'
        : 'Font naskah belum bisa dimuat, jadi PDF ini memakai Courier bawaan aplikasi pembaca. Coba ekspor lagi saat online.',
      8000,
    );
  const base = currentScript();
  const s = o.sceneNumbers === undefined ? base : { ...base, print: { ...base.print, sceneNumbers: o.sceneNumbers } };
  const parts = pdfParts(s, o);
  if (!parts) return null;
  const layout = parts.script ? paginate(paras(), { specs: specsFor(s), print: s.print }) : { pages: [], breaks: [] };
  const date = bandDate();
  const talk = o.comments && parts.script ? printedComments(layout) : undefined;
  const rm = s.revisionMode;
  return layoutToPdf(layout, {
    pick: o.part?.pick,
    only: o.part?.only,
    colors: o.colors,
    revisionPaper: o.revisionPaper,
    revisionSet: rm?.set,
    revisionDates: rm?.dates,
    markers: talk?.markers,
    title: current!.title,
    watermark: o.watermark,
    print: s.print,
    date,
    titlePage: parts.titlePage,
    notes: [...(talk ? [talk.note] : []), ...(parts.notes ?? [])],
    // 囍, →, ✓, emoji… come from fonts downloaded on first use (then cached for offline use).
    fallback: webFallbackSource(import.meta.env.BASE_URL),
    scriptFonts,
    markFont: o.watermark ? await interBoldBytes() : undefined,
    security: o.security,
    highlight: o.highlight ? speechColors(plain(paras()), s.people) : undefined,
    structure: o.structure ? storyLines() : undefined,
    trace: o.trace,
    onMissing: (chars) =>
      say(`Beberapa karakter tercetak sebagai “?” di PDF: ${chars.slice(0, 8).join(' ')}. ${navigator.onLine ? 'Font untuk karakter ini belum tersedia.' : 'Sambungkan ke internet sekali, lalu ekspor lagi agar font tambahannya terunduh.'}`, 8000),
  });
}

/** One tap: title page + script, no watermark, file named after the script. */
async function quickPdf(): Promise<void> {
  if (!current) return;
  // Owner: even the quick PDF asks for the security level first (one tap, remembered).
  $<HTMLSelectElement>('#quick-sec').value = secPref();
  syncSegments();
  showDialog($('#dlg-quick'));
}
$('#quick-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  const level = $<HTMLSelectElement>('#quick-sec').value as SecurityLevel;
  setSecPref(level);
  $<HTMLDialogElement>('#dlg-quick').close();
  await flushSave();
  try {
    const code = newTraceCode();
    const bytes = await finishPdf(await makePdf({ title: true, script: true, notes: false, security: level, trace: code }), level);
    if (!bytes) return;
    const how = await savePdf(bytes, `${safeFileName(current.title)}.pdf`);
    if (how === 'cancelled') return;
    await recordShare({ to: '', watermark: '', code, level });
    await noteExport('pdf');
    say(how === 'shared' ? 'PDF dibagikan.' : 'PDF diunduh.');
  } catch (err) {
    say(`PDF gagal dibuat: ${(err as Error).message}`, 6000);
  }
});

// ---------- PDF security (src/pdf/protect.ts) ----------
const SEC_KEY = 'kinotura:pdf-sec';
const secPref = (): SecurityLevel => {
  const v = localStorage.getItem(SEC_KEY);
  return v === 'basic' || v === 'protected' || v === 'max' ? v : 'protected';
};
const setSecPref = (v: SecurityLevel) => localStorage.setItem(SEC_KEY, v);
const SEC_LABEL: Record<SecurityLevel, string> = { basic: 'Biasa', protected: 'Terlindungi', max: 'Maksimal' };

/** "Maksimal": turn the pages into images (pdf.js, loaded only now), with progress. */
async function finishPdf(bytes: Uint8Array | null, level: SecurityLevel, lock?: Lock): Promise<Uint8Array | null> {
  const out = await imagePages(bytes, level);
  return out && lock ? (await import('./pdf/encrypt')).encryptPdf(out, lock) : out;
}
async function imagePages(bytes: Uint8Array | null, level: SecurityLevel): Promise<Uint8Array | null> {
  if (!bytes || level !== 'max') return bytes;
  const { rasterizePdf } = await import('./pdf/rasterize');
  say('Mengubah halaman jadi gambar…', 60000);
  const out = await rasterizePdf(bytes, { onProgress: (n, total) => say(`Mengubah halaman jadi gambar… ${n}/${total}`, 60000) });
  hideToast();
  return out;
}

async function recordShare(r: { to: string; watermark: string; code: string; level: SecurityLevel }): Promise<void> {
  if (!current) return;
  current.shares = [...(current.shares ?? []), { ...r, at: new Date().toISOString() }];
  dirty = true;
  await flushSave();
}

let interP: Promise<Uint8Array | undefined> | undefined;
function interBoldBytes(): Promise<Uint8Array | undefined> {
  return (interP ??= fetch(interBold)
    .then((r) => (r.ok ? r.arrayBuffer().then((b) => new Uint8Array(b)) : undefined))
    .catch(() => ((interP = undefined), undefined)));
}

/** "Cek PDF bocor": read the hidden trace of a PDF and find who it was sent to, across all scripts on this device. */
async function checkLeak(): Promise<void> {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/pdf,.pdf';
  const file = await new Promise<File | undefined>((res) => {
    input.addEventListener('change', () => res(input.files?.[0]));
    input.addEventListener('cancel', () => res(undefined));
    input.click();
  });
  if (!file) return;
  say('Memeriksa PDF…', 20000);
  const { readTracePdf } = await import('./pdf/rasterize');
  const data = new Uint8Array(await file.arrayBuffer());
  let got = await readTracePdf(data);
  while (got.locked) {
    hideToast();
    const pw = await promptDialog({ title: 'PDF ini berkata sandi', message: 'Masukkan kata sandinya untuk membaca jejaknya.', ok: 'Periksa' });
    if (!pw) return;
    got = await readTracePdf(data, pw);
    if (got.locked) say('Kata sandinya tidak cocok.');
  }
  const { code } = got;
  hideToast();
  if (!code) {
    await infoDialog({ title: 'Jejak tidak ditemukan', message: 'PDF ini tidak membawa kode Kinotura. Mungkin dibuat dengan aplikasi lain, dicetak ulang, atau difoto. Jejak hanya bisa dibaca dari file PDF yang dibuat Kinotura.' });
    return;
  }
  for (const rec of await readScripts()) {
    const s = rec.shares?.find((x) => x.code === code);
    if (!s) continue;
    const when = new Date(s.at).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    await infoDialog({
      title: s.to ? `PDF ini dikirim ke ${s.to}` : 'PDF ini ditemukan',
      message: `Naskah “${rec.title || 'Tanpa judul'}”, diekspor ${when}${s.level ? ` dengan keamanan ${SEC_LABEL[s.level]}` : ''}${s.to ? '' : ', tanpa nama penerima'}. Kode jejak: ${code}.`,
    });
    return;
  }
  await infoDialog({ title: `Kode jejak: ${code}`, message: 'PDF ini dibuat Kinotura, tetapi kodenya tidak ada di riwayat perangkat ini. Mungkin diekspor dari perangkat lain: periksa di perangkat itu.' });
}
document.querySelectorAll('[data-check-leak]').forEach((b) => b.addEventListener('click', () => void checkLeak()));

$('#export-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  await flushSave();
  const t = exType();
  const name = safeFileName($<HTMLInputElement>('#ex-name').value || current.title);
  try {
    if (t === 'fdx') {
      const xml = serializeFdx(currentScript());
      const res = await saveFdx(xml, `${name}.fdx`, handles.get(current.id));
      if (res.handle) handles.set(current.id, res.handle);
      const msg = { 'in-place': `Tersimpan ke ${res.handle?.name ?? 'file'}.`, shared: 'File .fdx dibagikan.', downloaded: 'File .fdx diunduh.', cancelled: '' }[res.how];
      if (res.how === 'cancelled') return;
      dlgExport.close();
      await noteExport('fdx');
      if (msg) say(msg);
      return;
    }
    if (t === 'kinotura') {
      if (await saveAsProject(name)) dlgExport.close();
      return;
    }
    if (t === 'doc') {
      const kind = docKind();
      const opts = { title: $<HTMLInputElement>('#ex-dtitle').checked, sceneNumbers: $<HTMLInputElement>('#ex-dscenes').checked, pageNumbers: $<HTMLInputElement>('#ex-dpages').checked };
      const how = await saveBlob(await writeDocument(kind, currentScript(), opts), `${name}.${kind}`);
      if (how === 'cancelled') return;
      dlgExport.close();
      await noteExport('doc');
      say(how === 'shared' ? 'Dokumen dibagikan.' : 'Dokumen diunduh.');
      return;
    }
    if (t === 'fountain') {
      const s = currentScript();
      const text = serializeFountain($<HTMLInputElement>('#ex-ftitle').checked ? s : { ...s, titlePage: undefined });
      const how = await saveText(text, `${name}.fountain`, 'text/plain');
      if (how === 'cancelled') return;
      dlgExport.close();
      await noteExport('fountain');
      say(how === 'shared' ? 'File .fountain dibagikan.' : 'File .fountain diunduh.');
      return;
    }
    // This PDF only: the script's own setting (Pengaturan → Nomor adegan) is not changed.
    const numbers = $<HTMLInputElement>('#pdf-numbers').checked;
    const text = $<HTMLInputElement>('#wm-text').value.trim();
    const to = $<HTMLInputElement>('#wm-to').value.trim();
    const watermark =
      wmOn.checked && text
        ? {
            text,
            recipient: to || undefined,
            date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
            opacity: Number($<HTMLInputElement>('#wm-opacity').value) / 100,
            style: $<HTMLSelectElement>('#wm-style').value as 'pattern' | 'center' | 'both',
          }
        : undefined;
    const o = { title: $<HTMLInputElement>('#ex-title').checked, script: $<HTMLInputElement>('#ex-script').checked, notes: $<HTMLInputElement>('#ex-notes').checked, highlight: $<HTMLInputElement>('#ex-hl').checked, structure: $<HTMLInputElement>('#ex-struct').checked, watermark, sceneNumbers: numbers };
    if (!o.title && !o.script && !o.notes) {
      say('Pilih setidaknya satu isi: halaman judul, naskah, atau catatan.');
      return;
    }
    const part = o.script ? readPart(freshLayout()) : { name: '' };
    if (typeof part === 'string') return say(part, 6000);
    const revPaper = $<HTMLSelectElement>('#ex-revpaper').value;
    Object.assign(o, { part, colors: PAPERS[$<HTMLSelectElement>('#ex-paper').value], revisionPaper: revPaper === 'off' ? undefined : revPaper, comments: $<HTMLInputElement>('#ex-comments').checked });
    const level = $<HTMLSelectElement>('#pdf-sec').value as SecurityLevel;
    setSecPref(level);
    const password = $<HTMLInputElement>('#pdf-pw').value;
    const lock = { password: lockOn.checked ? password : '', noPrint: $<HTMLInputElement>('#pdf-noprint').checked, noCopy: $<HTMLInputElement>('#pdf-nocopy').checked };
    if (lockOn.checked && password.length < 4) return say('Kata sandinya terlalu pendek. Pakai minimal 4 huruf atau angka.', 5000);
    const code = newTraceCode();
    const bytes = await finishPdf(await makePdf({ ...o, security: level, trace: code }), level, lock.password || lock.noPrint || lock.noCopy ? lock : undefined);
    if (!bytes) {
      say('Tidak ada yang bisa diekspor: halaman judul belum diisi atau catatan masih kosong.', 5000);
      return;
    }
    const whole = [name, part.name && safeFileName(part.name), watermark && to ? `untuk ${safeFileName(to)}` : ''].filter(Boolean).join(' - ');
    const how = await savePdf(bytes, `${whole}.pdf`);
    if (how === 'cancelled') return;
    await recordShare({ to: watermark ? to : '', watermark: watermark ? text : '', code, level });
    dlgExport.close();
    // Some pages only: the whole script did not go out.
    if (exPart() === 'all') await noteExport('pdf');
    say(`${how === 'shared' ? 'PDF dibagikan.' : 'PDF diunduh.'}${lock.password ? ' Kirim kata sandinya lewat jalur lain, jangan bersama filenya.' : ''}`, lock.password ? 6000 : undefined);
  } catch (err) {
    say(`Ekspor gagal: ${(err as Error).message}`, 6000);
  }
});

// ---------- find & replace ----------

const findbar = $('#findbar');
const findQ = $<HTMLInputElement>('#find-q');
const findR = $<HTMLInputElement>('#find-r');
const findCase = $<HTMLInputElement>('#find-case');

function updateFindCount(): void {
  if (!view) return;
  setFindHighlight(view, findbar.hidden ? '' : findQ.value, findCase.checked);
  const n = findAll(view.state.doc, findQ.value, findCase.checked).length;
  $('#find-count').textContent = findQ.value ? `${n} hasil` : '';
}

function actionFind(): void {
  findbar.hidden = false;
  const sel = view ? view.state.doc.textBetween(view.state.selection.from, view.state.selection.to) : '';
  if (sel && sel.length < 60) findQ.value = sel;
  findQ.focus();
  findQ.select();
  updateFindCount();
}

findQ.addEventListener('input', updateFindCount);
findCase.addEventListener('change', updateFindCount);
findQ.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    findStep(e.shiftKey ? 'prev' : 'next');
  }
  if (e.key === 'Escape') findStep('close');
});

function findStep(kind: string): void {
  if (!view) return;
  const q = findQ.value;
  if (kind === 'close') {
    findbar.hidden = true;
    updateFindCount();
    focusEditor(view);
    return;
  }
  if (!q) return;
  let tr;
  if (kind === 'next' || kind === 'prev') tr = selectNext(view.state, q, findCase.checked, kind === 'prev');
  else if (kind === 'one') tr = replaceCurrent(view.state, q, findR.value, findCase.checked);
  else if (kind === 'all') {
    const r = replaceAll(view.state, q, findR.value, findCase.checked);
    if (r.count) view.dispatch(r.tr.setMeta(NOT_TYPED, true));
    say(r.count ? `${r.count} hasil diganti.` : 'Tidak ada yang cocok.');
    updateFindCount();
    return;
  }
  if (tr) {
    view.dispatch(tr.setMeta(NOT_TYPED, true));
    const dom = view.domAtPos(view.state.selection.from).node as HTMLElement;
    (dom.nodeType === 1 ? dom : dom.parentElement)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } else say('Tidak ditemukan.');
  updateFindCount();
}

document.querySelectorAll<HTMLButtonElement>('[data-find]').forEach((b) => {
  b.addEventListener('pointerdown', (e) => e.preventDefault());
  b.addEventListener('click', () => findStep(b.dataset.find!));
});

// ---------- report ----------

const dlgReport = $<HTMLDialogElement>('#dlg-report');
let report: Report | undefined;
let reportTab = 'scenes';

/** Rows drawn at once, then per batch: 240 scenes in one go froze a phone for 0.15 s (CDP trace: style + layout). */
const ROWS_FIRST = 30;
const ROWS_BATCH = 60;
let tableGen = 0;
function renderTable(box: HTMLElement, head: string[], rows: (string | number)[][], mono: number[] = []): void {
  const esc = (v: string | number) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const html = (part: (string | number)[][]) =>
    part.map((r) => `<tr>${r.map((c, i) => `<td data-label="${esc(head[i] ?? '')}"${mono.includes(i) ? ' class="mono"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('');
  const gen = ++tableGen;
  box.innerHTML = `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${html(rows.slice(0, ROWS_FIRST))}</tbody></table>`;
  const body = box.querySelector('tbody')!;
  let next = ROWS_FIRST;
  const more = () => {
    if (gen !== tableGen || next >= rows.length) return; // another tab or a newer report took over
    body.insertAdjacentHTML('beforeend', html(rows.slice(next, next + ROWS_BATCH)));
    next += ROWS_BATCH;
    afterPaint(more);
  };
  afterPaint(more);
}
/** After the next frame is on screen, so each batch is a separate short piece of work. */
function afterPaint(fn: () => void): void {
  requestAnimationFrame(() => setTimeout(fn, 0));
}

function renderReport(): void {
  if (!report) return;
  const r = report;
  $('#report-summary').innerHTML = [
    ['Halaman', r.pages],
    ['Perkiraan durasi', `± ${r.minutes} menit`],
    ['Scenes', r.scenes.length],
    ['Tokoh bicara', r.characters.length],
    ['Lokasi', r.locations.length],
    ['Kata', r.words],
  ]
    .map(([k, v]) => `<div><strong>${v}</strong>${k}</div>`)
    .join('');
  const box = $('#report-table');
  if (reportTab === 'scenes') renderTable(box, ['#', 'Scene', 'Hal.', 'Panjang', 'Characters'], r.scenes.map((x) => [x.number, x.heading, x.page, formatEighths(x.eighths), x.characters.join(', ')]), [1]);
  else if (reportTab === 'characters') renderTable(box, ['Character', 'Dialogue', 'Kata', 'Scenes', 'Muncul pertama'], r.characters.map((c) => [c.name, c.speeches, c.words, c.scenes, `hal. ${c.firstPage}`]), [0]);
  else renderTable(box, ['Lokasi', 'INT/EXT', 'Waktu', 'Scenes'], r.locations.map((l) => [l.location, l.setting, l.times.join(', '), l.scenes]), [0]);
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === reportTab));
}

async function actionReport(): Promise<void> {
  if (!current) return;
  await flushSave();
  // Page numbers and lengths of the script as it is now, also right after typing.
  report = buildReport(paras(), freshLayout(), currentScript().print);
  renderReport();
  showDialog(dlgReport);
}

document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
  b.addEventListener('click', () => {
    reportTab = b.dataset.tab!;
    renderReport();
  }),
);
$('#report-csv').addEventListener('click', async () => {
  if (!report || !current) return;
  // BOM so Excel reads UTF-8 correctly.
  await saveText('\uFEFF' + reportCsv(report), `${safeFileName(current.title)} - laporan.csv`, 'text/csv');
});

// ---------- table read ----------

const readbar = $('#readbar');
const reader = new TableRead({
  rate: 1,
  readHeadings: false,
  readActions: true,
  readParentheticals: false,
  onParagraph: (i) => view && setReading(view, i),
});

function actionRead(): void {
  if (!speechSupported()) {
    say('Browser di perangkat ini belum mendukung fitur baca suara.', 5000);
    return;
  }
  speechSynthesis.getVoices();
  readbar.hidden = false;
}

$('#read-play').addEventListener('click', () => {
  if (!view) return;
  reader.configure({ readActions: $<HTMLInputElement>('#read-actions').checked, readHeadings: $<HTMLInputElement>('#read-headings').checked });
  const from = view.state.selection.$from.index(0);
  reader.start(paras(), from, castFor(paras(), current?.script.people));
});
$('#read-pause').addEventListener('click', () => {
  const resume = speechSynthesis.paused;
  if (resume) reader.resume();
  else reader.pause();
  const b = $('#read-pause');
  b.innerHTML = icon(resume ? 'pause' : 'play');
  b.setAttribute('aria-label', resume ? 'Jeda' : 'Lanjut');
});
$('#read-stop').addEventListener('click', () => reader.stop());
$('#read-close').addEventListener('click', () => {
  reader.stop();
  readbar.hidden = true;
});
$<HTMLInputElement>('#read-rate').addEventListener('input', (e) => reader.setRate(Number((e.target as HTMLInputElement).value) / 10));

// ---------- revision mode ----------

const dlgRevision = $<HTMLDialogElement>('#dlg-revision');
$('#rev-set').innerHTML = REVISION_SETS.map((r) => `<label class="rev-chip" style="--c:${r.color}"><input type="radio" name="rev-set" value="${r.id}" /><span class="dot"></span>${r.id}. ${r.label}</label>`).join('');

function actionRevision(): void {
  if (!current) return;
  const rm = current.script.revisionMode ?? { active: false, set: 1 };
  $<HTMLInputElement>('#rev-active').checked = rm.active;
  document.querySelectorAll<HTMLInputElement>('input[name="rev-set"]').forEach((r) => (r.checked = Number(r.value) === rm.set));
  const n = paras().filter((p) => p.revision).length;
  $('#rev-count').textContent = n ? `${n} paragraf bertanda revisi.` : 'Belum ada paragraf bertanda revisi.';
  showDialog(dlgRevision);
}

$('#revision-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current) return;
  const active = $<HTMLInputElement>('#rev-active').checked;
  const set = Number(document.querySelector<HTMLInputElement>('input[name="rev-set"]:checked')?.value ?? 1);
  const dates = current.script.revisionMode?.dates;
  // The day a set is first used is the date printed on its pages.
  const rm = { active, set, ...(active || dates ? { dates: { ...dates, ...(active && !dates?.[set] ? { [set]: bandDate() } : {}) } } : {}) };
  current.script = { ...currentScript(), revisionMode: rm };
  setRevisionMode(rm);
  dirty = true;
  await flushSave();
  dlgRevision.close();
  say(rm.active ? `Mode revisi aktif: ${REVISION_SETS.find((r) => r.id === rm.set)?.label}.` : 'Mode revisi dimatikan.');
});

$('#rev-clear').addEventListener('click', async () => {
  if (!current || !(await confirmDialog({ title: 'Hapus semua tanda revisi?', message: 'Hanya tandanya yang dihapus. Isi naskah tidak berubah.', ok: 'Hapus tanda', danger: true }))) return;
  await flushSave();
  current.script = { ...currentScript(), paragraphs: paras().map(clearRevision) };
  await saves.put(current);
  dlgRevision.close();
  openInEditor(current);
  say('Semua tanda revisi dihapus.');
});

$('#tips-again').addEventListener('click', () => {
  resetTips();
  say('Tips akan muncul lagi saat layarnya dibuka.');
});

const ACTIONS: Record<string, () => unknown> = {
  tips: () => {
    dlgMenu.close();
    renderTips($('#tips-list'));
    showDialog($<HTMLDialogElement>('#dlg-tips'));
  },
  find: actionFind,
  report: actionReport,
  read: actionRead,
  revision: actionRevision,
  rename: () => renameDialog(appHost),
  writing: () => writing.open(),
  navigator: () => {
    closeScreens();
    workspace.closeOverlay();
    navigator2.open();
  },
  lanes: toggleLanes,
  split: toggleSplit,
  track: () => {
    closeScreens();
    workspace.toScript();
    marks.track();
  },
  timeline: () => {
    closeScreens();
    workspace.closeOverlay();
    timeline.open();
  },
  checkup: () => {
    closeScreens();
    workspace.closeOverlay();
    checkup.open();
  },
  dual: () => {
    if (!view) return;
    const was = !!view.state.selection.$from.parent.attrs.dualGroup;
    if (!toggleDualInView(view)) say('Letakkan kursor pada dialog tokoh yang langsung diikuti dialog tokoh lain.', 4500);
    else say(was ? 'Dialog berdampingan dibatalkan.' : 'Dua dialog kini berdampingan. Ketuk salah satunya untuk mengedit.');
    renderToolbar(view.state.selection.$from.parent.attrs.type);
  },
  library: actionLibrary,
  new: actionNew,
  open: actionOpen,
  save: () => openExport('fdx'),
  fountain: () => openExport('fountain'),
  settings: actionSettings,
  pdf: () => openExport('pdf'),
  export: () => openExport('pdf'),
  keys: openShortcuts,
  leak: () => void checkLeak(),
  history: () => void actionHistory(),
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
/**
 * Settings choices as segmented buttons instead of the phone's native picker. The <select> stays (hidden) as
 * the value holder, so the rest of the code is unchanged; syncSegments() runs when Settings opens.
 */
const segments: (() => void)[] = [];
document.querySelectorAll<HTMLSelectElement>('#dlg-settings select, #dlg-export select, #dlg-quick select').forEach((sel) => {
  const wrap = document.createElement('div');
  wrap.className = 'seg';
  wrap.setAttribute('role', 'radiogroup');
  const hint = document.createElement('p');
  hint.className = 'seg-hint';
  const buttons = [...sel.options].map((o) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = o.dataset.short ?? o.text;
    b.title = o.text;
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => {
      sel.value = o.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
    });
    wrap.appendChild(b);
    return b;
  });
  const sync = () => {
    buttons.forEach((b, i) => b.setAttribute('aria-checked', String(sel.options[i].value === sel.value)));
    const h = sel.selectedOptions[0]?.dataset.hint;
    hint.textContent = h ?? '';
    hint.hidden = !h;
  };
  sel.hidden = true;
  sel.after(wrap, hint);
  segments.push(sync);
  sync();
});
function syncSegments(): void {
  segments.forEach((f) => f());
}

document.querySelectorAll<HTMLElement>('.set-sec > .set-head').forEach((h) =>
  h.addEventListener('click', () => {
    const sec = h.parentElement!;
    const open = !sec.hasAttribute('open');
    sec.toggleAttribute('open', open);
    h.setAttribute('aria-expanded', String(open));
  }),
);

document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  }),
);
$('#btn-menu').addEventListener('click', () => showDialog(dlgMenu));
$('#btn-scenes').addEventListener('click', () => {
  workspace.toggleDrawer();
  setTimeout(renderDocsExtras, 0);
});
document.querySelector('.rail [data-pane="docs"]')?.addEventListener('click', () => setTimeout(renderDocsExtras, 0));
$('#btn-new').addEventListener('click', actionNew);

const dlgKeys = $<HTMLDialogElement>('#dlg-keys');
let keysMac = isMac();
document.querySelectorAll<HTMLButtonElement>('.keys-os [data-os]').forEach((b) =>
  b.addEventListener('click', () => {
    keysMac = b.dataset.os === 'mac';
    renderShortcuts();
  }),
);
function openShortcuts(): void {
  renderShortcuts();
  showDialog(dlgKeys);
}
function renderShortcuts(): void {
  document.querySelectorAll<HTMLButtonElement>('.keys-os [data-os]').forEach((b) => b.setAttribute('aria-checked', String((b.dataset.os === 'mac') === keysMac)));
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  $('#keys-list').innerHTML = shortcutGroups(active.profile.toolbar, (t) => active.specs[t].label, keysMac)
    .map(
      (g) =>
        `<section><h3>${esc(g.title)}</h3><dl>${g.items
          .map((i) => `<div><dd>${esc(i.what)}</dd><dt>${i.keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</dt></div>`)
          .join('')}</dl></section>`,
    )
    .join('');
}

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === '/') {
    e.preventDefault();
    openShortcuts();
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    void actionSave();
  }
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.code === 'KeyL' && !document.querySelector('dialog[open]')) {
    e.preventDefault();
    toggleLanes();
  }
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.code === 'KeyS' && !document.querySelector('dialog[open]')) {
    e.preventDefault();
    return toggleSplit();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
    e.preventDefault();
    toggleToolbarHidden();
  }
  if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
    e.preventDefault();
    actionFind();
  }
});

// A script file dropped on the window opens like one that was picked.
window.addEventListener('dragover', (e) => e.dataTransfer?.types.includes('Files') && e.preventDefault());
window.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files[0];
  if (!file) return;
  e.preventDefault();
  void openFile({ name: file.name, file });
});

// Keep the element toolbar above the on-screen keyboard (iOS does not resize the layout viewport).
const vv = window.visualViewport;
if (vv) {
  const place = () => {
    // iOS shrinks window.innerHeight with the keyboard too; the layout viewport (clientHeight) does not.
    // Only a keyboard-sized gap counts (Safari's bars collapsing are smaller), and not while zoomed.
    const gap = document.documentElement.clientHeight - vv.height - vv.offsetTop;
    const covered = vv.scale > 1.02 || gap < 120 ? 0 : gap;
    document.documentElement.style.setProperty('--kb', `${covered}px`);
  };
  vv.addEventListener('resize', place);
  vv.addEventListener('scroll', place);
  place();
}

// ---------- start ----------

async function start(): Promise<void> {
  applyTheme();
  // Never an empty screen without a word: storage that does not answer is most often held by another tab.
  const silent = window.setTimeout(() => {
    setStatus('Penyimpanan belum menjawab', 'error');
    say('Penyimpanan di perangkat ini belum menjawab, jadi naskahmu belum bisa ditampilkan. Naskahnya tidak hilang. Tutup tab Kinotura yang lain, lalu muat ulang halaman ini.', 60_000);
  }, 6000);
  // Load every Inter weight once the app is idle: a weight used for the first time (bold labels in a panel or
  // dialog) was fetched on that first open and the panel laid out twice, which made first opens feel heavy.
  const warm = () => void Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 14px Inter`))).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2000 });
  else setTimeout(warm, 1200);
  const persisted = await requestPersistence().catch(() => 'unsupported' as const);
  if (persisted !== true) {
    const note = $('#persist-note');
    note.hidden = false;
    note.textContent = 'Browser belum menjamin naskah tersimpan permanen di perangkat ini. Sesekali simpan cadangannya lewat tombol Cadangkan semua naskah di bawah.';
  }
  await restoreLastWords(getScript, seenScript, putScript, (r) => addSnapshot(r.id, r.script, r.updatedAt)).catch(() => []);
  const all = await listScripts();
  window.clearTimeout(silent);
  hideToast();
  const last = localStorage.getItem(LAST_KEY);
  const rec = all.find((r) => r.id === last) ?? all[0];
  if (rec) openInEditor(rec);
  else await createAndOpen(sampleScript());
  welcome();
  window.setTimeout(nudgeBackup, 4000);
  // Files opened with Kinotura from the system (installed app on Windows, Mac, ChromeOS).
  (window as unknown as { launchQueue?: { setConsumer(f: (p: { files: FsFileHandle[] }) => void): void } }).launchQueue?.setConsumer((p) => {
    const h = p.files[0];
    if (h) void h.getFile().then((file) => openFile({ name: file.name, file, handle: h }));
  });
}

initKeyboard();
whenClosing(() => flushSave());
void start().then(() => whenOpenedWith((f) => void openFile(f as OpenedFile)));
