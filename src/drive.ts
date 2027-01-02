// Google Drive as the folder for src/model/sync.ts. Kinotura asks only for the files it makes itself (scope drive.file),
// keeps the key to them in this tab, and talks to nobody but Google. Google gives keys of about an hour: after that one
// tap on "Masuk lagi" is needed, because a web page may not open the sign-in window by itself. The Android and Windows
// apps sign in their own way (src/native.ts) and get new keys without asking.

import { GOOGLE_CLIENT_ID } from './config';
import type { RemoteFile, RemoteStore } from './model/sync';
import { appGoogle } from './native';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
const KEY = 'kinotura:drive-key';
const FIELDS = 'id,md5Checksum,createdTime,appProperties';

interface Token {
  key: string;
  until: number;
}
interface Gis {
  accounts: { oauth2: { initTokenClient(o: { client_id: string; scope: string; callback(r: { access_token?: string; expires_in?: string | number; error?: string }): void; error_callback?(e: { type?: string }): void }): { requestAccessToken(o?: { prompt?: string }): void } } };
}

export class DriveError extends Error {
  constructor(
    message: string,
    /** The key is no longer good. */
    readonly signIn = false,
    /** Drive refused this one file; the others may still go through. */
    readonly onlyThis = false,
  ) {
    super(message);
  }
}

export const clientId = (): string => localStorage.getItem('kinotura:google-client') || GOOGLE_CLIENT_ID;

const saved = (): Token | null => {
  try {
    const t = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Token | null;
    return t && typeof t.key === 'string' && t.until > Date.now() + 60_000 ? t : null;
  } catch {
    return null;
  }
};
export const signedIn = (): boolean => !!saved();

let gis: Promise<Gis> | undefined;
/** Google's sign-in script, fetched only when somebody connects Drive. */
export function loadGoogle(): Promise<Gis> {
  gis ??= new Promise<Gis>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve((window as unknown as { google: Gis }).google);
    s.onerror = () => {
      gis = undefined;
      s.remove();
      reject(new DriveError('Halaman masuk Google tidak bisa dibuka. Cek koneksi internet.'));
    };
    document.head.appendChild(s);
  });
  return gis;
}

const keep = (key: string, seconds: number) => sessionStorage.setItem(KEY, JSON.stringify({ key, until: Date.now() + seconds * 1000 } satisfies Token));

/** Ask the app for a key. False: it has none without asking the writer. */
async function fromApp(ask: boolean, stale?: string): Promise<boolean> {
  const a = await appGoogle!.token(ask, stale);
  if (a.key) {
    keep(a.key, a.seconds ?? 1800);
    return true;
  }
  if (a.error === 'needs') return false;
  if (a.error === 'offline') throw new DriveError('Google Drive tidak terjangkau. Dicoba lagi nanti.');
  if (a.error === 'cancel') throw new DriveError('Jendela masuk Google ditutup sebelum selesai.');
  if (a.error === 'denied') throw new DriveError('Izin ke Google Drive tidak diberikan.');
  throw new DriveError(`Masuk ke Google gagal (${a.error ?? '?'}).`);
}

/** Is there a key, or can one be had without asking anybody? */
export const haveKey = async (): Promise<boolean> => signedIn() || (!!appGoogle && (await fromApp(false)));

/** Ask for a key. Call it from a tap, with Google's script already loaded: otherwise browsers block the window. */
export async function signIn(): Promise<void> {
  if (appGoogle) {
    if (!(await fromApp(true))) throw new DriveError('Masuk ke Google gagal.');
    return;
  }
  const g = await loadGoogle();
  return new Promise((resolve, reject) => {
    g.accounts.oauth2
      .initTokenClient({
        client_id: clientId(),
        scope: SCOPE,
        callback(r) {
          if (!r.access_token) return reject(new DriveError(r.error === 'access_denied' ? 'Izin ke Google Drive tidak diberikan.' : 'Masuk ke Google gagal.'));
          keep(r.access_token, Number(r.expires_in ?? 3600));
          resolve();
        },
        error_callback: (e) => reject(new DriveError(e.type === 'popup_failed_to_open' ? 'Browser memblokir jendela masuk Google. Izinkan pop-up untuk Kinotura, lalu coba lagi.' : 'Jendela masuk Google ditutup sebelum selesai.')),
      })
      .requestAccessToken({ prompt: '' });
  });
}

