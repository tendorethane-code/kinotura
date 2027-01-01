// Riwayat baris ini: how one line read in the versions of the history, and a way back to each.

import { nameDialog } from './a11y';
import { NOT_TYPED } from './editor/typed';
import { restoreText } from './editor/restore';
import { cursorParagraph } from './editor/view';
import { icon } from './icons';
import { diffWords } from './model/diff';
import { BASE } from './model/elements';
import { paragraphText, type Paragraph, type Script } from './model/types';
import type { AppHost } from './sheet';
import { esc } from './ui';

export interface LineVersion {
  at: number;
  name?: string;
  para: Paragraph;
}

/** The different forms of one paragraph, newest first, each with the time it was last seen; the present one left out. */
export function lineVersions(id: string, now: Paragraph, snaps: { at: number; name?: string; script: Script }[]): LineVersion[] {
  const same = (a: Paragraph, b: Paragraph) => a.type === b.type && paragraphText(a) === paragraphText(b);
  const out: LineVersion[] = [];
  for (const s of [...snaps].sort((a, b) => b.at - a.at)) {
    const para = s.script.paragraphs.find((p) => p.id === id);
    if (!para || !paragraphText(para).trim() || same(para, now) || out.some((v) => same(v.para, para))) continue;
    out.push({ at: s.at, ...(s.name ? { name: s.name } : {}), para });
  }
  return out;
}

export function openLineHistory(host: AppHost, snaps: { at: number; name?: string; script: Script }[], time: (t: number) => string): void {
  const view = host.view();
  if (!view) return;
  const { id, index } = cursorParagraph(view.state);
  const now = host.paragraphs()[index];
  const list = lineVersions(id, now, snaps);
  const d = document.createElement('dialog');
  d.className = 'sheet lh-sheet';
  d.innerHTML = `<div class="sheet-body"><div class="sheet-head"><h2>Riwayat baris ini</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div>
    <div class="df same lh-now"><div class="df-h"><b>Sekarang</b><small>${BASE[now.type].label}</small></div><p class="df-t">${esc(paragraphText(now)) || '<i>(baris kosong)</i>'}</p></div>
    ${
      list.length
        ? list
            .map((v, k) => `<div class="df mod" data-k="${k}"><div class="df-h"><b>${esc(v.name || time(v.at))}</b><small>${v.name ? `${esc(time(v.at))} · ` : ''}${BASE[v.para.type].label}</small><button type="button" class="pill" data-use>Pakai lagi</button></div><p class="df-t">${diffWords(paragraphText(now), paragraphText(v.para)).filter((w) => w.k !== 'del').map((w) => (w.k === 'add' ? `<ins>${esc(w.text)}</ins>` : esc(w.text))).join('')}</p></div>`)
            .join('')
        : '<p class="note">Baris ini belum pernah berubah di versi yang tersimpan. Riwayat disimpan otomatis selama kamu menulis.</p>'
    }</div>`;
  d.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === d || t.closest('[data-x]')) return d.close();
    const k = t.closest('[data-use]')?.closest<HTMLElement>('[data-k]')?.dataset.k;
    if (k === undefined) return;
    const tr = restoreText(view.state, id, list[Number(k)].para);
    if (!tr) return host.say('Baris ini sudah tidak ada di naskah.');
    view.dispatch(tr.setMeta(NOT_TYPED, true));
    d.close();
    host.say('Baris dikembalikan. Urungkan membatalkannya.');
  });
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  nameDialog(d);
  host.showDialog(d);
}
