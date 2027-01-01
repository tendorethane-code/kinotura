// Breakdown tab: what every scene needs. Select words in the scene to mark them, or type a name.

import { choiceDialog, confirmDialog, promptDialog } from './ask';
import { icon } from './icons';
import { characterName } from './model/elements';
import { addTag, categoryOf, CATEGORIES, dropTag, editTag, placeRows, scenesNaming, setInScene, setScene, stripOf, wordsRe, type SceneRow } from './model/production';
import { paragraphText } from './model/types';
import type { ProdCtx, ProdData, Tab } from './prodtabs';
import { formatEighths } from './reports';
import { esc, pages } from './ui';

export function breakdownTab(c: ProdCtx): Tab {
  let view: 'scenes' | 'things' | 'cast' | 'places' = 'scenes';
  let open = '';
  let cat = 'props';
  let place = '';
  let picked = '';

  const chip = (t: { id: string; cat: string; name: string }, x = true) =>
    `<span class="bd-chip" style="--c:${categoryOf(t.cat).color}"><button type="button" data-tag="${esc(t.id)}">${esc(t.name)}</button>${x ? `<button type="button" class="x" data-untag="${esc(t.id)}" aria-label="Lepas ${esc(t.name)} dari scene ini">${icon('close')}</button>` : ''}</span>`;
  const strip = (r: SceneRow) => `<i class="sd-io" style="--s:${stripOf(r).fill}" aria-label="${stripOf(r).label}"></i>`;

  const sceneList = (d: ProdData) => `<div class="bd-list">${d.rows
    .map(
      (r) => `<button type="button" class="bd-row" data-open="${esc(r.id)}">${strip(r)}<span class="num">${esc(r.number)}</span><span class="bd-t"><b>${esc(r.heading || '(tanpa heading)')}</b><small>${pages(r.eighths)}${r.story ? ` · ${esc(r.story)}` : ''}${r.cast.length ? ` · ${esc(r.cast.join(', '))}` : ''}</small>${r.tags.length ? `<span class="bd-tags">${r.tags.map((t) => `<em style="--c:${categoryOf(t.cat).color}">${esc(t.name)}</em>`).join('')}</span>` : ''}</span></button>`,
    )
    .join('')}</div>`;

  const textOf = (d: ProdData, r: SceneRow) => {
    const next = d.rows[d.rows.indexOf(r) + 1]?.para ?? d.ps.length;
    return d.ps.slice(r.para, next);
  };
  const sceneDetail = (d: ProdData, r: SceneRow) => {
    const at = d.rows.indexOf(r);
    const re = wordsRe(r.tags.map((t) => t.name));
    const color = new Map(r.tags.map((t) => [t.name.toUpperCase().replace(/\s+/g, ' '), categoryOf(t.cat).color]));
    const mark = (t: string) => {
      if (!re) return esc(t);
      let out = '';
      let from = 0;
      for (const m of t.matchAll(re)) {
        out += `${esc(t.slice(from, m.index))}<mark style="--c:${color.get(m[0].toUpperCase().replace(/\s+/g, ' ')) ?? '#7a7f8a'}">${esc(m[0])}</mark>`;
        from = m.index + m[0].length;
      }
      return out + esc(t.slice(from));
    };
    const cats = [...new Set(r.tags.map((t) => t.cat))];
    return `<div class="bd-nav"><button type="button" class="pill" data-do="list">${icon('left')} Semua scene</button><span></span><button type="button" class="ib" data-go="${esc(d.rows[at - 1]?.id ?? '')}" ${at ? '' : 'disabled'} aria-label="Scene sebelumnya">${icon('up')}</button><button type="button" class="ib" data-go="${esc(d.rows[at + 1]?.id ?? '')}" ${at < d.rows.length - 1 ? '' : 'disabled'} aria-label="Scene berikutnya">${icon('down')}</button></div>
      <section class="pd-card"><h3>${esc(r.number)}. ${esc(r.heading)}</h3><p class="pd-state">${pages(r.eighths)} Mulai halaman ${esc(r.page)}.${r.story ? ` Cerita: ${esc(r.story)}.` : ''}</p>
        <p class="note">Pilih kata di teks ini untuk menandainya.</p>
        <div class="bd-text">${textOf(d, r).slice(1).map((p) => `<p class="t-${p.type}">${mark(paragraphText(p))}</p>`).join('') || '<p class="note">Scene ini belum ada isinya.</p>'}</div>
        <div class="bd-pick" hidden><span></span><div class="im-kinds">${CATEGORIES.map((x) => `<button type="button" class="pill" data-as="${x.id}" style="--c:${x.color}"><i></i>${x.label}</button>`).join('')}</div></div>
      </section>
      <section class="pd-card"><h3>Pemain</h3>
        <div class="bd-chips">${r.cast.map((n) => `<span class="bd-chip who"><span>${d.cast.find((x) => x.name === n)?.no}. ${esc(n)}</span><button type="button" class="x" data-out="${esc(n)}" aria-label="${esc(n)} tidak ada di scene ini">${icon('close')}</button></span>`).join('') || '<span class="note">Belum ada pemain.</span>'}</div>
        ${r.maybe.length ? `<div class="bd-chips"><span class="note">Disebut di scene ini:</span>${r.maybe.map((n) => `<button type="button" class="pill" data-in="${esc(n)}">${icon('plus')} ${esc(n)}</button>`).join('')}</div>` : ''}
        <div class="st-acts"><button type="button" class="pill" data-do="person">${icon('plus')} Pemain tanpa dialog</button></div>
      </section>
      <section class="pd-card"><h3>Kebutuhan scene</h3>
        ${cats.map((k) => `<div class="bd-group"><b>${esc(categoryOf(k).label)}</b><div class="bd-chips">${r.tags.filter((t) => t.cat === k).map((t) => chip(t)).join('')}</div></div>`).join('')}
        <div class="im-kinds bd-cats" role="radiogroup" aria-label="Jenis kebutuhan">${CATEGORIES.map((x) => `<button type="button" role="radio" class="pill" data-cat="${x.id}" aria-checked="${x.id === cat}" style="--c:${x.color}"><i></i>${x.label}</button>`).join('')}</div>
        <form class="bd-add"><input name="thing" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Nama ${esc(categoryOf(cat).label.toLowerCase())}" aria-label="Nama kebutuhan" /><button type="submit" class="pill">Tambah</button></form>
      </section>
      <section class="pd-card"><h3>Catatan scene</h3><textarea data-f="note:${esc(r.id)}" rows="2" maxlength="2000" placeholder="Misalnya: butuh izin polisi, hujan buatan" aria-label="Catatan scene">${esc(r.note)}</textarea></section>`;
  };

  const things = (d: ProdData) => {
    const tags = d.prod.tags ?? [];
    const no = new Map(d.rows.map((r) => [r.id, r.number]));
    if (!tags.length) return '<section class="pd-card"><h3>Belum ada yang ditandai</h3><p class="note">Buka salah satu scene, lalu pilih kata di teksnya atau ketik nama barangnya.</p></section>';
    return [...new Set([...CATEGORIES.map((x) => x.id), ...tags.map((t) => t.cat)])]
      .map((k) => {
        const own = tags.filter((t) => t.cat === k).sort((a, b) => a.name.localeCompare(b.name));
        if (!own.length) return '';
        return `<section class="pd-card"><h3><i class="bd-dot" style="--c:${categoryOf(k).color}"></i>${esc(categoryOf(k).label)}</h3><ul class="bd-things">${own.map((t) => `<li><button type="button" data-tag="${esc(t.id)}"><b>${esc(t.name)}</b><small>Scene ${esc(t.scenes.map((s) => no.get(s)).filter(Boolean).join(', ') || 'yang sudah dihapus')}</small></button></li>`).join('')}</ul></section>`;
      })
      .join('');
  };

  const people = (d: ProdData) => `<section class="pd-card"><h3>Pemain dan nomornya</h3><p class="note">Nomor ini dipakai di jadwal dan call sheet. Yang paling sering muncul mendapat nomor kecil; sesudah jadwal dibuat, nomornya tetap.</p>
    <div class="bd-people">${d.cast
      .map(
        (x) => `<div class="bd-person"><input class="no" data-f="no:${esc(x.name)}" inputmode="numeric" maxlength="4" value="${x.no}" aria-label="Nomor ${esc(x.name)}" /><span><b>${esc(x.name)}</b><small>${x.scenes.length} scene, ${pages(x.eighths)}</small></span><input data-f="actor:${esc(x.name)}" maxlength="80" value="${esc(x.actor)}" placeholder="Nama pemain" aria-label="Pemain ${esc(x.name)}" /><input data-f="phone:${esc(x.name)}" type="tel" maxlength="30" value="${esc(x.phone)}" placeholder="Telepon" aria-label="Telepon pemain ${esc(x.name)}" /></div>`,
      )
      .join('') || '<p class="note">Belum ada tokoh di naskah.</p>'}</div></section>`;

  const places = (d: ProdData) =>
    `<section class="pd-card"><h3>Peta lokasi</h3><p class="note">Set yang syuting di tempat yang sama boleh diberi nama tempat yang sama. Jadwal otomatis akan menyatukannya.</p>${placeRows(d.prod, d.rows)
      .map((p) => {
        const info = d.prod.places?.[p.set] ?? {};
        const on = p.set === place;
        const f = (k: string, label: string, v: string | undefined, hint = '') => `<label>${label}<input data-f="place.${k}:${esc(p.set)}" maxlength="300" value="${esc(v ?? '')}" placeholder="${hint}" /></label>`;
        return `<div class="bd-place${on ? ' open' : ''}"><button type="button" data-place="${esc(p.set)}" aria-expanded="${on}"><span class="bd-t"><b>${esc(p.set)}</b><small>${p.place ? `${esc(p.place)} · ` : ''}${p.scenes.length} scene, ${pages(p.eighths)}</small></span><span class="bd-count">${[[p.int, 'INT'], [p.ext, 'EXT'], [p.day, 'siang'], [p.night, 'malam']].filter(([n]) => n).map(([n, l]) => `<em>${n} ${l}</em>`).join('')}</span></button>${on ? `<div class="bd-fields">${f('name', 'Tempat syuting', info.name, 'Misalnya: rumah Pak Hadi')}${f('address', 'Alamat', info.address)}${f('parking', 'Parkir', info.parking)}${f('hospital', 'Rumah sakit terdekat', info.hospital)}<p class="note">Scene ${esc(p.scenes.map((r) => r.number).join(', '))}</p></div>` : ''}</div>`;
      })
      .join('')}</section>`;

  return {
    reset() {
      open = '';
      picked = '';
    },
    html(d) {
      const r = d.rows.find((x) => x.id === open);
      if (view === 'scenes' && r) return sceneDetail(d, r);
      const seg = ([['scenes', 'Scene'], ['things', 'Kebutuhan'], ['cast', 'Pemain'], ['places', 'Lokasi']] as const).map(([v, l]) => `<button type="button" role="tab" data-view="${v}" aria-selected="${v === view}">${l}</button>`).join('');
      if (!d.rows.length) return '<section class="pd-card"><h3>Belum ada scene</h3><p class="note">Breakdown dibuat dari scene heading di naskah, misalnya INT. RUMAH - MALAM.</p></section>';
      const total = d.rows.reduce((n, x) => n + x.eighths, 0);
      return `<div class="seg" role="tablist">${seg}</div>
        ${view === 'scenes' ? `<p class="pd-state"><b>${d.rows.length} scene</b>, ${formatEighths(total)} halaman. ${d.rows.filter((x) => x.tags.length).length} sudah ditandai.</p>${sceneList(d)}` : view === 'things' ? things(d) : view === 'cast' ? people(d) : places(d)}
        <div class="st-acts pd-give"><button type="button" class="pill" data-give="breakdown-pdf">${icon('pdf')} Breakdown PDF</button><button type="button" class="pill" data-give="breakdown-csv">${icon('export')} Tabel CSV</button></div>`;
    },
    ready() {
      const box = c.s.body.querySelector<HTMLElement>('.bd-text');
      const bar = c.s.body.querySelector<HTMLElement>('.bd-pick');
      if (!box || !bar) return;
      const look = () => {
        if (!box.isConnected) return document.removeEventListener('selectionchange', look);
        const sel = getSelection();
        const inside = sel && !sel.isCollapsed && box.contains(sel.anchorNode) && box.contains(sel.focusNode);
        const t = inside ? sel.toString().replace(/\s+/g, ' ').trim() : '';
        // Tapping a button clears the selection first: what was chosen stays until something else is.
        if (!t) return;
        picked = t.replace(/^[\s"“”'.,;:!?()]+|[\s"“”'.,;:!?()]+$/g, '').slice(0, 80);
        bar.hidden = !picked;
        bar.querySelector('span')!.textContent = `Tandai “${picked}” sebagai:`;
      };
      document.addEventListener('selectionchange', look);
      picked = '';
      c.s.body.querySelector('.bd-add')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = (e.target as HTMLFormElement).elements.namedItem('thing') as HTMLInputElement;
        if (!input.value.trim()) return input.focus();
        const d = c.get();
        void tag(d, d.rows.find((r) => r.id === open)!, cat, input.value, true);
      });
    },
    field(key, value, d) {
      const at = key.indexOf(':');
      const [what, id] = [key.slice(0, at), key.slice(at + 1)];
      const v = value.trim();
      const { prod } = d;
      if (what === 'note') return setScene(prod, id, { note: v });
      if (what === 'actor' || what === 'phone') return { ...prod, cast: { ...prod.cast, [id]: { ...prod.cast?.[id], [what]: v || undefined } } };
      if (what.startsWith('place.')) return { ...prod, places: { ...prod.places, [id]: { ...prod.places?.[id], [what.slice(6)]: v || undefined } } };
      if (what === 'no') {
        const no = Number(v);
        const was = d.cast.find((x) => x.name === id)?.no;
        if (!Number.isInteger(no) || no < 1 || no > 9999 || no === was) return null;
        // The numbers of two people change places; nobody shares one.
        const other = d.cast.find((x) => x.no === no);
        const fixed = Object.fromEntries(d.cast.map((x) => [x.name, { ...prod.cast?.[x.name], no: x.no }]));
        return { ...prod, cast: { ...prod.cast, ...fixed, ...(other ? { [other.name]: { ...fixed[other.name], no: was } } : {}), [id]: { ...fixed[id], no } } };
      }
      return null;
    },
    async click(b, d) {
      const r = d.rows.find((x) => x.id === open);
      const { dataset: k } = b;
      if (k.view) {
        view = k.view as typeof view;
        return c.s.draw();
      }
      if (k.open || k.go) {
        open = k.open ?? k.go!;
        c.s.draw();
        c.s.scroller.scrollTop = 0;
        return;
      }
      if (k.do === 'list') {
        const was = open;
        open = '';
        c.s.draw();
        return c.s.body.querySelector(`[data-open="${CSS.escape(was)}"]`)?.scrollIntoView({ block: 'center' });
      }
      if (k.place !== undefined) {
        place = place === k.place ? '' : k.place;
        return c.s.draw();
      }
      if (k.cat) {
        cat = k.cat;
        const typed = c.s.body.querySelector<HTMLInputElement>('[name="thing"]')?.value ?? '';
        c.s.draw();
        const input = c.s.body.querySelector<HTMLInputElement>('[name="thing"]');
        if (input) input.value = typed;
        return;
      }
      if (k.as && r && picked) return tag(d, r, k.as, picked, false);
      if (k.untag && r) return c.set(dropTag(d.prod, k.untag, r.id));
      if (k.tag) return editThing(d, k.tag);
      if (!r) return;
      const speaking = [...new Set(textOf(d, r).filter((p) => p.type === 'character').map((p) => characterName(paragraphText(p))))];
      if (k.out) return c.set(setInScene(d.prod, r, speaking, k.out, false));
      if (k.in) return c.set(setInScene(d.prod, r, speaking, k.in, true));
      if (k.do === 'person') {
        const rest = d.cast.map((x) => x.name).filter((n) => !r.cast.includes(n));
        const pick = rest.length ? await choiceDialog({ title: 'Pemain tanpa dialog di scene ini', choices: [...rest.slice(0, 30).map((n) => ({ id: n, label: n })), { id: '+', label: 'Nama lain…' }] }) : '+';
        const name = pick === '+' ? await promptDialog({ title: 'Nama pemain', ok: 'Tambah' }) : pick;
        if (name?.trim()) c.set(setInScene(c.get().prod, r, speaking, name, true));
      }
    },
  };

  /** Mark something in this scene, and offer the other scenes that name it. */
  async function tag(d: ProdData, r: SceneRow, kind: string, name: string, typing: boolean): Promise<void> {
    const next = addTag(d.prod, kind, name, [r.id]);
    const made = next.tags!.find((t) => t.cat === kind && t.name.toUpperCase() === name.replace(/\s+/g, ' ').trim().slice(0, 80).toUpperCase())!;
    picked = '';
    getSelection()?.removeAllRanges();
    c.set(next);
    const more = scenesNaming(made.name, d.rows, d.ps).filter((s) => !made.scenes.includes(s));
    if (more.length && made.name.length > 2) {
      const yes = await confirmDialog({ title: `Tandai juga di ${more.length} scene lain?`, message: `“${made.name}” juga tertulis di scene ${d.rows.filter((x) => more.includes(x.id)).map((x) => x.number).slice(0, 12).join(', ')}${more.length > 12 ? ', dan lainnya' : ''}.`, ok: 'Tandai semua', cancel: 'Scene ini saja' });
      if (yes) c.set(addTag(c.get().prod, kind, made.name, more));
    }
    if (typing) c.s.body.querySelector<HTMLInputElement>('[name="thing"]')?.focus({ preventScroll: true });
  }

  async function editThing(d: ProdData, id: string): Promise<void> {
    const t = d.prod.tags?.find((x) => x.id === id);
    if (!t) return;
    const more = scenesNaming(t.name, d.rows, d.ps).filter((s) => !t.scenes.includes(s));
    const pick = await choiceDialog({
      title: t.name,
      message: `${categoryOf(t.cat).label}, ${t.scenes.length} scene.`,
      choices: [
        { id: 'name', label: 'Ganti nama' },
        { id: 'cat', label: 'Pindahkan ke jenis lain' },
        ...(more.length ? [{ id: 'more', label: `Tandai juga di ${more.length} scene lain yang menyebutnya` }] : []),
        { id: 'drop', label: 'Hapus dari semua scene', danger: true },
      ],
    });
    const { prod } = c.get();
    if (pick === 'name') {
      const name = await promptDialog({ title: 'Nama baru', value: t.name, ok: 'Simpan' });
      if (name?.trim()) c.set(editTag(prod, id, { name }));
    } else if (pick === 'cat') {
      const to = await choiceDialog({ title: `${t.name} termasuk apa?`, choices: CATEGORIES.map((x) => ({ id: x.id, label: x.label, primary: x.id === t.cat })) });
      if (to) c.set(editTag(prod, id, { cat: to }));
    } else if (pick === 'more') c.set(addTag(prod, t.cat, t.name, more));
    else if (pick === 'drop') c.set(dropTag(prod, id));
  }
}
