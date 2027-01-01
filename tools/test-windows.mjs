// Drives the real Windows app: start, typing, a file from Explorer saved back into itself, a second start that hands its
// file to the first window, closing right after a word, and the text after that.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
const env = { ...process.env, KINOTURA_HOME: 'http://localhost:4180/kinotura/', KINOTURA_ARGS: '--remote-debugging-port=9333' };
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
w.app.kill();
console.log(bad ? `${bad} GAGAL` : 'SEMUA LOLOS');
process.exit(bad ? 1 : 0);
