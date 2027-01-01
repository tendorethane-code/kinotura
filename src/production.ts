// Produksi: what a script needs once people are working from it. This part: scene numbers and pages that stay put,
// omitted scenes, (CONTINUED), and revisions. The other tabs: breakdown, schedule and call sheets.

import { confirmDialog, choiceDialog, promptDialog } from './ask';
import { isAPage, lockNumbers, lockPages, omitScene, omittedText, pagesLocked, restoreScene, setSceneNumber, unlockPages } from './editor/locks';
import { castRows, removeCast, writeCast } from './editor/cast';
import { cursorParagraph } from './editor/view';
import { icon } from './icons';
import { pageName } from './layout/paginate';
import { REVISION_SETS, revisionSet } from './model/revisions';
import { buildStoryMap, type MapScene } from './model/structure';
import { paragraphText, type Paragraph, type PrintSettings, type Production } from './model/types';
import { breakdownTab } from './breakdown';
import { callSheetTab } from './callsheet';
import { castList, sceneRows } from './model/production';
import { toTime, type GiveKind, type ProdCtx, type ProdData, type Tab } from './prodtabs';
import { scheduleTab } from './schedule';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { esc, stepper } from './ui';

export interface ProductionHost extends AppHost {
  setPrint(p: Partial<PrintSettings>): void;
  setRevision(r: { active: boolean; set: number; dates?: Record<string, string> }): void;
  exportRevised(): void;
  /** Make a file of the breakdown, the schedule or a call sheet; true when it was shared or downloaded. */
  giveProduction(kind: GiveKind, d: ProdData, dayId?: string): Promise<boolean>;
}


