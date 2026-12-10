// Opening and saving files on each platform:
// - Chromium desktop (Windows): File System Access API, so "Simpan" writes back to the same file.
// - iPad / Android: a file picker to import, and the share sheet or a download to export.

/* Minimal types for the File System Access API (not in TypeScript's DOM lib yet). */
interface FsWritable {
  write(data: Blob | string): Promise<void>;
  close(): Promise<void>;
}
export interface FsFileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}
interface FsWindow {
  showOpenFilePicker?: (o?: unknown) => Promise<FsFileHandle[]>;
  showSaveFilePicker?: (o?: unknown) => Promise<FsFileHandle>;
}

const fsWin = window as unknown as FsWindow;
const FDX_TYPES = [{ description: 'Naskah Final Draft', accept: { 'text/xml': ['.fdx'] } }];
const OPEN_TYPES = [{ description: 'Naskah (.fdx, .fountain)', accept: { 'text/xml': ['.fdx'], 'text/plain': ['.fountain', '.spmd', '.txt'] } }];
// Android's document picker filters by MIME type and does not know .fdx: offer every file there.
const isAndroid = /Android/i.test(navigator.userAgent);
const pickerTypes = isAndroid ? {} : { types: FDX_TYPES };

export const canWriteInPlace = typeof fsWin.showSaveFilePicker === 'function';

export interface OpenedFile {
  name: string;
  text: string;
  handle?: FsFileHandle;
}

function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

export async function pickFdx(): Promise<OpenedFile | undefined> {
  if (fsWin.showOpenFilePicker) {
    try {
      const [handle] = await fsWin.showOpenFilePicker({ ...(isAndroid ? {} : { types: OPEN_TYPES }), multiple: false });
      const file = await handle.getFile();
      return { name: file.name, text: await file.text(), handle };
    } catch (e) {
      if (isAbort(e)) return undefined;
      throw e;
    }
  }
  // No `accept` filter: iOS greys out extensions it does not know, such as .fdx.
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      resolve(file ? { name: file.name, text: await file.text() } : undefined);
    });
    input.addEventListener('cancel', () => {
      input.remove();
      resolve(undefined);
    });
    input.click();
  });
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function shareOrDownload(blob: Blob, name: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], name, { type: blob.type });
  const touch = navigator.maxTouchPoints > 0;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      // Files only: with a title, Android share targets (Files, Drive) also saved it as a "text.txt" (owner).
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if (isAbort(e)) return 'cancelled';
    }
  }
  download(blob, name);
  return 'downloaded';
}

export type SaveResult = { how: 'in-place' | 'shared' | 'downloaded' | 'cancelled'; handle?: FsFileHandle };

/** Save an .fdx. With a handle (or a save picker on desktop) the file on disk is overwritten. */
export async function saveFdx(text: string, name: string, handle?: FsFileHandle): Promise<SaveResult> {
  const blob = new Blob([text], { type: 'text/xml' });
  try {
    if (!handle && fsWin.showSaveFilePicker) {
      handle = await fsWin.showSaveFilePicker({ suggestedName: name, ...pickerTypes });
    }
    if (handle) {
      const w = await handle.createWritable();
      await w.write(blob);
      await w.close();
      return { how: 'in-place', handle };
    }
  } catch (e) {
    if (isAbort(e)) return { how: 'cancelled' };
    throw e;
  }
  return { how: await shareOrDownload(blob, name) };
}

export async function saveText(text: string, name: string, mime: string): Promise<SaveResult['how']> {
  return shareOrDownload(new Blob([text], { type: mime }), name);
}

export async function savePdf(bytes: Uint8Array, name: string): Promise<SaveResult['how']> {
  return shareOrDownload(new Blob([bytes as BlobPart], { type: 'application/pdf' }), name);
}

export function safeFileName(title: string): string {
  // "Judul: Subjudul" → "Judul - Subjudul" (not "Judul- Subjudul").
  const name = (title.trim() || 'naskah').replace(/\s*[\\/:*?"<>|]+\s*/g, ' - ').replace(/^[\s-]+|[\s-]+$/g, '');
  return (name || 'naskah').slice(0, 80);
}
