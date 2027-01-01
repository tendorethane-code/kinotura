// Tokoh: who is in the script and when, how each one speaks, what the writer knows about them; plus the tempo of the
// script and the list of setups and payoffs. Everything counted comes from the text; the rest is typed by the writer.

import { renameInProduction } from './model/production';
import { choiceDialog, confirmDialog } from './ask';
import { findName, nameKey, renameCharacter, speakingNames } from './editor/rename';
import { icon } from './icons';
import { peopleOf, representation, setupProblem, tempoOf, type PersonStats } from './model/people';
import { buildStoryMap, type StoryMap } from './model/structure';
import { newId, type Person, type Setup } from './model/types';
import { pickScenes } from './scenepick';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { CARD_COLORS } from './cards';
import { availableVoices, speechSupported } from './editor/tableread';
import { NOT_TYPED } from './editor/typed';
import { autosize, esc, hex, pages, pct, swatches, viewRect } from './ui';

type Tab = 'people' | 'tempo' | 'setups';
const ROLES = [
  ['main', 'Utama'],
  ['support', 'Pendukung'],
  ['minor', 'Peran kecil'],
] as const;
const GENDERS = [
  ['f', 'Perempuan'],
  ['m', 'Laki-laki'],
  ['x', 'Lainnya'],
] as const;
const LINES_FIRST = 30;

const num = (n: number) => n.toLocaleString('id-ID');
const minutes = (eighths: number) => (eighths < 4 ? 'kurang dari 1 menit' : `±${Math.round(eighths / 8)} menit`);

/** Ask for the new name, show what will change, and do it. Returns the new name when something changed. */
export async function renameDialog(host: AppHost, preset = ''): Promise<string | null> {
  const view = host.view();
  if (!view) return null;
  const names = speakingNames(view.state.doc);
  if (!names.length) {
    host.say('Belum ada tokoh yang berbicara di naskah.');
    return null;
  }
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'sheet rename-sheet';
    let from = preset || names[0].name;
    d.innerHTML = `<form method="dialog" class="sheet-body">
      <div class="sheet-head"><h2>Ganti nama tokoh</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div>
      <div class="rn-from" role="radiogroup" aria-label="Tokoh">${names.map((n) => `<button type="button" role="radio" class="chip" data-name="${esc(n.name)}">${esc(n.name)} <small>${n.cues}</small></button>`).join('')}</div>
      <label class="field">Nama baru<input name="to" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60" /></label>
      <label class="rn-opt"><input type="checkbox" name="mentions" checked /><span><b>Ganti juga di Action dan dialog</b><small data-n="mentions"></small></span></label>
      <label class="rn-opt"><input type="checkbox" name="headings" checked /><span><b>Ganti juga di scene heading</b><small data-n="headings"></small></span></label>
      <p class="note" data-n="note"></p>
      <button class="primary wide" data-ok>Ganti nama</button>
    </form>`;
    const q = <T extends HTMLElement>(s: string) => d.querySelector<T>(s)!;
    const to = q<HTMLInputElement>('[name="to"]');
    const show = () => {
      d.querySelectorAll<HTMLElement>('.rn-from .chip').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.name === from)));
      const h = findName(view.state.doc, from);
      q('[data-n="mentions"]').textContent = h.mentions.length ? `${h.mentions.length} tempat` : 'Tidak ada';
      q('[data-n="headings"]').textContent = h.headings.length ? `${h.headings.length} scene` : 'Tidak ada';
      q<HTMLInputElement>('[name="mentions"]').disabled = !h.mentions.length;
      q<HTMLInputElement>('[name="headings"]').disabled = !h.headings.length;
      const key = nameKey(to.value);
      const notes: string[] = [];
      if (key && key !== from && names.some((n) => n.name === key)) notes.push(`${key} sudah ada. Kedua tokoh akan menjadi satu.`);
      if (h.lowercase) notes.push(`“${from.toLowerCase()}” dengan huruf kecil muncul ${h.lowercase} kali dan tidak diubah, karena mungkin kata biasa.`);
      q('[data-n="note"]').textContent = notes.join(' ');
      q('[data-n="note"]').hidden = !notes.length;
      q<HTMLButtonElement>('[data-ok]').disabled = !key || key === from;
      q('[data-ok]').textContent = `Ganti nama di ${h.cues.length} dialog`;
    };
    let done: string | null = null;
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === d || t.closest('[data-x]')) return d.close();
      const chip = t.closest<HTMLElement>('.chip');
      if (chip) {
        from = chip.dataset.name!;
        show();
      }
    });
    to.addEventListener('input', show);
    q('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const key = nameKey(to.value);
      const o = { mentions: q<HTMLInputElement>('[name="mentions"]').checked, headings: q<HTMLInputElement>('[name="headings"]').checked };
      const tr = renameCharacter(view.state, from, to.value, o);
      if (!tr) return;
      view.dispatch(tr.setMeta(NOT_TYPED, true));
      // The notes go along. The old entry stays: Undo brings the old name back, and then its notes are still there.
      const people = host.script()?.people;
      if (people?.[from] && !people[key]) host.patch({ people: { ...people, [key]: people[from] } });
      const production = host.script()?.production;
      if (production) host.patch({ production: renameInProduction(production, from, key) });
      done = key;
      d.close();
      host.say(`${from} menjadi ${key}. Tekan Urungkan untuk membatalkan.`, 5000);
    });
    d.addEventListener('close', () => {
      d.remove();
      resolve(done);
    });
    document.body.appendChild(d);
    show();
    host.showDialog(d);
    q(`[data-name="${CSS.escape(from)}"]`).scrollIntoView({ block: 'nearest' });
  });
}

