// Jadwal tab: the stripboard. One strip per scene, in days; drag to move, or tap for a list.

import { choiceDialog, confirmDialog, promptDialog } from './ask';
import { pickDate } from './datepick';
import { dragSort } from './dragsort';
import { icon } from './icons';
import { autoPlan, dayOutOfDays, dayViews, fixCast, iso, markSeen, moveScenes, patchDay, placeName, showDate, spreadDates, STRIP, stripOf, unplanned, type SceneRow } from './model/production';
import { newId } from './model/types';
import type { ProdCtx, ProdData, Tab } from './prodtabs';
import { formatEighths } from './reports';
import { esc, pages, stepper } from './ui';

const WEEK: [number, string][] = [[1, 'Sen'], [2, 'Sel'], [3, 'Rab'], [4, 'Kam'], [5, 'Jum'], [6, 'Sab'], [0, 'Min']];

export function scheduleTab(c: ProdCtx): Tab {
  let start = '';
  let setup = false;

  dragSort(c.s.body, {
    handle: '.sd-strip .drag',
    item: '.sd-strip',
    group: '.sd-strips',
    scroller: c.s.scroller,
    drop: (id, group, before) => {
      const d = c.get();
      c.set(moveScenes(d.prod, [id], group === 'none' ? null : group, before, d.rows));
    },
  });

  const strip = (d: ProdData, r: SceneRow, changed: boolean) => {
    const no = new Map(d.cast.map((x) => [x.name, x.no]));
    return `<div class="sd-strip" data-id="${esc(r.id)}" style="--s:${stripOf(r).fill}"><span class="drag" aria-hidden="true">${icon('drag')}</span><button type="button" data-scene="${esc(r.id)}"><span class="num">${esc(r.number)}</span><span class="bd-t"><b>${esc(r.heading)}</b><small>${[placeName(d.prod, r.set), r.cast.map((n) => no.get(n)).join(', ') && `pemain ${r.cast.map((n) => no.get(n)).join(', ')}`].filter(Boolean).map((x) => esc(x!)).join(' · ')}</small>${changed ? '<em class="sd-warn">Naskah berubah sejak dijadwalkan</em>' : ''}</span><span class="len">${formatEighths(r.eighths)}</span></button></div>`;
  };
  const options = (d: ProdData) => `
    <div class="st-line"><span>Paling banyak per hari (halaman)</span>${stepper('perDay', Math.round((d.prod.perDay ?? 32) / 8), 'halaman per hari')}</div>
    <div class="st-line"><span>Mulai syuting</span><button type="button" class="pill" data-do="start">${start || d.prod.days?.[0]?.date ? esc(showDate(start || d.prod.days?.[0]?.date, true)) : 'Pilih tanggal'}</button></div>
    <div class="st-line sd-off"><span>Hari libur</span><span class="sd-week" role="group" aria-label="Hari libur">${WEEK.map(([n, l]) => `<button type="button" data-off="${n}" aria-pressed="${!!d.prod.off?.includes(n)}">${l}</button>`).join('')}</span></div>`;

  return {
    reset() {
      setup = false;
    },
    html(d) {
      const views = dayViews(d.prod, d.rows);
      const rest = unplanned(d.prod, d.rows);
      if (!d.rows.length) return '<section class="pd-card"><h3>Belum ada scene</h3><p class="note">Jadwal dibuat dari scene heading di naskah.</p></section>';
      if (!views.length)
        return `<section class="pd-card"><h3>Susun jadwal syuting</h3><p class="note">Kinotura menyatukan scene di tempat yang sama, menaruh scene siang sebelum scene malam, dan membaginya per hari. Sesudah itu geser sendiri sesuka kamu.</p>${options(d)}
          <div class="st-acts"><button type="button" class="primary" data-do="auto">Susun otomatis</button><button type="button" class="pill" data-do="day">Mulai dari hari kosong</button></div></section>`;
      const moved = views.filter((v) => v.moved).length;
      const changed = views.flatMap((v) => v.changed).length;
      const stale = views.filter((v) => v.stale);
      const gone = views.reduce((n, v) => n + v.gone, 0);
      const warns = [
        changed ? `<li>${icon('warn')}<span><b>Naskah berubah.</b> ${changed} scene ditulis ulang sesudah dijadwalkan. Cek panjang dan pemainnya, lalu <button type="button" class="link" data-do="seen">tandai sudah dicek</button>.</span></li>` : '',
        gone ? `<li>${icon('warn')}<span><b>${gone} scene di jadwal sudah tidak ada di naskah.</b> <button type="button" class="link" data-do="clean">Bersihkan dari jadwal</button>.</span></li>` : '',
        moved || (d.prod.shared && Object.keys(d.prod.shared.plan).some((id) => !views.some((v) => v.day.id === id))) ? `<li>${icon('warn')}<span><b>Jadwal berubah</b> sejak terakhir dibagikan (${new Date(d.prod.shared!.at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}). Bagikan lagi supaya semua orang memakai jadwal yang sama.</span></li>` : '',
        stale.length ? `<li>${icon('warn')}<span><b>Call sheet basi:</b> hari ${stale.map((v) => v.n).join(', ')}. Isinya sudah berbeda dari yang dibagikan.</span></li>` : '',
      ].join('');
      const total = views.reduce((n, v) => n + v.eighths, 0);
      const dood = dayOutOfDays(d.prod, d.rows);
      return `
        <p class="pd-state"><b>${views.length} hari syuting</b>, ${formatEighths(total)} halaman dijadwalkan${rest.length ? `, ${rest.length} scene belum` : ''}.</p>
        ${warns ? `<ul class="sd-warns">${warns}</ul>` : ''}
        <div class="sd-legend">${Object.values(STRIP).map((x) => `<span><i class="sd-io" style="--s:${x.fill}"></i>${x.label}</span>`).join('')}</div>
        ${rest.length ? `<section class="pd-card sd-day"><header><h3>Belum dijadwalkan</h3><span>${rest.length} scene, ${pages(rest.reduce((n, r) => n + r.eighths, 0))}</span></header><div class="sd-strips" data-group="none">${rest.map((r) => strip(d, r, false)).join('')}</div></section>` : ''}
        ${views
          .map(
            (v) => `<section class="pd-card sd-day" data-day="${esc(v.day.id)}"><header><h3>Hari ${v.n}</h3><button type="button" class="pill" data-date="${esc(v.day.id)}">${esc(showDate(v.day.date))}</button><span>${v.rows.length} scene, ${pages(v.eighths)}</span><button type="button" class="ib" data-daymenu="${esc(v.day.id)}" aria-label="Pilihan hari ${v.n}">${icon('more')}</button></header>
              ${v.day.note ? `<p class="note">${esc(v.day.note)}</p>` : ''}${v.stale ? `<p class="sd-warn">Call sheet basi: ${[v.stale.plan && 'jadwal', v.stale.script && 'isi naskah'].filter(Boolean).join(' dan ')} berubah sejak dibagikan.</p>` : ''}
              <div class="sd-strips" data-group="${esc(v.day.id)}">${v.rows.map((r) => strip(d, r, v.changed.includes(r.id))).join('') || '<p class="note sd-empty">Tarik scene ke sini.</p>'}</div></section>`,
          )
          .join('')}
        <div class="st-acts"><button type="button" class="pill" data-do="day">${icon('plus')} Tambah hari</button><button type="button" class="pill" data-do="setup" aria-expanded="${setup}">Susun ulang…</button></div>
        ${setup ? `<section class="pd-card"><h3>Susun ulang</h3>${options(d)}<div class="st-acts"><button type="button" class="pill" data-do="dates">Atur tanggalnya saja</button><button type="button" class="pill danger" data-do="auto">Susun semua dari awal</button></div></section>` : ''}
        ${dood.length ? `<section class="pd-card"><h3>Day Out of Days</h3><div class="sd-dood"><table><thead><tr><th scope="col">Pemain</th>${views.map((v) => `<th scope="col">${v.n}</th>`).join('')}<th scope="col">Kerja</th><th scope="col">Tunggu</th></tr></thead><tbody>${dood.map((r) => `<tr><th scope="row">${r.no}. ${esc(r.name)}</th>${r.marks.map((m) => `<td class="${m === 'H' ? 'h' : m ? 'w' : ''}">${m}</td>`).join('')}<td>${r.work}</td><td>${r.hold}</td></tr>`).join('')}</tbody></table></div><p class="note">SW mulai kerja, W kerja, H menunggu, WF hari terakhir, SWF mulai dan selesai di hari yang sama.</p></section>` : ''}
        <div class="st-acts pd-give"><button type="button" class="pill" data-give="schedule-pdf">${icon('pdf')} Jadwal PDF</button><button type="button" class="pill" data-give="dood-pdf">${icon('pdf')} Day Out of Days PDF</button><button type="button" class="pill" data-give="schedule-csv">${icon('export')} Tabel CSV</button><button type="button" class="pill" data-give="ics">${icon('export')} Kalender (.ics)</button></div>
        <p class="note">Format Movie Magic (.sex, .mmsx) tertutup dan tidak ada keterangan resminya, jadi tidak disediakan. Tabel CSV bisa dibuka di Excel dan Google Sheets.</p>`;
    },
    async click(b, d) {
      const { dataset: k } = b;
      const { prod, rows } = d;
      const off = prod.off ?? [];
      if (k.by) {
        const n = Math.min(50, Math.max(1, Math.round((prod.perDay ?? 32) / 8) + Number(k.by)));
        c.set({ ...prod, perDay: n * 8 });
        return c.s.body.querySelector<HTMLElement>(`[data-by="${k.by}"]`)?.focus({ preventScroll: true });
      }
      if (k.off) {
        const n = Number(k.off);
        c.set({ ...prod, off: off.includes(n) ? off.filter((x) => x !== n) : [...off, n] });
        return c.s.body.querySelector<HTMLElement>(`[data-off="${n}"]`)?.focus({ preventScroll: true });
      }
      if (k.scene) return sceneMenu(d, k.scene);
      if (k.date) {
        const day = prod.days!.find((x) => x.id === k.date)!;
        const got = await pickDate({ title: `Tanggal hari ${prod.days!.indexOf(day) + 1}`, value: day.date, clear: true });
        if (got !== null) c.set(patchDay(c.get().prod, k.date, { date: got || undefined }));
        return;
      }
      if (k.daymenu) return dayMenu(d, k.daymenu);
      switch (k.do) {
        case 'start': {
          const got = await pickDate({ title: 'Mulai syuting', value: start || prod.days?.[0]?.date });
          if (got) start = got;
          return c.s.draw();
        }
        case 'setup':
          setup = !setup;
          return c.s.draw();
        case 'day': {
          const last = prod.days?.[prod.days.length - 1]?.date;
          const day = { id: newId(), scenes: [] };
          const from = last ? iso(new Date(new Date(`${last}T12:00:00`).getTime() + 86_400_000)) : start;
          return c.set({ ...fixCast(prod, rows), days: [...(prod.days ?? []), ...(from ? spreadDates([day], from, off) : [day])] });
        }
        case 'dates': {
          const from = start || prod.days?.[0]?.date;
          if (!from) return c.host.say('Pilih dulu tanggal mulai syuting.');
          return c.set({ ...prod, days: spreadDates(prod.days ?? [], from, off) });
        }
        case 'auto': {
          if (prod.days?.length && !(await confirmDialog({ title: 'Susun semua dari awal?', message: 'Susunan hari yang sekarang diganti, termasuk isi call sheet tiap hari. Tombol Urungkan di atas bisa mengembalikannya.', ok: 'Susun ulang', danger: true }))) return;
          const now = c.get();
          const from = start || now.prod.days?.[0]?.date;
          const fixed = fixCast(now.prod, now.rows);
          const days = autoPlan(fixed, now.rows, now.prod.perDay ?? 32);
          setup = false;
          c.set(markSeen({ ...fixed, days: from ? spreadDates(days, from, off) : days }, now.rows.map((r) => r.id), now.rows));
          return c.host.say(`${days.length} hari syuting disusun. Tarik scene untuk memindahkannya.`, 4500);
        }
        case 'seen':
          return c.set(markSeen(prod, rows.map((r) => r.id), rows));
        case 'clean': {
          const has = new Set(rows.map((r) => r.id));
          return c.set({ ...prod, days: prod.days!.map((x) => ({ ...x, scenes: x.scenes.filter((s) => has.has(s)) })) });
        }
      }
    },
    field(key, value, d) {
      if (key !== 'perDay') return null;
      const n = Math.min(50, Math.max(1, Number(value.replace(/\D/g, '')) || 4));
      return { ...d.prod, perDay: n * 8 };
    },
  };

  async function sceneMenu(d: ProdData, id: string): Promise<void> {
    const r = d.rows.find((x) => x.id === id);
    if (!r) return;
    const views = dayViews(d.prod, d.rows);
    const at = views.find((v) => v.day.scenes.includes(id));
    const k = at ? at.rows.indexOf(r) : -1;
    const changed = !!at?.changed.includes(id);
    const pick = await choiceDialog({
      title: `Scene ${r.number}`,
      message: r.heading,
      choices: [
        ...(changed ? [{ id: 'seen', label: 'Sudah dicek', hint: 'Panjang dan pemainnya sudah sesuai dengan naskah yang baru.', primary: true }] : []),
        ...(at && k > 0 ? [{ id: 'up', label: 'Naikkan' }] : []),
        ...(at && k < at.rows.length - 1 ? [{ id: 'down', label: 'Turunkan' }] : []),
        ...(views.some((v) => v !== at) ? [{ id: 'move', label: at ? 'Pindahkan ke hari lain' : 'Masukkan ke hari…' }] : []),
        ...(at ? [{ id: 'out', label: 'Keluarkan dari jadwal' }] : []),
        { id: 'read', label: 'Buka di naskah' },
      ],
    });
    const { prod, rows } = c.get();
    if (pick === 'seen') c.set(markSeen(prod, [id], rows));
    else if (pick === 'up') c.set(moveScenes(prod, [id], at!.day.id, at!.rows[k - 1].id, rows));
    else if (pick === 'down') c.set(moveScenes(prod, [id], at!.day.id, at!.rows[k + 2]?.id ?? null, rows));
    else if (pick === 'out') c.set(moveScenes(prod, [id], null, null, rows));
    else if (pick === 'move') {
      const to = await choiceDialog({ title: `Scene ${r.number} ke hari mana?`, choices: views.filter((v) => v !== at).map((v) => ({ id: v.day.id, label: `Hari ${v.n}, ${showDate(v.day.date)}`, hint: `${v.rows.length} scene, ${pages(v.eighths)} ${v.places.slice(0, 2).join(', ')}` })) });
      if (to) c.set(moveScenes(c.get().prod, [id], to, null, rows));
    } else if (pick === 'read') {
      c.s.close();
      c.host.jump(r.para);
    }
  }

  async function dayMenu(d: ProdData, id: string): Promise<void> {
    const views = dayViews(d.prod, d.rows);
    const i = views.findIndex((v) => v.day.id === id);
    const v = views[i];
    if (!v) return;
    const pick = await choiceDialog({
      title: `Hari ${v.n}`,
      message: `${showDate(v.day.date, true)}. ${v.rows.length} scene, ${pages(v.eighths)}`,
      choices: [
        { id: 'sheet', label: 'Buka call sheet', primary: true },
        { id: 'note', label: v.day.note ? 'Ubah catatan hari ini' : 'Tambah catatan hari ini' },
        ...(i ? [{ id: 'up', label: 'Tukar dengan hari sebelumnya', hint: 'Tanggalnya tetap, isinya yang bertukar.' }] : []),
        ...(i < views.length - 1 ? [{ id: 'down', label: 'Tukar dengan hari sesudahnya', hint: 'Tanggalnya tetap, isinya yang bertukar.' }] : []),
        { id: 'drop', label: 'Hapus hari ini', hint: v.rows.length ? 'Scene-nya kembali ke Belum dijadwalkan.' : undefined, danger: true },
      ],
    });
    const { prod } = c.get();
    const days = prod.days!;
    if (pick === 'sheet') c.go('sheet', id);
    else if (pick === 'note') {
      const t = await promptDialog({ title: `Catatan hari ${v.n}`, value: v.day.note ?? '', placeholder: 'Misalnya: pindah lokasi sesudah makan siang', ok: 'Simpan' });
      if (t !== null) c.set(patchDay(c.get().prod, id, { note: t.trim() || undefined }));
    } else if (pick === 'up' || pick === 'down') {
      const j = pick === 'up' ? i - 1 : i + 1;
      const next = [...days];
      // The dates stay where they are; what is done on them changes places.
      next[i] = { ...days[j], date: days[i].date };
      next[j] = { ...days[i], date: days[j].date };
      c.set({ ...prod, days: next });
    } else if (pick === 'drop') c.set({ ...prod, days: days.filter((x) => x.id !== id) });
  }
}