export function initProduction(host: ProductionHost): Screen & { showOmitted(id: string): void } {
  const today = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  let seeOmitted: (id: string) => void = () => {};

  const screen = makeSheet('production', host, (s) => {
    const { body } = s;
    let scenes: MapScene[] = [];
    let here: MapScene | undefined;
    let pageHere = '';

    const sw = (name: string, on: boolean, label: string, hint: string) =>
      `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''} /> <span>${label} <small>${hint}</small></span></label>`;
    const card = (title: string, html: string) => `<section class="pd-card"><h3>${title}</h3>${html}</section>`;

    // ---------- tabs ----------
    let tab: 'script' | 'breakdown' | 'schedule' | 'sheet' = 'script';
    let shown = '';
    const past: (Production | undefined)[] = [];
    const get = (): ProdData => {
      const script = host.script() ?? { timeline: undefined, production: undefined };
      const ps = host.paragraphs();
      const l = host.layout();
      const rows = l ? sceneRows(script, ps, l, host.print()) : [];
      const prod = script.production ?? {};
      return { prod, rows, ps, cast: castList(prod, rows) };
    };
    const ctx: ProdCtx = {
      host,
      s,
      get,
      set(p, o) {
        past.push(host.script()?.production);
        if (past.length > 60) past.shift();
        host.patch({ production: p });
        if (o?.quiet) s.drawSoon();
        else s.draw();
      },
      async give(kind, day) {
        s.pending.flush();
        return host.giveProduction(kind, get(), day);
      },
      go(to, day) {
        if (day) sheet.show(day);
        openTab(to);
      },
    };
    const sheet = callSheetTab(ctx);
    const tabs: Record<'breakdown' | 'schedule' | 'sheet', Tab> = { breakdown: breakdownTab(ctx), schedule: scheduleTab(ctx), sheet };
    const openTab = (to: typeof tab) => {
      s.pending.flush();
      tab = to;
      s.draw();
      s.scroller.scrollTop = 0;
    };
    const bar = () =>
      `<div class="pd-tabs"><div class="seg" role="tablist">${([['script', 'Naskah'], ['breakdown', 'Breakdown'], ['schedule', 'Jadwal'], ['sheet', 'Call sheet']] as const).map(([v, t]) => `<button type="button" role="tab" data-ptab="${v}" aria-selected="${v === tab}">${t}</button>`).join('')}</div>${tab !== 'script' && past.length ? `<button type="button" class="ib" data-undo aria-label="Urungkan perubahan terakhir di Produksi" title="Urungkan">${icon('undo')}</button>` : ''}</div>`;
    const write = (key: string, value: string) => {
      if (tab === 'script') return;
      const next = tabs[tab].field?.(key, value, get());
      if (next) ctx.set(next, { quiet: true });
    };
    body.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      const key = t.dataset.f;
      // Numbers and times are complete only when the field is left.
      if (key && !/^(no:|call$|wrap$|sunrise$|sunset$|dept:|people\.)/.test(key)) s.pending.schedule(key, () => write(key, t.value));
    });

    const render = () => {
      const view = host.view();
      const l = host.layout();
      if (!view || !l) return;
      if (host.script()?.title !== shown) {
        // Another script: nothing of the one before it may come back with Undo.
        past.length = 0;
        shown = host.script()?.title ?? '';
        Object.values(tabs).forEach((t) => t.reset?.());
      }
      if (tab !== 'script') {
        body.innerHTML = bar() + tabs[tab].html(get());
        tabs[tab].ready?.();
        return;
      }
      const print = host.print();
      const ps = host.paragraphs();
      const at = cursorParagraph(view.state).index;
      scenes = buildStoryMap(undefined, ps, l, print).scenes;
      here = [...scenes].reverse().find((x) => x.para <= at);
      const pageAt = l.pages.findIndex((p) => p.lines.some((x) => x && x.para === at));
      pageHere = pageAt < 0 ? '' : pageName(l, pageAt);
      const locked = pagesLocked(view.state.doc);
      const names = l.pages.map((_, i) => pageName(l, i));
      const extra = names.filter(isAPage);
      const marks = new Set(ps.flatMap((p) => p.pages?.map((m) => m.label) ?? []));
      const loose = extra.filter((n) => !marks.has(n));
      const omitted = ps.filter((p) => p.omitted);
      const cast = castRows(view.state.doc);
      const has = cast.some((x) => x.at !== undefined);
      const wrong = cast.filter((x) => x.now !== x.want).length;
      const rm = host.script()?.revisionMode ?? { active: false, set: 1 };
      const set = revisionSet(rm.set) ?? REVISION_SETS[0];
      const revised = l.pages.flatMap((p, i) => (p.lines.some((x) => x?.revision === rm.set || x?.right?.revision === rm.set) ? [names[i]] : []));
      const where = here ? `Scene ${esc(here.number)}${here.heading ? `, ${esc(here.heading.length > 42 ? `${here.heading.slice(0, 42)}…` : here.heading)}` : ''}` : '';

      body.innerHTML = `${bar()}
        <p class="note pd-intro">Untuk naskah yang sudah dibagikan ke kru: nomor scene dan halaman yang sudah beredar tidak boleh berubah lagi. Untuk naskah yang masih ditulis, biarkan semuanya terbuka.</p>
        ${card(
          'Nomor scene',
          `${sw('numbersLocked', !!print.numbersLocked, 'Kunci nomor scene', print.numbersLocked ? 'Scene baru mendapat huruf, misalnya 12A. Yang lain tidak berubah.' : 'Nomor yang tampil sekarang menjadi tetap. Scene baru nanti menjadi 12A, 12B.')}
           ${sw('sceneNumbers', !!print.sceneNumbers, 'Tampilkan di naskah dan PDF', 'Di margin kiri dan kanan scene heading.')}
           ${here ? `<div class="pd-line"><span>${where}</span><button type="button" class="pill" data-do="number">Ubah nomor</button></div>` : ''}`,
        )}
        ${card(
          'Halaman',
          locked
            ? `<p class="pd-state"><b>${marks.size} halaman terkunci</b>${extra.length ? ` · tambahan: ${esc(extra.slice(0, 12).join(', '))}${extra.length > 12 ? ` dan ${extra.length - 12} lainnya` : ''}` : ''}</p>
               <p class="note">Tulisan yang tidak muat pindah ke halaman tambahan seperti 10A. Halaman lain tetap mulai di kalimat yang sama.</p>
               <div class="st-acts">
                 ${loose.length ? `<button type="button" class="pill" data-do="lock">${icon('lock')} Kunci juga halaman ${esc(loose.length > 3 ? `tambahan (${loose.length})` : loose.join(', '))}</button>` : ''}
                 ${[...marks].some(isAPage) ? '<button type="button" class="pill" data-do="unlock-a">Lepas kunci halaman tambahan</button>' : ''}
                 ${marks.has(pageHere) && pageHere !== names[0] ? `<button type="button" class="pill" data-do="unlock-one">Lepas kunci halaman ${esc(pageHere)}</button>` : ''}
                 <button type="button" class="pill danger" data-do="unlock">Lepas semua kunci</button>
               </div>`
            : `<p class="note">Sesudah dikunci, tiap halaman selalu mulai di kalimat yang sama dengan nomor yang sama. Tambahan tulisan masuk ke halaman 10A, 10B, dan seterusnya.</p>
               <div class="st-acts"><button type="button" class="pill" data-do="lock">${icon('lock')} Kunci ${names.length} halaman</button></div>
               <div class="st-line"><span>Nomor halaman pertama</span>${stepper('pageStart', print.pageStart ?? 1, 'nomor halaman pertama')}</div>`,
        )}
        ${card(
          'Scene yang bersambung',
          `${sw('sceneContinued', !!print.sceneContinued, '(CONTINUED) di batas halaman', locked && !print.sceneContinued ? 'Sebaiknya dinyalakan sebelum halaman dikunci: tulisan tambahannya bisa membuat halaman seperti 10A.' : 'Menambah (CONTINUED) di bawah halaman dan CONTINUED: di atas halaman berikutnya. Jumlah halaman bisa bertambah.')}
           ${print.sceneContinued ? sw('sceneContinuedCount', !!print.sceneContinuedCount, 'Hitung halamannya', 'CONTINUED: (2), (3), dan seterusnya untuk scene yang panjang.') : ''}`,
        )}
        ${card(
          'Scene yang dihapus',
          `<p class="note">Scene yang sudah bernomor tidak boleh hilang begitu saja. Di naskah tertulis OMITTED, nomornya tetap, dan isinya disimpan di sini.</p>
           ${here && !here.omitted ? `<div class="pd-line"><span>${where}</span><button type="button" class="pill" data-do="omit">Ganti dengan OMITTED</button></div>` : ''}
           ${omitted.length ? `<ul class="pd-omitted">${omitted.map((p) => `<li data-id="${esc(p.id)}"><span class="num">${esc(scenes.find((x) => x.id === p.id)?.number ?? '')}</span><span>${esc(omittedText(p.omitted!).toUpperCase() || '(tanpa heading)')}</span><button type="button" class="pill" data-do="see">Lihat</button></li>`).join('')}</ul>` : ''}`,
        )}
        ${card(
          'Daftar pemain per scene',
          `<p class="note">Dipakai sitkom multi-kamera: nama semua tokoh di scene itu ditulis di bawah scene heading. Nama yang kamu tambahkan sendiri, misalnya figuran, tidak dihapus.</p>
           <div class="st-acts">${wrong ? `<button type="button" class="pill" data-do="cast">${has ? `Perbarui ${wrong} scene` : 'Buat di semua scene'}</button>` : ''}${has ? '<button type="button" class="pill danger" data-do="cast-drop">Hapus semua daftar</button>' : ''}</div>${has && !wrong ? '<p class="pd-state">Semua daftar sudah cocok dengan naskah.</p>' : ''}`,
        )}
        ${card(
          'Revisi',
          `${sw('revision', rm.active, 'Mode revisi', `Setiap perubahan ditandai * dan dicatat ke set ${esc(set.label)}.`)}
           <div class="pd-sets" role="radiogroup" aria-label="Set revisi">${REVISION_SETS.map((x) => `<button type="button" role="radio" data-set="${x.id}" aria-checked="${x.id === rm.set}" style="--c:${x.color};--p:${x.paper}"><i></i>${esc(x.label)}</button>`).join('')}</div>
           <div class="pd-line"><span>Tercetak di atas halaman: <b>Revisi ${esc(set.label)}, ${esc(rm.dates?.[rm.set] ?? today())}</b></span><button type="button" class="pill" data-do="date">Ubah tanggal</button></div>
           <p class="pd-state">${revised.length ? `<b>${revised.length} halaman</b> berubah di set ini: ${esc(revised.slice(0, 14).join(', '))}${revised.length > 14 ? '…' : ''}` : 'Belum ada halaman yang berubah di set ini.'}</p>
           ${revised.length ? `<div class="st-acts"><button type="button" class="pill" data-do="export">${icon('pdf')} Ekspor halaman revisi saja</button></div>` : ''}`,
        )}
        <p class="note">Kunci halaman dan isi scene yang dihapus hanya tersimpan di Kinotura dan file Proyek Kinotura. File .fdx membawa nomor scene, tulisan OMITTED, dan tanda revisinya.</p>`;
    };

    // ---------- switches ----------
    body.addEventListener('change', async (e) => {
      const t = e.target as HTMLInputElement;
      const view = host.view();
      if (!view) return;
      const key = t.dataset.f ?? (t.name === 'perDay' ? t.name : undefined);
      if (key) {
        s.pending.cancel(key);
        // Times are tidied where they stand: the screen itself waits until the last field is left.
        if (/^(call|wrap|sunrise|sunset)$|^(dept|people\.\w+):/.test(key)) {
          const tidy = toTime(t.value);
          if (t.value.trim() && !tidy) host.say('Tulis jamnya seperti 06:30.');
          t.value = tidy;
        }
        return write(key, t.value);
      }
      if (t.name === 'pageStart') {
        host.setPrint({ pageStart: Math.min(999, Math.max(1, Number(t.value.replace(/\D/g, '')) || 1)) });
        return s.drawSoon();
      }
      if (t.name === 'revision') {
        const rm = host.script()?.revisionMode ?? { active: false, set: 1 };
        host.setRevision({ ...rm, active: t.checked, dates: { ...rm.dates, ...(t.checked && !rm.dates?.[rm.set] ? { [rm.set]: today() } : {}) } });
        return s.draw();
      }
      if (t.name === 'numbersLocked') {
        if (t.checked) {
          view.dispatch(lockNumbers(view.state, host.print()));
          host.setPrint({ numbersLocked: true, sceneNumbers: true });
        } else if (await confirmDialog({ title: 'Lepas kunci nomor scene?', message: 'Nomor yang ada tidak berubah, tetapi scene baru tidak lagi mendapat huruf. Untuk menomori ulang dari awal, pakai Pengaturan, Nomor scene.', ok: 'Lepas kunci' })) host.setPrint({ numbersLocked: false });
        return s.draw();
      }
      if (t.type === 'checkbox') {
        host.setPrint({ [t.name]: t.checked });
        s.draw();
      }
    });
    body.addEventListener('keydown', (e) => e.key === 'Enter' && !e.isComposing && (e.target as HTMLElement).matches('input') && !(e.target as HTMLInputElement).form && (e.target as HTMLElement).blur());

    const see = async (id: string) => {
      const p = host.paragraphs().find((x) => x.id === id);
      const view = host.view();
      if (!p?.omitted || !view) return;
      const number = scenes.find((x) => x.id === id)?.number ?? '';
      if (!(await showScene(number, p.omitted))) return;
      const tr = restoreScene(view.state, id);
      if (tr) view.dispatch(tr);
      host.say(`Scene ${number} kembali ke naskah.`);
      if (s.root.hidden) return;
      s.draw();
    };
    seeOmitted = (id) => {
      const l = host.layout();
      if (l) scenes = buildStoryMap(undefined, host.paragraphs(), l, host.print()).scenes;
      void see(id);
    };

    body.addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      const view = host.view();
      const l = host.layout();
      if (!b || !view || !l) return;
      if (b.dataset.ptab) return openTab(b.dataset.ptab as typeof tab);
      if ('undo' in b.dataset) {
        s.pending.flush();
        host.patch({ production: past.pop() });
        return s.draw();
      }
      if (tab !== 'script') {
        s.pending.flush();
        if (b.dataset.give) {
          const day = sheet.day();
          b.setAttribute('aria-busy', 'true');
          const ok = await ctx.give(b.dataset.give as GiveKind, day);
          if (b.isConnected) b.removeAttribute('aria-busy');
          if (ok) s.draw();
          return;
        }
        return void tabs[tab].click?.(b, get());
      }
      const rm = host.script()?.revisionMode ?? { active: false, set: 1 };
      if (b.dataset.by) {
        const n = Math.min(999, Math.max(1, (host.print().pageStart ?? 1) + Number(b.dataset.by)));
        host.setPrint({ pageStart: n });
        s.draw();
        return body.querySelector<HTMLElement>(`[data-by="${b.dataset.by}"]`)?.focus({ preventScroll: true });
      }
      if (b.dataset.set) {
        const set = Number(b.dataset.set);
        host.setRevision({ ...rm, set, dates: { ...rm.dates, ...(rm.active && !rm.dates?.[set] ? { [set]: today() } : {}) } });
        s.draw();
        return body.querySelector<HTMLElement>(`[data-set="${set}"]`)?.focus({ preventScroll: true });
      }
      switch (b.dataset.do) {
        case 'lock': {
          const first = !pagesLocked(view.state.doc);
          const pick = !first
            ? 'plain'
            : await choiceDialog({
                title: `Kunci ${l.pages.length} halaman?`,
                message: 'Biasanya dilakukan tepat sebelum naskah dibagikan. Sesudah itu perubahan dicatat sebagai revisi.',
                choices: [
                  ...(rm.active ? [] : [{ id: 'rev', label: 'Kunci dan nyalakan mode revisi', hint: 'Disarankan: kru tahu halaman mana yang berubah', primary: true }]),
                  { id: 'plain', label: rm.active ? 'Kunci halaman' : 'Kunci saja', primary: rm.active },
                ],
              });
          if (!pick) return;
          const tr = lockPages(view.state, l);
          if (tr) view.dispatch(tr);
          if (pick === 'rev') host.setRevision({ ...rm, active: true, dates: { ...rm.dates, [rm.set]: rm.dates?.[rm.set] ?? today() } });
          host.say(first ? `${l.pages.length} halaman dikunci.` : 'Halaman tambahan ikut dikunci.');
          return s.draw();
        }
        case 'unlock':
          if (!(await confirmDialog({ title: 'Lepas semua kunci halaman?', message: 'Semua halaman dinomori ulang dari awal dan halaman seperti 10A hilang. Nomornya tidak cocok lagi dengan naskah yang sudah beredar.', ok: 'Lepas semua', danger: true }))) return;
          return unlock();
        case 'unlock-a':
          return unlock(isAPage);
        case 'unlock-one':
          return unlock((n) => n === pageHere);
        case 'number': {
          if (!here) return;
          const want = (await promptDialog({ title: `Nomor untuk scene ${here.number}`, value: here.number, ok: 'Simpan' }))?.trim().toUpperCase().slice(0, 8);
          if (want === undefined || want === here.number) return;
          if (want && scenes.some((x) => x.number === want)) return host.say(`Nomor ${want} sudah dipakai scene lain.`, 5000);
          const tr = setSceneNumber(view.state, here.id, want);
          if (tr) view.dispatch(tr);
          if (!host.print().sceneNumbers) host.setPrint({ sceneNumbers: true });
          return s.draw();
        }
        case 'omit': {
          if (!here) return;
          const { id, number } = here;
          const tr = omitScene(view.state, id);
          if (tr) view.dispatch(tr);
          host.say(`Scene ${number} diganti OMITTED. Isinya bisa dikembalikan kapan saja.`, 5000);
          return s.draw();
        }
        case 'cast':
        case 'cast-drop': {
          const tr = b.dataset.do === 'cast' ? writeCast(view.state) : removeCast(view.state);
          if (tr) view.dispatch(tr);
          host.say(b.dataset.do === 'cast' ? 'Daftar pemain ditulis di bawah tiap scene heading. Urungkan membatalkannya.' : 'Semua daftar pemain dihapus.', 4500);
          return s.draw();
        }
        case 'see':
          return void see(b.closest<HTMLElement>('[data-id]')!.dataset.id!);
        case 'date': {
          const d = (await promptDialog({ title: `Tanggal revisi ${revisionSet(rm.set)?.label ?? ''}`, value: rm.dates?.[rm.set] ?? today(), ok: 'Simpan' }))?.trim().slice(0, 40);
          if (d) host.setRevision({ ...rm, dates: { ...rm.dates, [rm.set]: d } });
          return s.draw();
        }
        case 'export':
          s.close();
          return host.exportRevised();
      }
    });
    const unlock = (which?: (label: string) => boolean) => {
      const view = host.view();
      const tr = view && unlockPages(view.state, which);
      if (tr) view!.dispatch(tr);
      s.draw();
    };
    return { render };
  });
  return { ...screen, showOmitted: (id) => seeOmitted(id) };
}

/** The text of an omitted scene, to read. True = put it back. */
function showScene(number: string, ps: Paragraph[]): Promise<boolean> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheet lh-sheet';
    d.innerHTML = `<div class="sheet-body"><div class="sheet-head"><h2>Scene ${esc(number)}</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div><div class="sc-text pd-text">${ps.map((p) => `<p class="t-${p.type}">${esc(paragraphText(p))}</p>`).join('')}</div><button type="button" class="primary wide" data-ok>Kembalikan ke naskah</button></div>`;
    let back = false;
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-ok]')) back = true;
      if (back || t === d || t.closest('[data-x]')) d.close();
    });
    d.addEventListener('close', () => {
      d.remove();
      resolve(back);
    });
    document.body.appendChild(d);
    d.setAttribute('aria-label', `Scene ${number}`);
    d.showModal();
  });
}