/** Only this device forgets. Revoking at Google would take the permission from every other device too. */
export function signOut(): void {
  sessionStorage.removeItem(KEY);
  appGoogle?.forget();
}

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  let renewed = false;
  for (let tries = 0; ; tries++) {
    const t = saved() ?? ((await haveKey()) ? saved() : null);
    if (!t) throw new DriveError('Perlu masuk lagi ke Google.', true);
    let res: Response;
    try {
      res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${t.key}` } });
    } catch {
      throw new DriveError('Google Drive tidak terjangkau. Dicoba lagi nanti.');
    }
    if (res.ok) return res;
    if (res.status === 401) {
      sessionStorage.removeItem(KEY);
      if (appGoogle && !renewed) {
        renewed = true;
        if (await fromApp(false, t.key)) continue;
      }
      throw new DriveError('Perlu masuk lagi ke Google.', true);
    }
    const why = await res.text().catch(() => '');
    // Too many requests, or a hiccup: wait, longer each time.
    if (tries < 3 && (res.status === 429 || res.status >= 500 || (res.status === 403 && /rateLimit|userRateLimit/i.test(why)))) {
      await new Promise((r) => setTimeout(r, 2 ** tries * 700 + Math.random() * 300));
      continue;
    }
    if (/storageQuotaExceeded/.test(why)) throw new DriveError('Google Drive kamu penuh.');
    if (/insufficient.*scope|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(why)) {
      sessionStorage.removeItem(KEY);
      throw new DriveError('Izin ke Google Drive belum dicentang. Masuk lagi dan centang izinnya.', true);
    }
    if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) throw new DriveError('Google Drive API belum dinyalakan untuk Kinotura.');
    throw new DriveError(`Google Drive menolak permintaan (${res.status}).`, false, true);
  }
}

interface DriveFile {
  id: string;
  md5Checksum?: string;
  createdTime?: string;
  appProperties?: Record<string, string>;
}
const toRemote = (f: DriveFile, script = f.appProperties?.script ?? ''): RemoteFile => ({ fileId: f.id, script, sum: f.md5Checksum ?? '', created: f.createdTime ?? '' });

async function find(q: string): Promise<DriveFile[]> {
  const out: DriveFile[] = [];
  let page = '';
  do {
    const res = (await (await call(`${API}?${new URLSearchParams({ q, fields: `nextPageToken,files(${FIELDS})`, pageSize: '200', spaces: 'drive', ...(page ? { pageToken: page } : {}) })}`)).json()) as { files?: DriveFile[]; nextPageToken?: string };
    out.push(...(res.files ?? []));
    page = res.nextPageToken ?? '';
  } while (page);
  return out;
}

export function driveStore(): RemoteStore {
  let folder: Promise<string> | undefined;
  const place = () =>
    (folder ??= (async () => {
      const had = (await find(`mimeType='${FOLDER}' and trashed=false and appProperties has { key='kinotura' and value='folder' }`)).sort((a, b) => (a.createdTime ?? '').localeCompare(b.createdTime ?? ''))[0];
      if (had) return had.id;
      const res = await call(`${API}?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Kinotura', mimeType: FOLDER, appProperties: { kinotura: 'folder' } }) });
      return ((await res.json()) as DriveFile).id;
    })().catch((e) => {
      folder = undefined;
      throw e;
    }));

  /** Metadata and contents together; above 5 MB Google wants them one after the other. */
  const put = async (method: 'POST' | 'PATCH', id: string, meta: object, text: string): Promise<DriveFile> => {
    const body = new Blob([text], { type: 'application/octet-stream' });
    const url = `${UPLOAD}${id ? `/${id}` : ''}`;
    if (body.size < 4_500_000) {
      const mark = `kinotura${crypto.randomUUID().replace(/-/g, '')}`;
      const all = new Blob([`--${mark}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${mark}\r\nContent-Type: application/octet-stream\r\n\r\n`, body, `\r\n--${mark}--`]);
      return (await (await call(`${url}?uploadType=multipart&fields=${FIELDS}`, { method, headers: { 'Content-Type': `multipart/related; boundary=${mark}` }, body: all })).json()) as DriveFile;
    }
    const start = await call(`${url}?uploadType=resumable&fields=${FIELDS}`, { method, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/octet-stream' }, body: JSON.stringify(meta) });
    // Browsers only see the headers that Google lets them: without the address, its upload id says the same.
    const at = start.headers.get('X-GUploader-UploadID');
    const to = start.headers.get('Location') ?? (at && `${url}?uploadType=resumable&fields=${FIELDS}&upload_id=${encodeURIComponent(at)}`);
    if (!to?.startsWith('https://www.googleapis.com/')) throw new DriveError('Google Drive tidak menerima file sebesar ini.', false, true);
    return (await (await call(to, { method: 'PUT', body })).json()) as DriveFile;
  };

  return {
    async list() {
      return (await find(`trashed=false and mimeType!='${FOLDER}' and appProperties has { key='kinotura' and value='script' }`)).map((f) => toRemote(f)).filter((f) => f.script);
    },
    read: async (id) => (await call(`${API}/${encodeURIComponent(id)}?alt=media`)).text(),
    async create(script, name, text) {
      return toRemote(await put('POST', '', { name, parents: [await place()], appProperties: { kinotura: 'script', script } }, text), script);
    },
    async replace(id, sum, name, text) {
      // Drive cannot be asked to replace only an unchanged file, so look right before. Two devices sending within the
      // same instant can still cross; the loser sees another sum at its next round and both versions are compared then.
      const now = (await (await call(`${API}/${encodeURIComponent(id)}?fields=${FIELDS}`)).json()) as DriveFile;
      if ((now.md5Checksum ?? '') !== sum) return null;
      return toRemote(await put('PATCH', encodeURIComponent(id), { name }, text), now.appProperties?.script);
    },
    async remove(id) {
      // Into Drive's bin, where the writer can still get it for 30 days.
      await call(`${API}/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
    },
  };
}
