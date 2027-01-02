// Drives the real Android app on an emulator: first start without internet, typing, opening a file from the phone and
// saving back into it, a PDF, sharing, Back, and the text after Android has thrown the app out.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { _android } = createRequire(import.meta.url)('playwright');

const PKG = 'app.kinotura.uji';
const OUT = 'hasil-uji';
mkdirSync(OUT, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const sh = (c) => adb('shell', c).trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (c, name, more = '') => {
  if (!c) bad++;
  console.log(c ? 'OK   ' : 'GAGAL', name, more);
};
const shot = (n) => writeFileSync(`${OUT}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
const screen = () => {
  sh('uiautomator dump /sdcard/ui.xml >/dev/null 2>&1');
  return sh('cat /sdcard/ui.xml');
};
/** Tap something of Android's own, by what it says. */
async function tap(re, tries = 12) {
  for (let i = 0; i < tries; i++) {
    for (const n of screen().matchAll(/<node [^>]*>/g)) {
      const t = `${/ text="([^"]*)"/.exec(n[0])?.[1]}|${/content-desc="([^"]*)"/.exec(n[0])?.[1]}`;
      const b = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(n[0]);
      if (b && re.test(t)) {
        sh(`input tap ${(+b[1] + +b[3]) >> 1} ${(+b[2] + +b[4]) >> 1}`);
        await wait(900);
        return true;
      }
    }
    await wait(700);
  }
  return false;
}

const FDX = '<?xml version="1.0" encoding="UTF-8" standalone="no" ?><FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Scene Heading"><Text>INT. RUMAH - MALAM</Text></Paragraph><Paragraph Type="Action"><Text>Hujan deras.</Text></Paragraph></Content></FinalDraft>';
writeFileSync('uji-hp.fdx', FDX);
// Shared storage comes up some time after the phone says it has started.
for (let i = 0; ; i++) {
  try {
    sh('mkdir -p /sdcard/Download');
    adb('push', 'uji-hp.fdx', '/sdcard/Download/uji-hp.fdx');
    break;
  } catch (e) {
    if (i > 20) throw e;
    await wait(3000);
  }
}
sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/uji-hp.fdx');
adb('install', '-r', 'android/app/build/outputs/apk/debug/app-debug.apk');
// The emulator's own launcher sometimes hangs, and its message would cover Kinotura. Ours is looked for in the log at the end.
sh('settings put global hide_error_dialogs 1');
sh('svc wifi disable; svc data disable');
await wait(4000);

let [device] = await _android.devices();
const launch = async () => {
  sh(`am start -W -n ${PKG}/app.kinotura.MainActivity`);
  // Playwright may still hold the page of the app as it was before: then start over with a new connection.
  let page;
  for (let i = 0; !page; i++) {
    try {
      const view = await device.webView({ pkg: PKG }, { timeout: 30_000 });
      const at = await view.page();
      await at.waitForSelector('.script p', { timeout: 30_000 });
      page = at;
    } catch (e) {
      if (i > 3) throw e;
      console.log('     sambungan ulang:', String(e).split('\n')[0].slice(0, 120));
      await device.close().catch(() => {});
      await wait(2000);
      [device] = await _android.devices();
    }
  }
  await wait(1200);
  if (await page.evaluate(() => !!document.querySelector('#dlg-welcome[open]'))) {
    shot('0-sambutan');
    await page.evaluate(() => document.querySelector('#welcome-go').click());
    await wait(600);
  }
  return page;
};
const front = () => sh('dumpsys activity activities | grep -m1 -E "mResumedActivity|topResumedActivity"');
let p = await launch();
ok(true, 'terbuka pertama kali tanpa internet', await p.evaluate(() => navigator.userAgent.replace(/.*Chrome/, 'Chrome')));
shot('1-awal');
const edge = await p.evaluate(() => ({ h: innerHeight, w: innerWidth, top: document.querySelector('header, .topbar, #title')?.getBoundingClientRect().top }));
ok(edge.h > 400 && edge.w > 300, 'ukuran halaman', JSON.stringify(edge));

// typing with the real keyboard path
await p.evaluate(() => {
  const q = [...document.querySelectorAll('.script p')].pop();
  const r = document.createRange();
  r.selectNodeContents(q);
  r.collapse(false);
  document.querySelector('.script').focus();
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
});
// A finger on the line, so that Android itself brings the keyboard up.
const spot = await p.evaluate(() => {
  const r = [...document.querySelectorAll('.script p')].filter((x) => x.getBoundingClientRect().top > 120 && x.getBoundingClientRect().bottom < innerHeight - 150).pop().getBoundingClientRect();
  return { x: (r.left + 40) * devicePixelRatio, y: (r.top + r.height / 2) * devicePixelRatio };
});
const bar = Number(/statusBars[^\[]*\[0,0\]\[\d+,(\d+)\]/.exec(sh('dumpsys window | grep -m1 -E "type=statusBars.*frame="'))?.[1] ?? 0);
sh(`input tap ${Math.round(spot.x)} ${Math.round(spot.y + bar)}`);
await wait(2500);
shot('1b-keyboard');
ok(/mInputShown=true/.test(sh('dumpsys input_method | grep mInputShown')), 'keyboard muncul saat baris disentuh');
sh('input text KataDariKeyboard');
await wait(1800);
ok((await p.textContent('.script')).includes('KataDariKeyboard'), 'mengetik lewat keyboard Android');

// a file of the phone
await p.evaluate(() => document.querySelector('[data-action="open"]').click());
await wait(1500);
shot('2-pilih');
if (!(await tap(/^uji-hp\.fdx\|/, 4))) {
  await tap(/Show roots|Tampilkan root/i, 3);
  await tap(/^Downloads?\|/, 4);
  await tap(/uji-hp\.fdx/, 6);
}
await wait(2500);
ok((await p.textContent('.script')).includes('Hujan deras.'), 'membuka .fdx dari HP');
await p.evaluate(() => {
  const q = document.querySelectorAll('.script p')[1];
  const r = document.createRange();
  r.selectNodeContents(q);
  r.collapse(false);
  document.querySelector('.script').focus();
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
  document.execCommand('insertText', false, ' Angin kencang.');
});
await wait(1200);
const exportAs = (type) =>
  p.evaluate((t) => {
    document.querySelector('#ex-more').click();
    const r = document.querySelector(`input[name="ex-type"][value="${t}"]`);
    r.checked = true;
    r.dispatchEvent(new Event('change', { bubbles: true }));
    if (document.querySelector('#wm-on').checked) document.querySelector('#wm-on').click();
    document.querySelector('#ex-go').click();
  }, type);
await exportAs('fdx');
await wait(2500);
ok(sh('cat /sdcard/Download/uji-hp.fdx').includes('Angin kencang.'), 'menyimpan kembali ke file yang sama');

await exportAs('pdf');
await p.waitForSelector('[data-choice="save"]', { timeout: 30_000 });
shot('3-simpan-atau-bagikan');
await p.click('[data-choice="save"]');
await wait(2000);
ok(await tap(/^(SAVE|Save|SIMPAN|Simpan)\|/), 'dialog simpan milik Android');
await wait(2500);
const pdf = sh('ls -la /sdcard/Download /sdcard/Documents 2>/dev/null | grep -i "\\.pdf"');
ok(/uji-hp.*\.pdf/.test(pdf) && Number(pdf.split(/\s+/)[4]) > 2000, 'PDF tersimpan di HP', pdf);

await exportAs('pdf');
await p.waitForSelector('[data-choice="share"]', { timeout: 30_000 });
await p.click('[data-choice="share"]');
await wait(3000);
shot('4-bagikan');
ok(!front().includes(PKG), 'lembar bagikan milik Android muncul', front());
sh('input keyevent 4');
await wait(1500);

// Back closes what is on top, then leaves without closing the app
await p.evaluate(() => document.querySelector('[data-action="library"]').click());
await wait(800);
sh('input keyevent 4');
await wait(1000);
ok(!(await p.evaluate(() => !!document.querySelector('dialog[open]'))) && front().includes(PKG), 'tombol Kembali menutup dialog, bukan aplikasi');
const voices = await p.evaluate(() => typeof speechSynthesis === 'object' && Array.isArray(speechSynthesis.getVoices()));
ok(voices, 'pembaca suara tersedia');

// Google Drive: this emulator has no Google account and this test build is not known to Google, so only the way there is tried
sh('svc wifi enable; svc data enable');
await wait(6000);
const google = (ask) =>
  p.evaluate(
    (ask) =>
      new Promise((done) => {
        const was = window.__kinotura;
        window.__kinotura = (cb, v) => (cb === 'uji' ? done(v) : was(cb, v));
        window.KinoturaNative.google('uji', ask, '');
        setTimeout(() => done({ error: 'tidak dijawab' }), 25_000);
      }),
    ask,
  );
ok(await p.evaluate(() => !document.querySelector('#drive').hidden || typeof window.KinoturaNative.google === 'function'), 'Google Drive ditawarkan di aplikasi Android');
const quiet = await google(false);
ok(!!quiet.error && quiet.error !== 'tidak dijawab' && front().includes(PKG), 'belum masuk: dijawab, tidak ada yang muncul', JSON.stringify(quiet));
const asking = google(true);
await wait(6000);
shot('5-google');
console.log('     jendela Google:', front());
for (let i = 0; i < 4 && !front().includes(PKG); i++) {
  sh('input keyevent 4');
  await wait(1500);
}
const asked = await asking;
ok(!!asked.error && asked.error !== 'tidak dijawab' && front().includes(PKG), 'jendela Google ditutup: kembali ke Kinotura', JSON.stringify(asked));

await wait(1500);
sh(`am force-stop ${PKG}`);
for (let i = 0; i < 20 && device.webViews().length; i++) await wait(500);
p = await launch();
ok((await p.textContent('.script')).includes('Angin kencang.'), 'sesudah dimatikan paksa, naskah terakhir kembali');
shot('5-kembali');
sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1');
await wait(2500);
ok((await p.evaluate(() => innerWidth > innerHeight)) && (await p.textContent('.script')).includes('Angin kencang.'), 'diputar mendatar');
shot('6-mendatar');
const log = sh(`logcat -d -s AndroidRuntime:E | tail -20`);
ok(!log.includes(PKG), 'aplikasi tidak pernah mogok', log.slice(0, 300));
const hung = sh(`logcat -d | grep "ANR in ${PKG}" | head -3 || true`);
ok(!hung, 'aplikasi tidak pernah macet', hung);
console.log(bad ? `${bad} GAGAL` : 'SEMUA LOLOS');
process.exit(bad ? 1 : 0);
