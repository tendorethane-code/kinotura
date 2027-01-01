// Call sheet tab: one day on one paper. Most of it comes from the schedule and the breakdown; times are filled in here.

import { choiceDialog } from './ask';
import { icon } from './icons';
import { baseOf, dayViews, DEPARTMENTS, patchDay, showDate } from './model/production';
import { CITIES, sunOf } from './model/sun';
import { newId, type CallSheet } from './model/types';
import { toTime, type ProdCtx, type Tab } from './prodtabs';
import { formatEighths } from './reports';
import { esc, pages } from './ui';

export function callSheetTab(c: ProdCtx): Tab & { show(day: string): void; day(): string } {
  let at = '';
  const view = () => {
    const d = c.get();
    const views = dayViews(d.prod, d.rows);
    return views.find((v) => v.day.id === at) ?? views[0];
  };

  return {
    show(day) {
      at = day;
    },
    day: () => at,
    reset() {
      at = '';
    },
    html(d) {
      const views = dayViews(d.prod, d.rows);
      if (!views.length) return `<section class="pd-card"><h3>Belum ada hari syuting</h3><p class="note">Call sheet dibuat per hari dari jadwal.</p><div class="st-acts"><button type="button" class="primary" data-do="plan">Buka Jadwal</button></div></section>`;
      const v = views.find((x) => x.day.id === at) ?? views[0];
      at = v.day.id;
      const i = views.indexOf(v);
      const s = v.day.sheet ?? {};
      const sun = sunOf(s.city, v.day.date);
      const base = baseOf(d.prod, v);
      const time = (f: string, label: string, val: string | undefined, hint = '') => `<label>${label}<input data-f="${f}" inputmode="decimal" maxlength="5" value="${esc(val ?? '')}" placeholder="${hint || '00:00'}" autocomplete="off" /></label>`;
      const text = (f: string, label: string, val: string | undefined, hint = '') => `<label>${label}<input data-f="${f}" maxlength="300" value="${esc(val ?? '')}" placeholder="${esc(hint)}" /></label>`;
      const who = d.cast.filter((x) => v.cast.includes(x.name));
      const crew = d.prod.crew ?? [];
      const next = views[i + 1];
      return `
        <div class="bd-nav"><button type="button" class="ib" data-day="${esc(views[i - 1]?.day.id ?? '')}" ${i ? '' : 'disabled'} aria-label="Hari sebelumnya">${icon('left')}</button><button type="button" class="pill cs-day" data-do="days"><b>Hari ${v.n}</b> ${esc(showDate(v.day.date))}</button><button type="button" class="ib" data-day="${esc(next?.day.id ?? '')}" ${next ? '' : 'disabled'} aria-label="Hari berikutnya">${icon('right')}</button></div>
        ${v.stale ? `<ul class="sd-warns"><li>${icon('warn')}<span><b>Call sheet basi.</b> ${[v.stale.plan && 'Jadwal atau isinya', v.stale.script && 'isi naskah'].filter(Boolean).join(' dan ')} berubah sejak dibagikan ${new Date(s.sent!.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. Bagikan lagi.</span></li></ul>` : s.sent ? `<p class="pd-state">Sudah dibagikan ${new Date(s.sent.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, dan isinya masih sama.</p>` : ''}
        <section class="pd-card"><h3>Waktu dan cuaca</h3><div class="cs-grid">${time('call', 'Panggilan umum', s.call, '06:00')}${time('wrap', 'Perkiraan selesai', s.wrap, '18:00')}${time('sunrise', 'Matahari terbit', s.sunrise, sun?.rise)}${time('sunset', 'Matahari terbenam', s.sunset, sun?.set)}</div>
          <div class="st-line"><span>${sun ? `Terbit ${sun.rise} dan terbenam ${sun.set} di ${esc(s.city!)}, dihitung otomatis.` : s.city && !v.day.date ? 'Isi tanggal di Jadwal supaya matahari bisa dihitung.' : 'Pilih kota untuk menghitung matahari otomatis.'}</span><button type="button" class="pill" data-do="city">${esc(s.city ?? 'Pilih kota')}</button></div>
          <div class="cs-fields">${text('weather', 'Cuaca', s.weather, 'Misalnya: cerah, 32 derajat')}</div></section>
        <section class="pd-card"><h3>Tempat</h3><p class="note">Diambil dari tempat scene pertama (Breakdown, Lokasi). Isi di sini kalau titik kumpulnya berbeda.</p><div class="cs-fields">${text('place.name', 'Tempat berkumpul', s.place?.name, base.name)}${text('place.address', 'Alamat', s.place?.address, base.address)}${text('place.parking', 'Parkir', s.place?.parking, base.parking)}${text('place.hospital', 'Rumah sakit terdekat', s.place?.hospital, base.hospital)}</div></section>
        <section class="pd-card"><h3>Scene hari ini</h3>${v.rows.length ? `<ul class="bd-things">${v.rows.map((r) => `<li><span class="num">${esc(r.number)}</span><span class="bd-t"><b>${esc(r.heading)}</b><small>${pages(r.eighths)}${r.cast.length ? ` ${esc(r.cast.join(', '))}` : ''}</small></span></li>`).join('')}</ul><p class="note">${v.rows.length} scene, ${formatEighths(v.eighths)} halaman. Urutannya diubah di tab Jadwal.</p>` : '<p class="note">Belum ada scene di hari ini.</p>'}</section>
        ${who.length ? `<section class="pd-card"><h3>Panggilan pemain</h3><div class="cs-people"><div class="cs-head"><span></span><span>Jemput</span><span>Makeup</span><span>Di set</span></div>${who.map((x) => { const t = s.people?.[x.name] ?? {}; const f = (k: 'pickup' | 'makeup' | 'set', l: string) => `<input data-f="people.${k}:${esc(x.name)}" inputmode="decimal" maxlength="5" value="${esc(t[k] ?? '')}" placeholder="${k === 'set' ? esc(s.call ?? '') : ''}" aria-label="${l} ${esc(x.name)}" autocomplete="off" />`; return `<div><span><b>${x.no}. ${esc(x.name)}</b>${x.actor ? `<small>${esc(x.actor)}</small>` : ''}</span>${f('pickup', 'Jemput')}${f('makeup', 'Makeup')}${f('set', 'Di set')}</div>`; }).join('')}</div></section>` : ''}
        <section class="pd-card"><h3>Panggilan departemen</h3><p class="note">Yang kosong mengikuti panggilan umum.</p><div class="cs-grid">${[...new Set([...DEPARTMENTS, ...crew.map((x) => x.dept).filter(Boolean)])].map((x) => time(`dept:${esc(x)}`, esc(x), s.depts?.[x], s.call)).join('')}</div></section>
        <section class="pd-card"><h3>Kontak kru</h3><p class="note">Berlaku untuk semua hari. Nomor telepon hanya tersimpan di perangkat ini dan di file yang kamu bagikan.</p><div class="cs-crew">${crew.map((x) => `<div><input data-f="crew.name:${esc(x.id)}" maxlength="80" value="${esc(x.name)}" placeholder="Nama" aria-label="Nama kru" /><input data-f="crew.role:${esc(x.id)}" maxlength="80" value="${esc(x.role ?? '')}" placeholder="Tugas" aria-label="Tugas ${esc(x.name)}" /><input data-f="crew.phone:${esc(x.id)}" type="tel" maxlength="30" value="${esc(x.phone ?? '')}" placeholder="Telepon" aria-label="Telepon ${esc(x.name)}" /><button type="button" class="pill" data-dept="${esc(x.id)}">${esc(x.dept || 'Departemen')}</button><button type="button" class="ib" data-uncrew="${esc(x.id)}" aria-label="Hapus ${esc(x.name || 'baris ini')}">${icon('trash')}</button></div>`).join('')}</div><div class="st-acts"><button type="button" class="pill" data-do="crew">${icon('plus')} Tambah kru</button></div></section>
        <section class="pd-card"><h3>Catatan khusus</h3><textarea data-f="notes" rows="3" maxlength="3000" placeholder="Misalnya: bawa jas hujan, dilarang memotret di lokasi" aria-label="Catatan khusus">${esc(s.notes ?? '')}</textarea>${text('company', 'Nama rumah produksi', d.prod.company, 'Tercetak di atas semua lembar')}</section>
        ${next ? `<section class="pd-card"><h3>Besok: hari ${next.n}, ${esc(showDate(next.day.date))}</h3><p class="pd-state">${next.rows.length ? esc(next.rows.map((r) => `${r.number}. ${r.heading}`).join('; ')) : 'Belum ada scene.'}</p></section>` : ''}
        <div class="st-acts pd-give"><button type="button" class="primary" data-give="sheet-pdf">${icon('export')} Bagikan call sheet PDF</button></div>`;
    },
    field(key, value, d) {
      const v = view();
      if (!v) return null;
      const s = v.day.sheet ?? {};
      const val = value.trim();
      const sheet = (p: Partial<CallSheet>) => patchDay(d.prod, v.day.id, { sheet: { ...s, ...p } });
      if (key === 'company') return { ...d.prod, company: val || undefined };
      if (key === 'weather' || key === 'notes') return sheet({ [key]: val || undefined });
      if (['call', 'wrap', 'sunrise', 'sunset'].includes(key)) return sheet({ [key]: toTime(val) || undefined });
      if (key.startsWith('place.')) {
        const place = { ...s.place, [key.slice(6)]: val || undefined };
        return sheet({ place: Object.values(place).some(Boolean) ? place : undefined });
      }
      const i = key.indexOf(':');
      const [what, id] = [key.slice(0, i), key.slice(i + 1)];
      if (what === 'dept') {
        const { [id]: _, ...rest } = s.depts ?? {};
        return sheet({ depts: toTime(val) ? { ...rest, [id]: toTime(val) } : rest });
      }
      if (what.startsWith('people.')) return sheet({ people: { ...s.people, [id]: { ...s.people?.[id], [what.slice(7)]: toTime(val) || undefined } } });
      if (what.startsWith('crew.')) return { ...d.prod, crew: (d.prod.crew ?? []).map((x) => (x.id === id ? { ...x, [what.slice(5)]: val } : x)) };
      return null;
    },
    async click(b, d) {
      const { dataset: k } = b;
      if (k.day) {
        at = k.day;
        c.s.draw();
        return;
      }
      if (k.uncrew) return c.set({ ...d.prod, crew: d.prod.crew!.filter((x) => x.id !== k.uncrew) });
      if (k.dept) {
        const to = await choiceDialog({ title: 'Departemen', choices: DEPARTMENTS.map((x) => ({ id: x, label: x })) });
        if (to) c.set({ ...c.get().prod, crew: c.get().prod.crew!.map((x) => (x.id === k.dept ? { ...x, dept: to } : x)) });
        return;
      }
      if (k.do === 'plan') return c.go('schedule');
      if (k.do === 'days') {
        const views = dayViews(d.prod, d.rows);
        const to = await choiceDialog({ title: 'Call sheet hari apa?', choices: views.map((v) => ({ id: v.day.id, label: `Hari ${v.n}, ${showDate(v.day.date)}`, hint: `${v.rows.length} scene. ${v.places.slice(0, 2).join(', ')}`, primary: v.day.id === at })) });
        if (to) at = to;
        return c.s.draw();
      }
      if (k.do === 'city') {
        const to = await choiceDialog({ title: 'Syuting di dekat kota mana?', message: 'Untuk menghitung matahari terbit dan terbenam.', choices: CITIES.map(([n]) => ({ id: n, label: n })) });
        if (to) {
          // Most of a shoot is in one town: the other days follow unless they have their own.
          const now = c.get().prod;
          c.set({ ...now, days: now.days!.map((x) => (x.id === at || !x.sheet?.city ? { ...x, sheet: { ...x.sheet, city: to } } : x)) });
        }
        return;
      }
      if (k.do === 'crew') {
        const last = d.prod.crew?.[d.prod.crew.length - 1]?.dept ?? 'Produksi';
        c.set({ ...d.prod, crew: [...(d.prod.crew ?? []), { id: newId(), dept: last, name: '' }] });
        [...c.s.body.querySelectorAll<HTMLInputElement>('[data-f^="crew.name"]')].pop()?.focus();
      }
    },
  };
}
