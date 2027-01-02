// Kinotura as an app: the Android wrapper (android/) and the Windows one (windows/) show this same site. Here the page
// finds what a browser gives it and the wrapper does not: choosing and writing real files, sharing, the Back button,
// reading aloud. Must be imported before anything that looks for those. In a browser this file does nothing.

interface AndroidBridge {
  pickOpen(cb: string): void;
  pickSave(cb: string, name: string, mime: string): void;
  /** Pieces of a file on its way to the other side. */
  put(id: string, piece: string): void;
  write(cb: string, uri: string, id: string): void;
  share(cb: string, name: string, mime: string, id: string): void;
  voices(): string;
  speak(id: string, text: string, voice: string, rate: number, pitch: number): void;
  hush(): void;
  /** The page is ready for a file it was opened with. */
  ready(): void;
  /** A key to Drive from Android's own Google sign-in. `stale` = a key that no longer works. */
  google?(cb: string, ask: boolean, stale: string): void;
}
/** What the app answers: a key, or why there is none. 'needs' = only possible by asking the writer. */
export interface GoogleAnswer {
  key?: string;
  seconds?: number;
  error?: string;
}
interface Picked {
  uri: string;
  name: string;
  url: string;
}

const win = window as unknown as {
  KinoturaNative?: AndroidBridge;
  __kinotura?: (cb: string, value: unknown) => void;
  __kinoturaBack?: () => boolean;
  /** Set by the Windows app when it can sign in to Google. */
  __kinoturaGoogle?: boolean;
  chrome?: { webview?: EventTarget & { postMessage(m: unknown): void } };
  showOpenFilePicker?: unknown;
  showSaveFilePicker?: unknown;
  CloseWatcher?: unknown;
};

/** Running inside the Android app. */
export const inAndroidApp = !!win.KinoturaNative;
/** Running inside the Windows app. */
export const inWindowsApp = !!win.chrome?.webview;

/** Google's sign-in by the app itself: with the phone's account, or in the real browser. Google allows none in a page inside an app. */
export let appGoogle: { token(ask: boolean, stale?: string): Promise<GoogleAnswer>; forget(): void } | null = null;

type Opened = { name: string; file: File; handle?: unknown };
let onFile: ((f: Opened) => void) | undefined;
const early: Opened[] = [];
const arrived = (f: Opened) => (onFile ? onFile(f) : void early.push(f));
/** Files the app was opened with ("Buka dengan Kinotura"). */
export function whenOpenedWith(take: (f: Opened) => void): void {
  onFile = take;
  early.splice(0).forEach(take);
  win.KinoturaNative?.ready();
  win.chrome?.webview?.postMessage('ready');
}

let beforeClose: (() => unknown) | undefined;
/** The Windows window asks to store the last words before it closes. */
export const whenClosing = (save: () => unknown): void => void (beforeClose = save);

if (win.KinoturaNative) android(win.KinoturaNative);
if (win.chrome?.webview) {
  const host = win.chrome.webview;
  const google: ((a: GoogleAnswer) => void)[] = [];
  if (win.__kinoturaGoogle)
    appGoogle = {
      token: (ask) =>
        new Promise((resolve) => {
          google.push(resolve);
          host.postMessage(ask ? 'google:ask' : 'google:quiet');
        }),
      forget: () => host.postMessage('google:forget'),
    };
  host.addEventListener('message', (e) => {
    const said = (e as MessageEvent<{ google?: GoogleAnswer } | string>).data;
    // The app answers in the order it was asked.
    if (typeof said === 'object' && said?.google) return void google.shift()?.(said.google);
    if ((e as MessageEvent).data === 'close') return void Promise.resolve(beforeClose?.()).finally(() => win.chrome!.webview!.postMessage('closed'));
    const objects = (e as MessageEvent & { additionalObjects?: unknown[] }).additionalObjects ?? [];
    for (const o of objects) {
      const handle = o as { kind?: string; getFile?(): Promise<File> };
      if (handle?.kind === 'file' && handle.getFile) void handle.getFile().then((file) => arrived({ name: file.name, file, handle }));
    }
  });
}