export function initPeople(host: AppHost): Screen & { show(tab: Tab): void } {
  let tab: Tab = 'people';
  let who = '';
  let allLines = false;
  let picked = -1;

  const people = (): Record<string, Person> => host.script()?.people ?? {};
  const setups = (): Setup[] => host.script()?.setups ?? [];
  const patchPerson = (name: string, patch: Partial<Person>) => {
    const next = { ...people()[name], ...patch };
    for (const k of Object.keys(next) as (keyof Person)[]) if (next[k] === undefined || next[k] === '' || (Array.isArray(next[k]) && !next[k]!.length)) delete next[k];
    const all = { ...people(), [name]: next };
    if (!Object.keys(next).length) delete all[name];
    host.patch({ people: Object.keys(all).length ? all : undefined });
  };
  const storeSetups = (s: Setup[]) => host.patch({ setups: s.length ? s : undefined });

  const sheet = makeSheet('people', host, (s) => {
    const { body, pending } = s;
    let map: StoryMap | undefined;
    let stats: PersonStats[] = [];

    /** Scenes along the script: solid = speaks, light = only present. */
    const strip = (p: PersonStats, m: StoryMap) => {
      const speaks = new Set(p.speaks);
      const t = m.total || 1;
      return `<span class="pp-strip" aria-hidden="true">${p.appears.map((k) => `<i class="${speaks.has(k) ? 'on' : ''}" style="left:${pct(m.scenes[k].start / t)};width:${pct(Math.max(m.scenes[k].length, 1) / t)}"></i>`).join('')}</span>`;
    };
    const sceneNo = (k: number) => esc(map!.scenes[k].number);

    const list = (m: StoryMap): string => {
      if (!stats.length)
        return `<div class="st-start"><h3>Belum ada tokoh</h3><p class="note">Tokoh muncul di sini begitu punya dialog di naskah.</p></div>`;
      const top = stats[0].words || 1;
      const totalWords = stats.reduce((n, p) => n + p.words, 0) || 1;
      const rep = representation(host.paragraphs(), m, stats, people());
      const label = { f: 'perempuan', m: 'laki-laki', x: 'lainnya' };
      const known = rep.by.reduce((n, x) => n + x.words, 0) || 1;
      return `<p class="pp-key"><span><i class="on"></i>Berbicara</span><span><i></i>Hadir tanpa dialog</span><span class="pp-ends">Awal naskah → akhir naskah</span></p>
        <ul class="pp-list">${stats
          .map((p) => {
            const role = ROLES.find(([r]) => r === people()[p.name]?.role)?.[1];
            return `<li><button type="button" data-who="${esc(p.name)}">
              <span class="pp-top">${hex(people()[p.name]?.color) ? `<i class="pp-dot" style="--c:${people()[p.name].color}"></i>` : ''}<b>${esc(p.name)}</b>${role ? `<em>${role}</em>` : ''}<span>${Math.round((p.words / totalWords) * 100)}% dialog</span></span>
              <span class="pp-bar"><i style="width:${pct(p.words / top)}"></i></span>
              ${strip(p, m)}
              <small>${num(p.words)} kata · ${p.appears.length} scene · ${minutes(p.screen)}</small>
            </button></li>`;
          })
          .join('')}</ul>
        <section class="pp-box"><h3>Keseimbangan tokoh</h3>${
          rep.by.length
            ? `<ul class="pp-rep">${rep.by.map((x) => `<li><span>${x.people} ${label[x.gender]}</span><span class="pp-bar"><i style="width:${pct(x.words / known)}"></i></span><b>${Math.round((x.words / known) * 100)}%</b></li>`).join('')}</ul>
               <p class="note">Bagian dialog dari tokoh yang gendernya sudah diisi.${rep.unknown ? ` ${rep.unknown} tokoh belum diisi.` : ''}${rep.womenTalk ? ` Dua tokoh perempuan berbicara berurutan di ${rep.womenTalk.length} scene.` : ''}</p>`
            : '<p class="note">Isi gender di halaman tiap tokoh untuk melihat pembagian dialognya.</p>'
        }</section>
        ${Object.values(people()).some((x) => hex(x.color)) ? `<label class="switch pp-hl"><input type="checkbox" data-hl ${host.script()?.highlight ? 'checked' : ''} /> <span>Sorot dialog di naskah dengan warna tokohnya</span></label>` : ''}
        <div class="st-foot"><button type="button" class="pill" data-do="rename">${icon('swap')} Ganti nama tokoh</button></div>`;
    };

    const tile = (v: string, l: string) => `<div><strong>${v}</strong><span>${l}</span></div>`;
    const seg = (name: string, opts: readonly (readonly [string, string])[], value: string | undefined) =>
      `<div class="seg" role="radiogroup" aria-label="${name}">${opts.map(([v, l]) => `<button type="button" role="radio" data-set="${name}" data-v="${v}" aria-checked="${v === value}">${l}</button>`).join('')}</div>`;

    const detail = (p: PersonStats, m: StoryMap): string => {
      const me = people()[p.name] ?? {};
      const avg = stats.reduce((n, x) => n + x.words, 0) / Math.max(1, stats.reduce((n, x) => n + x.speeches, 0));
      const pace = p.speeches < 5 ? '' : p.perSpeech > avg * 1.3 ? 'lebih panjang dari tokoh lain' : p.perSpeech < avg * 0.7 ? 'lebih pendek dari tokoh lain' : 'setara tokoh lain';
      const shown = allLines ? p.lines : p.lines.slice(0, LINES_FIRST);
      let last = -2;
      const lines = shown
        .map((l) => {
          const head = l.scene !== last && l.scene >= 0 ? `<h4><span class="num">${sceneNo(l.scene)}</span>${esc(m.scenes[l.scene].heading || '(scene tanpa heading)')}</h4>` : '';
          last = l.scene;
          return `${head}<button type="button" class="pp-line" data-para="${l.para}">${esc(l.text)}</button>`;
        })
        .join('');
      const field = (k: string, l: string, ph: string, v: string | undefined, max = 200) => `<label class="field">${l}<input data-f="${k}" value="${esc(v ?? '')}" placeholder="${ph}" maxlength="${max}" /></label>`;
      return `<div class="pp-head"><button type="button" class="pill" data-do="list">${icon('down', 'left')} Semua tokoh</button><h3>${esc(p.name)}</h3><button type="button" class="pill" data-do="rename">${icon('swap')} Ganti nama</button></div>
        <div class="pp-tiles">
          ${tile(num(p.words), `kata dalam ${p.speeches} dialog`)}
          ${tile(String(p.appears.length), `scene, berbicara di ${p.speaks.length}`)}
          ${tile(minutes(p.screen), 'perkiraan panjang scene-nya')}
          ${tile(p.gap ? pages(p.gap.length) : 'Tidak ada', p.gap ? `menghilang, scene ${sceneNo(p.gap.from)} sampai ${sceneNo(p.gap.to)}` : 'jeda kemunculan')}
        </div>
        <section class="pp-box"><h3>Kemunculan</h3><div class="pp-big" data-strip>${strip(p, m)}</div><p class="pp-key"><span><i class="on"></i>Berbicara</span><span><i></i>Hadir tanpa dialog</span></p></section>
        <section class="pp-box"><h3>Cara bicara</h3>
          <p>${p.perSpeech.toFixed(1).replace('.', ',')} kata per dialog${pace ? `, ${pace}` : ''}. ${p.lines.length ? `${Math.round(p.questions * 100)}% dialognya bertanya.` : ''}</p>
          ${p.ownWords.length ? `<p class="pp-words"><span>Kata yang jauh lebih sering dia pakai:</span> ${p.ownWords.map((w) => `<b>${esc(w)}</b>`).join(' ')}</p>` : '<p class="note">Kata khas akan terlihat setelah dialognya lebih banyak.</p>'}
        </section>
        <section class="pp-box"><h3>Latihan baca</h3>
          <div class="st-line"><span>Warna sorot dialog</span>${swatches(CARD_COLORS.map((c) => c.color), me.color, true)}</div>
          ${me.color ? `<label class="switch pp-hl"><input type="checkbox" data-hl ${host.script()?.highlight ? 'checked' : ''} /> <span>Tampilkan sorotan di naskah</span></label>` : '<p class="note">Pilih warna supaya dialog tokoh ini mudah ditemukan, di naskah maupun di PDF untuk pemainnya.</p>'}
          ${speechSupported() ? `<div class="st-line"><span>Suara di Baca naskah</span><button type="button" class="pill" data-do="voice">${icon('voice')} ${esc(me.voice ?? 'Otomatis')}</button></div>` : ''}
        </section>
        <section class="pp-box pp-form"><h3>Profil</h3>
          <span class="lbl">Peran</span>${seg('role', ROLES, me.role)}
          <span class="lbl">Gender</span>${seg('gender', GENDERS, me.gender)}
          ${field('age', 'Umur', 'Misalnya 34 atau 30-an', me.age, 20)}
          ${field('traits', 'Sifat', 'Pisahkan dengan koma', me.traits?.join(', '))}
          ${field('want', 'Yang dia kejar', 'Tujuan yang dia sadari', me.want)}
          ${field('need', 'Yang dia butuhkan', 'Hal yang belum dia sadari', me.need)}
          <label class="field">Catatan<textarea data-f="notes" rows="2" placeholder="Latar belakang, rahasia, hubungan">${esc(me.notes ?? '')}</textarea></label>
        </section>
        ${
          p.with.length
            ? `<section class="pp-box"><h3>Satu scene dengan</h3><ul class="pp-rep">${p.with
                .slice(0, 12)
                .map((w) => `<li><button type="button" class="linkish" data-who="${esc(w.name)}">${esc(w.name)}</button><span class="pp-bar"><i style="width:${pct(w.scenes / Math.max(1, p.appears.length))}"></i></span><b>${w.scenes}</b></li>`)
                .join('')}</ul></section>`
            : ''
        }
        <section class="pp-box"><h3>Semua dialog</h3><div class="pp-lines">${lines || '<p class="note">Belum ada dialog.</p>'}</div>${shown.length < p.lines.length ? `<button type="button" class="pill" data-do="all">Tampilkan ${p.lines.length - shown.length} dialog lainnya</button>` : ''}</section>`;
    };

    const tempo = (m: StoryMap): string => {
      if (!m.scenes.length) return '<div class="st-start"><h3>Belum ada scene</h3><p class="note">Grafik tempo muncul setelah naskah punya scene.</p></div>';
      const t = tempoOf(host.paragraphs(), m);
      const max = Math.max(...m.scenes.map((x) => x.length), 1);
      const all = m.scenes.length;
      const sel = m.scenes[picked] ?? m.scenes[0];
      const k = m.scenes.indexOf(sel);
      return `<div class="pp-tiles">
          ${tile(pages(Math.round(t.average)), 'rata-rata panjang scene')}
          ${tile(t.longest ? pages(t.longest.length) : '–', t.longest ? `scene terpanjang, nomor ${esc(t.longest.number)}` : '')}
          ${tile(`${Math.round((t.exterior / all) * 100)}%`, `scene luar ruang (EXT.), ${t.exterior} dari ${all}`)}
          ${tile(`${Math.round((t.night / all) * 100)}%`, `scene malam, ${t.night} dari ${all}`)}
        </div>
        <section class="pp-box"><h3>Panjang tiap scene</h3>
          <p class="note">Lebar dan tinggi batang mengikuti panjang scene. Ketuk atau geser untuk melihat scene-nya.</p>
          <div class="tp-plot" data-bars tabindex="0" role="slider" aria-label="Scene" aria-valuemin="1" aria-valuemax="${all}" aria-valuenow="${k + 1}" aria-valuetext="${esc(sel.heading)}"><span class="tp-max">${pages(max)}</span>${m.scenes
            .map((x, i) => `<i data-k="${i}" class="${i === k ? 'sel' : ''}" style="left:${pct(x.start / (m.total || 1))};width:${pct(Math.max(x.length, 0.5) / (m.total || 1))};height:${pct(x.length / max)}"></i>`)
            .join('')}</div>
          <div class="tp-info"><span class="num">${esc(sel.number)}</span><span><b>${esc(sel.heading || '(scene tanpa heading)')}</b><small>Halaman ${sel.page} · ${pages(sel.length)}</small></span><button type="button" class="pill" data-para="${sel.para}">Buka</button></div>
        </section>
        <section class="pp-box"><h3>Porsi dialog</h3>
          <p class="note">Bagian kata yang diucapkan tokoh, dibanding Action.</p>
          <ul class="pp-rep tp-talk">${t.talk.map((b) => `<li><span>Hal. ${b.from}${b.to > b.from ? `–${b.to}` : ''}</span><span class="pp-bar"><i style="width:${pct(b.share)}"></i></span><b>${b.words ? `${Math.round(b.share * 100)}%` : '–'}</b></li>`).join('')}</ul>
        </section>`;
    };

    const setupList = (m: StoryMap): string => {
      const all = setups();
      const name = (id: string | undefined) => {
        const sc = m.scenes.find((x) => x.id === id);
        return sc ? `<span class="num">${esc(sc.number)}</span><span><b>${esc(sc.heading || '(scene tanpa heading)')}</b><small>Halaman ${sc.page}</small></span>` : `${icon('plus')}<span>Pilih scene</span>`;
      };
      const open = all.filter((x) => setupProblem(x, m)).length;
      return `<div class="su-intro"><p class="note">Catat apa yang ditanam dan di mana terbayar: benda, janji, kalimat, kemampuan. Kinotura mengingatkan kalau ada yang belum terbayar.</p>${all.length ? `<p class="su-sum">${open ? `${open} dari ${all.length} belum selesai` : `Semua ${all.length} setup sudah terbayar`}</p>` : ''}</div>
        <ul class="su-list">${all
          .map((x) => {
            const bad = setupProblem(x, m);
            return `<li class="pp-box" data-id="${esc(x.id)}">
              <div class="st-top"><input class="st-name su-title" value="${esc(x.title)}" maxlength="120" placeholder="Apa yang ditanam?" aria-label="Nama setup" /><button type="button" class="ib" data-do="su-del" aria-label="Hapus setup">${icon('trash')}</button></div>
              <div class="su-pair"><button type="button" data-pick="setup"><em>Setup</em><span class="su-s">${name(x.setup)}</span></button><button type="button" data-pick="payoff"><em>Payoff</em><span class="su-s">${name(x.payoff)}</span></button></div>
              <p class="su-state ${bad ? 'bad' : 'ok'}">${icon(bad ? 'revision' : 'check')} ${bad ?? 'Terbayar'}</p>
            </li>`;
          })
          .join('')}</ul>
        <button type="button" class="beat-add" data-do="su-add">${icon('plus')} Tambah setup</button>`;
    };

    const render = () => {
      const l = host.layout();
      if (!l) return;
      map = buildStoryMap(host.script()?.structure, host.paragraphs(), l, host.print());
      if (tab === 'people') stats = peopleOf(host.paragraphs(), map);
      const p = tab === 'people' ? stats.find((x) => x.name === who) : undefined;
      if (!p) who = '';
      const tabs = [
        ['people', 'Tokoh'],
        ['tempo', 'Tempo'],
        ['setups', 'Setup & payoff'],
      ] as const;
      body.innerHTML = `<div class="seg pp-tabs" role="tablist">${tabs.map(([v, t]) => `<button type="button" role="tab" data-tab="${v}" aria-selected="${v === tab}">${t.replace('&', '&amp;')}</button>`).join('')}</div>${tab === 'tempo' ? tempo(map) : tab === 'setups' ? setupList(map) : p ? detail(p, map) : list(map)}`;
      autosize(...body.querySelectorAll('textarea'));
    };
    const top = () => {
      s.draw();
      s.scroller.scrollTop = 0;
    };

    body.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | HTMLTextAreaElement;
      if (t instanceof HTMLTextAreaElement) autosize(t);
      const f = t.dataset.f as keyof Person | undefined;
      const name = who;
      if (f && name) {
        const v = f === 'traits' ? t.value.split(',').map((x) => x.trim()).filter(Boolean) : t.value;
        pending.schedule(`${name}:${f}`, () => patchPerson(name, { [f]: v }));
      }
      const id = t.closest<HTMLElement>('.su-list li')?.dataset.id;
      if (id) pending.schedule(`su:${id}`, () => storeSetups(setups().map((x) => (x.id === id ? { ...x, title: t.value } : x))));
    });
    body.addEventListener('change', (e) => {
      pending.flush();
      const t = e.target as HTMLInputElement;
      if (t.matches('[data-hl]')) host.patch({ highlight: t.checked || undefined });
    });

    body.addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      pending.flush();
      const d = b.dataset;
      if (d.tab) {
        tab = d.tab as Tab;
        who = '';
        return top();
      }
      if (d.who) {
        who = d.who;
        allLines = false;
        return top();
      }
      if (d.para) {
        s.close();
        return host.jump(Number(d.para));
      }
      if (d.color !== undefined && who) {
        const first = !Object.values(people()).some((x) => x.color);
        patchPerson(who, { color: d.color || undefined });
        // The first colour chosen is meant to be seen.
        if (d.color && first) host.patch({ highlight: true });
        return s.draw();
      }
      if (d.set) {
        const cur = people()[who]?.[d.set as 'role' | 'gender'];
        patchPerson(who, { [d.set]: cur === d.v ? undefined : d.v });
        return s.draw();
      }
      if (d.pick && map) {
        const id = b.closest('li')!.dataset.id!;
        const key = d.pick as 'setup' | 'payoff';
        const cur = setups().find((x) => x.id === id);
        const got = await pickScenes({ title: key === 'setup' ? 'Di scene mana ini ditanam?' : 'Di scene mana ini terbayar?', scenes: map.scenes, selected: cur?.[key] ? [cur[key]!] : [], multi: false });
        if (!got) return;
        storeSetups(
          setups().map((x) => {
            if (x.id !== id) return x;
            const { [key]: _old, ...rest } = x;
            return got[0] ? { ...rest, [key]: got[0] } : rest;
          }),
        );
        return s.draw();
      }
      switch (d.do) {
        case 'list':
          who = '';
          return top();
        case 'all':
          allLines = true;
          return s.draw();
        case 'voice': {
          const voices = availableVoices();
          if (!voices.length) return host.say('Perangkat ini belum punya suara yang bisa dipakai. Pasang suara Indonesia lewat pengaturan perangkat.', 5000);
          const mine = people()[who]?.voice;
          const name = await choiceDialog({ title: `Suara untuk ${who}`, message: 'Suara berbeda-beda di tiap perangkat.', choices: [{ id: '', label: 'Otomatis', hint: 'Dipilihkan supaya tiap tokoh berbeda', primary: !mine }, ...voices.slice(0, 40).map((v) => ({ id: v.name, label: v.name, hint: v.lang, primary: v.name === mine }))] });
          if (name === null) return;
          patchPerson(who, { voice: name || undefined });
          const say = voices.find((v) => v.name === name);
          if (say) {
            speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(stats.find((x) => x.name === who)?.lines[0]?.text.slice(0, 120) ?? who);
            u.voice = say;
            u.lang = say.lang;
            speechSynthesis.speak(u);
          }
          return s.draw();
        }
        case 'rename': {
          const now = await renameDialog(host, who);
          if (now && who) who = now;
          if (now) s.draw();
          return;
        }
        case 'su-add': {
          const x = { id: newId(), title: '' };
          storeSetups([...setups(), x]);
          s.draw();
          return body.querySelector<HTMLElement>(`[data-id="${CSS.escape(x.id)}"] .su-title`)?.focus();
        }
        case 'su-del': {
          const id = b.closest('li')!.dataset.id!;
          const x = setups().find((y) => y.id === id);
          if (x?.title && !(await confirmDialog({ title: 'Hapus setup?', message: `“${x.title}” dihapus dari daftar. Naskah tidak berubah.`, ok: 'Hapus', danger: true }))) return;
          storeSetups(setups().filter((y) => y.id !== id));
          return s.draw();
        }
      }
    });

    // ---------- the length chart: slide over it, or arrow keys ----------
    const select = (k: number) => {
      if (!map || k < 0 || k >= map.scenes.length || k === picked) return;
      picked = k;
      const sc = map.scenes[k];
      const plot = body.querySelector<HTMLElement>('[data-bars]')!;
      plot.querySelector('.sel')?.classList.remove('sel');
      plot.querySelector(`[data-k="${k}"]`)?.classList.add('sel');
      plot.setAttribute('aria-valuenow', String(k + 1));
      plot.setAttribute('aria-valuetext', sc.heading);
      const info = body.querySelector<HTMLElement>('.tp-info')!;
      info.querySelector('.num')!.textContent = sc.number;
      info.querySelector('b')!.textContent = sc.heading || '(scene tanpa heading)';
      info.querySelector('small')!.textContent = `Halaman ${sc.page} · ${pages(sc.length)}`;
      info.querySelector<HTMLElement>('[data-para]')!.dataset.para = String(sc.para);
    };
    const at = (e: PointerEvent) => {
      const plot = (e.target as HTMLElement).closest?.<HTMLElement>('[data-bars]');
      if (!plot || !map) return;
      const r = viewRect(plot);
      const x = Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width)) * map.total;
      let k = 0;
      map.scenes.forEach((sc, i) => sc.start <= x && (k = i));
      select(k);
    };
    body.addEventListener('pointerdown', (e) => {
      const plot = (e.target as HTMLElement).closest<HTMLElement>('[data-bars]');
      if (!plot) return;
      plot.setPointerCapture(e.pointerId);
      at(e);
    });
    body.addEventListener('pointermove', (e) => {
      if (e.buttons || e.pointerType === 'mouse') at(e);
    });
    body.addEventListener('keydown', (e) => {
      if (!(e.target as HTMLElement).matches('[data-bars]') || !map) return;
      const now = Math.max(0, picked);
      const to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, Home: 0, End: map.scenes.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(to);
    });

    return {
      render,
      onOpen() {
        who = '';
        picked = -1;
      },
    };
  });
  return {
    ...sheet,
    show(t) {
      tab = t;
      sheet.open();
    },
  };
}
