// "Google Drive" in Naskah saya: connecting, and keeping the scripts the same in the background.

import { confirmDialog } from './ask';
import { clientId, DriveError, driveStore, haveKey, loadGoogle, signedIn, signIn, signOut } from './drive';
import { icon } from './icons';
import { appGoogle, inAndroidApp, inWindowsApp } from './native';
import { syncAll, type LocalStore } from './model/sync';
import { esc } from './ui';

const ON = 'kinotura:drive';
const GONE = 'kinotura:drive-gone';

export interface DriveHost extends Omit<LocalStore, 'gone'> {
  /** Everything typed is stored. */
  flush(): Promise<unknown>;
  /** Scripts came in or changed. */
  changed(): void;
  time(t: number): string;
  say(m: string, ms?: number): void;
}

/** Google does not allow its web sign-in inside an app: there the app itself has to do it. */
export const driveOffered = (): boolean => !!appGoogle || (!!clientId() && !inAndroidApp && !inWindowsApp);
export const driveOn = (): boolean => driveOffered() && localStorage.getItem(ON) === '1';
const readGone = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(GONE) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
/** Deleted on this device: do not fetch it again from Drive. */
export const driveForget = (id: string): void => localStorage.setItem(GONE, JSON.stringify([...new Set([...readGone(), id])].slice(-500)));

export function initDrive(root: HTMLElement, host: DriveHost): { soon(): void; now(): Promise<void>; render(): void } {
  let running: Promise<void> | null = null;
  let timer: number | undefined;
  let last = 0;
  let trouble = '';
  let needSignIn = false;
  /** "Hubungkan" was tapped: say what happens, and only now fetch Google's script. 'ready' = its window can open at once. */
  let asking: '' | 'loading' | 'ready' = '';
  let lost: string[] = [];
  let failed: { title: string; why: string }[] = [];

  const render = () => {
    root.hidden = !driveOffered();
    if (root.hidden) return;
    const on = driveOn();
    const sign = on && (needSignIn || (!appGoogle && !signedIn()));
    const state = asking ? 'Jendela Google akan terbuka. Pilih akunmu, lalu izinkan Kinotura menyimpan file yang dibuatnya sendiri. Naskah dan catatanmu disalin ke folder Kinotura di Drive-mu.' : !on ? 'Naskah kamu sama di semua perangkat, lewat Google Drive milikmu sendiri. Kinotura hanya bisa membuka file yang dibuatnya.' : running ? 'Menyinkronkan…' : sign && appGoogle ? 'Masuk lagi ke Google supaya naskah bisa disamakan. Naskah tetap tersimpan di perangkat ini.' : sign ? 'Google meminta masuk lagi kira-kira setiap satu jam. Naskah tetap tersimpan di perangkat ini.' : trouble || (last ? `Tersinkron ${host.time(last)}` : 'Terhubung');
    root.innerHTML = `<div class="dv" data-state="${!on ? 'off' : running ? 'busy' : sign || trouble ? 'warn' : 'ok'}"><span class="bk-ic">${icon('cloud')}</span><span class="bk-t"><b>Google Drive</b><small role="status">${esc(state)}</small>${lost.length ? `<small>Dihapus di Drive, tetap ada di sini: ${esc(lost.slice(0, 3).join(', '))}${lost.length > 3 ? ` dan ${lost.length - 3} lainnya` : ''}</small>` : ''}${on && failed.length ? `<small class="dv-bad">Belum tersinkron: ${esc(failed[0].title)}${failed.length > 1 ? ` dan ${failed.length - 1} lainnya` : ''}. ${esc(failed[0].why)}</small>` : ''}</span></div>
      <div class="st-acts">${asking ? `<button type="button" class="pill" data-dv="go" ${asking === 'ready' ? '' : 'disabled'}>Lanjut ke Google</button><button type="button" class="pill" data-dv="cancel">Batal</button>` : !on ? '<button type="button" class="pill" data-dv="connect">Hubungkan</button>' : `${sign ? '<button type="button" class="pill" data-dv="signin">Masuk lagi</button>' : `<button type="button" class="pill" data-dv="now" ${running ? 'disabled' : ''}>Sinkronkan sekarang</button>`}<button type="button" class="pill" data-dv="off">Putuskan</button>`}</div>`;
  };

  const run = async (): Promise<void> => {
    window.clearTimeout(timer);
    if (!driveOn() || !(signedIn() || appGoogle)) return render();
    running ??= (async () => {
      render();
      try {
        if (!(await haveKey())) throw new DriveError('Perlu masuk lagi ke Google.', true);
        for (let round = 0; round < 4; round++) {
          await host.flush();
          const r = await syncAll({ ...host, gone: () => new Set(readGone()) }, driveStore());
          lost = r.lost;
          failed = r.failed;
          if (r.down || r.both.length) host.changed();
          for (const b of r.both) host.say(`“${b.title}” diubah di dua tempat. Versi dari ${b.from} disimpan di Riwayat versi.`, 8000);
          if (!r.again) break;
        }
        last = Date.now();
        trouble = '';
        needSignIn = false;
      } catch (e) {
        needSignIn = e instanceof DriveError && e.signIn;
        trouble = e instanceof DriveError ? e.message : `Sinkronisasi gagal: ${(e as Error).message}`;
      } finally {
        running = null;
        render();
      }
    })();
    return running;
  };
  const soon = () => {
    if (!driveOn() || !(signedIn() || appGoogle)) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void run(), 12_000);
  };

  root.addEventListener('click', async (e) => {
    const what = (e.target as HTMLElement).closest<HTMLElement>('[data-dv]')?.dataset.dv;
    if (!what) return;
    if (what === 'connect') {
      asking = 'loading';
      render();
      await (appGoogle ? Promise.resolve() : loadGoogle()).then(
        () => asking && (asking = 'ready'),
        (err: Error) => {
          asking = '';
          host.say(err.message, 6000);
        },
      );
      render();
      root.querySelector<HTMLElement>('[data-dv="go"]')?.focus();
      return;
    }
    if (what === 'cancel') {
      asking = '';
      return render();
    }
    if (what === 'go' || what === 'signin') {
      try {
        await signIn();
        asking = '';
        localStorage.setItem(ON, '1');
        needSignIn = false;
        await run();
        if (!trouble) host.say('Google Drive terhubung. Naskah disinkronkan selama Kinotura terbuka.', 5000);
      } catch (err) {
        host.say((err as Error).message, 6000);
      }
      asking = '';
      return render();
    }
    if (what === 'now') return void run();
    if (what === 'off' && (await confirmDialog({ title: 'Putuskan Google Drive?', message: 'Naskah di perangkat ini dan file di Google Drive tidak dihapus. Perubahan berikutnya tidak lagi disamakan. Perangkat lain tetap terhubung.', ok: 'Putuskan' }))) {
      localStorage.removeItem(ON);
      signOut();
      last = 0;
      lost = [];
      failed = [];
      trouble = '';
      render();
    }
  });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void run());
  window.addEventListener('online', () => void run());

  render();
  return {
    soon,
    now: run,
    render() {
      // The window must open within the tap itself: have Google's script ready before. Never for who did not connect.
      if (driveOn() && !appGoogle) void loadGoogle().catch(() => undefined);
      render();
    },
  };
}