function android(native: AndroidBridge): void {
  let n = 0;
  const waiting = new Map<string, (v: unknown) => void>();
  const ask = <T>(run: (cb: string) => void): Promise<T> =>
    new Promise((resolve) => {
      const cb = `c${++n}`;
      waiting.set(cb, resolve as (v: unknown) => void);
      run(cb);
    });
  if (native.google) appGoogle = { token: (yes, stale = '') => ask<GoogleAnswer>((cb) => native.google!(cb, yes, stale)), forget: () => undefined };
  const speaking = new Map<string, SpokenText>();
  win.__kinotura = (cb, value) => {
    if (cb === 'open') return void handleOf(value as Picked).then((h) => h.getFile().then((file) => arrived({ name: h.name, file, handle: h })));
    if (cb.startsWith('say')) {
      const u = speaking.get(cb);
      speaking.delete(cb);
      if (value === 'done') u?.onend?.();
      else if (u) u.onerror?.();
      return;
    }
    waiting.get(cb)?.(value);
    waiting.delete(cb);
  };

  /** Hand a file over in pieces: one long string would need several times its size in memory. */
  const hand = async (data: Blob): Promise<string> => {
    const id = `f${++n}`;
    const step = 3 * 256 * 1024; // a multiple of 3: the pieces can be decoded one by one
    for (let at = 0; at < data.size || at === 0; at += step) {
      const bytes = new Uint8Array(await data.slice(at, at + step).arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      native.put(id, btoa(s));
    }
    return id;
  };
  const abort = () => new DOMException('Dibatalkan', 'AbortError');
  const handleOf = async (p: Picked) => ({
    kind: 'file' as const,
    name: p.name,
    async getFile() {
      const res = await fetch(p.url);
      if (!res.ok) throw new Error('File tidak bisa dibaca.');
      return new File([await res.blob()], p.name);
    },
    async createWritable() {
      const parts: (Blob | string)[] = [];
      return {
        write: async (d: Blob | string) => void parts.push(d),
        async close() {
          const id = await hand(new Blob(parts));
          if (await ask<string>((cb) => native.write(cb, p.uri, id))) throw new Error('File tidak bisa ditulis. Pakai Ekspor untuk menyimpannya sebagai file baru.');
        },
      };
    },
  });
  /** Android adds an ending that fits the type: only types whose ending is the usual one may be named. */
  const typeOf = (name: string) => ({ pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain', html: 'text/html', csv: 'text/csv', ics: 'text/calendar' })[/\.(\w+)$/.exec(name)?.[1].toLowerCase() ?? ''] ?? 'application/octet-stream';

  win.showOpenFilePicker = async () => {
    const p = await ask<Picked | null>((cb) => native.pickOpen(cb));
    if (!p) throw abort();
    return [await handleOf(p)];
  };
  win.showSaveFilePicker = async (o: { suggestedName?: string } = {}) => {
    const name = o.suggestedName ?? 'naskah';
    const p = await ask<Picked | null>((cb) => native.pickSave(cb, name, typeOf(name)));
    if (!p) throw abort();
    return handleOf(p);
  };
  const nav = navigator as unknown as { share: unknown; canShare: unknown };
  const define = (k: 'share' | 'canShare', v: unknown) => Object.defineProperty(nav, k, { value: v, configurable: true });
  define('canShare', (d: { files?: File[] }) => d.files?.length === 1);
  define('share', async (d: { files: File[] }) => {
    const [f] = d.files;
    const id = await hand(f);
    if (await ask<string>((cb) => native.share(cb, f.name, typeOf(f.name), id))) throw new Error('File tidak bisa disiapkan. Ruang penyimpanan HP mungkin penuh.');
  });

  // ---------- Back ----------
  const open: { onclose: (() => void) | null }[] = [];
  win.CloseWatcher = class {
    onclose: (() => void) | null = null;
    constructor() {
      open.push(this);
    }
    destroy() {
      const i = open.indexOf(this);
      if (i >= 0) open.splice(i, 1);
    }
  };
  win.__kinoturaBack = () => {
    const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
    const top = dialogs[dialogs.length - 1];
    if (top) {
      if (top.dispatchEvent(new Event('cancel', { cancelable: true }))) top.close();
      return true;
    }
    const w = open.pop();
    w?.onclose?.();
    return !!w;
  };

  // ---------- reading aloud ----------
  class SpokenText {
    voice: { name: string; lang: string } | null = null;
    lang = 'id-ID';
    pitch = 1;
    rate = 1;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(readonly text: string) {}
  }
  if (!('speechSynthesis' in window)) {
    let held: SpokenText | null = null;
    let now: SpokenText | null = null;
    const say = (u: SpokenText) => {
      const id = `say${++n}`;
      now = u;
      speaking.set(id, u);
      native.speak(id, u.text, u.voice?.name ?? '', u.rate, u.pitch);
    };
    const synth = {
      paused: false,
      getVoices: () => JSON.parse(native.voices()) as { name: string; lang: string }[],
      speak(u: SpokenText) {
        if (synth.paused) held = u;
        else say(u);
      },
      cancel() {
        // What is stopped on purpose does not report an end: that would start the next line.
        speaking.clear();
        held = now = null;
        synth.paused = false;
        native.hush();
      },
      pause() {
        // Android cannot pause in a sentence: the line is read again from its beginning.
        held = now;
        speaking.clear();
        synth.paused = true;
        native.hush();
      },
      resume() {
        synth.paused = false;
        if (held) say(held);
        held = null;
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    Object.assign(window, { speechSynthesis: synth, SpeechSynthesisUtterance: SpokenText });
  }
}
