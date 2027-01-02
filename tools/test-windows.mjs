// Drives the real Windows app: start, typing, a file from Explorer saved back into itself, a second start that hands its
// file to the first window, closing right after a word, and the text after that.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const EXE = resolve('windows/bin/Debug/net48/Kinotura.exe');
mkdirSync('hasil-uji', { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (c, name, more = '') => {
  if (!c) bad++;
  console.log(c ? 'OK   ' : 'GAGAL', name, more);
};
const fdx = (t) => `<?xml version="1.0" encoding="UTF-8" standalone="no" ?><FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Scene Heading"><Text>INT. RUMAH - MALAM</Text></Paragraph><Paragraph Type="Action"><Text>${t}</Text></Paragraph></Content></FinalDraft>`;
const one = resolve('uji satu é.fdx');
const two = resolve('uji dua.fdx');
writeFileSync(one, fdx('Hujan deras.'));
writeFileSync(two, fdx('Naskah kedua.'));
// A stand-in for Google's sign-in. It checks what Google checks, and first knocks with a wrong answer.
const google = { deny: false, dead: false, challenge: '', posts: [], knock: 0 };
createServer(async (q, r) => {
  const u = new URL(q.url, 'http://127.0.0.1:4190');
  if (u.pathname === '/auth') {
    const g = (k) => u.searchParams.get(k);
    google.challenge = g('code_challenge');
    google.good = g('scope') === 'https://www.googleapis.com/auth/drive.file' && g('code_challenge_method') === 'S256' && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(g('redirect_uri')) && g('state').length > 30;
    google.knock = (await fetch(`${g('redirect_uri')}?code=palsu&state=salah`)).status;
    await fetch(`${g('redirect_uri')}favicon.ico`);
    r.writeHead(302, { location: `${g('redirect_uri')}?${google.deny ? 'error=access_denied' : 'code=kode%2F1'}&state=${g('state')}` });
    return r.end();
  }
  let body = '';
  for await (const c of q) body += c;
  const f = new URLSearchParams(body);
  google.posts.push(f.get('grant_type'));
  const fine = f.get('grant_type') === 'refresh_token' ? f.get('refresh_token') === 'tahan-lama-1' && !google.dead : f.get('code') === 'kode/1' && createHash('sha256').update(f.get('code_verifier')).digest('base64url') === google.challenge;
  r.writeHead(fine ? 200 : 400, { 'content-type': 'application/json' });
  r.end(JSON.stringify(fine ? { access_token: `kunci-${google.posts.length}`, expires_in: 3599, scope: 'https://www.googleapis.com/auth/drive.file', ...(f.get('code') ? { refresh_token: 'tahan-lama-1' } : {}) } : { error: 'invalid_grant' }));
}).listen(4190, '127.0.0.1');
const env = { ...process.env, KINOTURA_GOOGLE: 'http://127.0.0.1:4190', KINOTURA_HOME: 'http://localhost:4180/kinotura/', KINOTURA_ARGS: '--remote-debugging-port=9333' };
const start = async (...files) => {
  const app = spawn(EXE, files, { env });
  const gone = new Promise((r) => app.on('exit', r));
  let browser;
  for (let i = 0; i < 60 && !browser; i++) browser = await chromium.connectOverCDP('http://localhost:9333').catch(() => wait(1000));
  // The port answers before the window has its page.
  let page;
  for (let i = 0; i < 60 && !page; i++) page = browser.contexts()[0]?.pages()[0] ?? (await wait(500));
  await page.waitForSelector('.script p', { timeout: 60_000 });
  await wait(1500);
  await page.evaluate(() => document.querySelector('#dlg-welcome[open]')?.close());
  return { app, gone, browser, page };
};
const text = (p) => p.textContent('.script');
/** At the end of the second paragraph, with real key events; the text must be there before anything is concluded from it. */
const type = async (p, t) => {
  await p.locator('.script p').nth(1).click();
  await p.keyboard.press('End');
  await p.keyboard.type(t, { delay: 15 });
  ok((await text(p)).includes(t.trim()), `mengetik "${t.trim()}"`);
};

let w = await start(one);
await wait(1500);
ok((await text(w.page)).includes('Hujan deras.'), 'membuka file dari Explorer');
await type(w.page, ' Angin kencang.');
await wait(1000);
await w.page.evaluate(() => {
  document.querySelector('#ex-more').click();
  const r = document.querySelector('input[name="ex-type"][value="fdx"]');
  r.checked = true;
  r.dispatchEvent(new Event('change', { bubbles: true }));
  document.querySelector('#ex-go').click();
});
await wait(2500);
ok(readFileSync(one, 'utf8').includes('Angin kencang.'), 'menyimpan kembali ke file yang sama', await w.page.textContent('#toast'));
await w.page.screenshot({ path: 'hasil-uji/windows.png' });
const second = spawn(EXE, [two], { env });
const code = await Promise.race([new Promise((r) => second.on('exit', r)), wait(15_000).then(() => 'masih jalan')]);
await wait(2500);
ok(code === 0 && (await text(w.page)).includes('Naskah kedua.'), 'dibuka lagi: jendela yang sama menerima file kedua', String(code));
// the last word, and at once the window is closed
await type(w.page, ' Kata terakhir.');
spawn('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${w.app.pid}).CloseMainWindow()`]);
ok((await Promise.race([w.gone, wait(12_000).then(() => 'masih terbuka')])) === 0, 'menutup jendela');
await wait(1500);
w = await start();
ok((await text(w.page)).includes('Kata terakhir.'), 'kata yang diketik sesaat sebelum ditutup tidak hilang');

// Google Drive: sign-in through the browser, the lasting permission kept encrypted, new keys without asking
const DAT = `${process.env.LOCALAPPDATA}/Kinotura/google.dat`;
/** Ask the app the way src/native.ts does, without the page's own queue. */
const ask = (what) =>
  w.page.evaluate(
    (what) =>
      new Promise((done) => {
        const host = window.chrome.webview;
        const hear = (e) => e.data?.google && (host.removeEventListener('message', hear), done(e.data.google));
        host.addEventListener('message', hear);
        host.postMessage(`google:${what}`);
        setTimeout(() => done({ error: 'tidak dijawab' }), 20_000);
      }),
    what,
  );
ok(await w.page.evaluate(() => window.__kinoturaGoogle === true && !document.querySelector('#drive').hidden), 'Google Drive ditawarkan di aplikasi Windows');
ok((await ask('quiet')).error === 'needs', 'belum masuk: tidak membuka apa pun');
google.deny = true;
ok((await ask('ask')).error === 'denied', 'izin ditolak di browser');
google.deny = false;
let a = await ask('ask');
ok(/^kunci-/.test(a.key) && a.seconds === 3599 && google.good && google.knock === 404, 'masuk lewat browser, jawaban palsu diabaikan', JSON.stringify({ ...a, knock: google.knock, good: google.good }));
ok(existsSync(DAT) && !readFileSync(DAT).includes('tahan-lama'), 'izinnya tersimpan terenkripsi');
a = await ask('quiet');
ok(/^kunci-/.test(a.key) && google.posts.at(-1) === 'refresh_token', 'kunci baru tanpa bertanya');
w.app.kill();
await w.gone;
await wait(1500);
w = await start();
ok(/^kunci-/.test((await ask('quiet')).key), 'sesudah dibuka ulang tetap masuk');
google.dead = true;
ok((await ask('quiet')).error === 'needs' && !existsSync(DAT), 'izin dicabut di Google: diminta masuk lagi');
google.dead = false;
await ask('ask');
await w.page.evaluate(() => window.chrome.webview.postMessage('google:forget'));
await wait(600);
ok(!existsSync(DAT), 'diputus: izinnya dihapus dari komputer');
w.app.kill();
console.log(bad ? `${bad} GAGAL` : 'SEMUA LOLOS');
process.exit(bad ? 1 : 0);
