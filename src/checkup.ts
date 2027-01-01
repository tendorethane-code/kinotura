// The full list of Cek kesehatan naskah: every issue by group, with its fix. The Dokumen panel shows the first few.

import { applyFix } from './editor/fixes';
import { cursorParagraph } from './editor/view';
import { GROUPS, checkScript, type HealthIssue } from './health';
import { icon } from './icons';
import { orNone } from './model/marks';
import { hangingLines, linesOnLastPage, type Hanging } from './model/shorten';
import { paragraphText } from './model/types';
import { buildReport } from './reports';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { esc } from './ui';

/** Rows shown per group before "Tampilkan semua". */
const FEW = 12;

/** Everything found in the script as it is now. */
export function issuesOf(host: AppHost, all = false): HealthIssue[] {
  const view = host.view();
  const layout = host.layout();
  if (!view || !layout) return [];
  const ps = host.paragraphs();
  return checkScript(ps, buildReport(ps, layout, host.print()).scenes, { ignored: all ? [] : host.script()?.healthOk, cursor: cursorParagraph(view.state).id });
}

/** The end of a paragraph up to its last words. */
const tail = (text: string, words: string): string => {
  const at = text.trimEnd().lastIndexOf(words);
  const before = at < 0 ? '' : text.slice(0, at);
  return before.length > 60 ? `…${before.slice(-60).replace(/^\S*\s/, '')}` : before;
};

export function initCheckup(host: AppHost): Screen {
  let open = new Set<string>();
  let list: HealthIssue[] = [];
  let short: Hanging[] | null = null;
  return makeSheet('checkup', host, (s) => {
    const { body } = s;
    const row = (x: HealthIssue, k: number) => `<li data-k="${k}"><button type="button" class="ck-t" data-do="jump">${esc(x.text)}</button><span class="ck-acts">${x.fix ? `<button type="button" class="pill ck-fix" data-do="fix">${esc(x.fixLabel ?? 'Betulkan')}</button>` : ''}<button type="button" class="pill" data-do="skip">Abaikan</button></span></li>`;
    /** Words that stand alone on a last line: only looked up when asked, because it is a wish, not a mistake. */
    const shorten = (): string => {
      const l = host.layout();
      if (!l) return '';
      const pages = l.pages.length;
      const over = linesOnLastPage(l);
      if (!short) return `<section class="ck ck-short"><h3>Pendekkan naskah</h3><p class="note">${pages} halaman, ${over} baris di halaman terakhir. Kinotura bisa mencari paragraf yang baris terakhirnya hanya berisi satu atau dua kata: sedikit ditulis ulang, satu baris hilang.</p><button type="button" class="pill" data-do="short">Cari kata yang menggantung</button></section>`;
      const ps = host.paragraphs();
      short = hangingLines(ps, l);
      const few = open.has('short') ? short : short.slice(0, FEW);
      const enough = pages > 1 && short.length >= over;
      return `<section class="ck ck-short"><h3>Pendekkan naskah <small>${short.length}</small></h3><p class="note">${short.length ? `Paling banyak ${short.length} baris bisa hilang. ${enough ? `Dengan ${over} baris lebih sedikit, naskah ini menjadi ${pages - 1} halaman.` : ''}` : 'Tidak ada kata yang menggantung sendirian.'}</p>${few.length ? `<ul>${few.map((x) => `<li data-para="${x.para}"><button type="button" class="ck-t" data-do="short-jump">${esc(tail(paragraphText(ps[x.para]), x.words))}<mark>${esc(x.words)}</mark></button></li>`).join('')}</ul>` : ''}${short.length > few.length ? `<button type="button" class="beat-add" data-more="short">Tampilkan ${short.length - few.length} lagi</button>` : ''}</section>`;
    };
    const render = () => {
      list = issuesOf(host);
      const skipped = host.script()?.healthOk?.length ?? 0;
      const groups = Object.entries(GROUPS).map(([id, label]) => ({ id, label, items: list.map((x, k) => ({ x, k })).filter(({ x }) => x.group === id) }));
      body.innerHTML = `${
        list.length
          ? `<p class="ck-intro">${icon('find')}<span><b>${list.length} hal perlu dicek.</b> Ketuk kalimatnya untuk melihat tempatnya di naskah. Yang memang disengaja bisa diabaikan.</span></p>`
          : `<div class="st-start"><h3>Tidak ada masalah yang terdeteksi</h3><p class="note">Yang diperiksa: nama tokoh dan lokasi yang mirip, waktu dan INT./EXT. yang tidak seragam, format elemen, dialog tanpa nama, dan scene yang terlalu panjang.</p></div>`
      }${groups
        .filter((g) => g.items.length)
        .map((g) => {
          const shown = open.has(g.id) ? g.items : g.items.slice(0, FEW);
          return `<section class="ck"><h3>${g.label} <small>${g.items.length}</small></h3><ul>${shown.map(({ x, k }) => row(x, k)).join('')}</ul>${g.items.length > shown.length ? `<button type="button" class="beat-add" data-more="${g.id}">Tampilkan ${g.items.length - shown.length} lagi</button>` : ''}</section>`;
        })
        .join('')}${shorten()}${skipped ? `<button type="button" class="linkish" data-do="unskip">Periksa lagi ${skipped} yang diabaikan</button>` : ''}`;
    };
    body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.more) {
        open.add(b.dataset.more);
        return s.draw();
      }
      if (b.dataset.do === 'short') {
        short = [];
        return s.draw();
      }
      if (b.dataset.do === 'short-jump') {
        s.close();
        return host.jump(Number(b.closest<HTMLElement>('li')!.dataset.para));
      }
      if (b.dataset.do === 'unskip') {
        host.patch({ healthOk: undefined });
        return s.draw();
      }
      const x = list[Number(b.closest('li')?.dataset.k ?? -1)];
      if (!x) return;
      if (b.dataset.do === 'jump') {
        s.close();
        return host.jump(x.para);
      }
      if (b.dataset.do === 'skip') {
        host.patch({ healthOk: orNone([...(host.script()?.healthOk ?? []), x.key]) });
        return s.draw();
      }
      const view = host.view();
      const tr = view && x.fix && applyFix(view.state, x.fix);
      if (!tr) return host.say('Bagian ini sudah berubah. Daftarnya diperbarui.'), s.draw();
      view.dispatch(tr);
      s.draw();
      host.say('Dibetulkan. Urungkan membatalkannya.');
    });
    return {
      render,
      onOpen() {
        open = new Set();
        short = null;
      },
    };
  });
}
