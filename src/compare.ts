// Compare: an older version (from the history, another script or a file) beside the script as it is now, change by
// change, with a way to put each one back.

import type { EditorState, Transaction } from 'prosemirror-state';
import { insertOld, removeAdded, restoreText } from './editor/restore';
import { NOT_TYPED } from './editor/typed';
import { icon } from './icons';
import { diffScripts, summarize, type Change } from './model/diff';
import { BASE } from './model/elements';
import { paragraphText, type Paragraph } from './model/types';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { esc } from './ui';

const BATCH = 40;

export function initCompare(host: AppHost): Screen & { show(old: Paragraph[], name: string): void } {
  let old: Paragraph[] = [];
  let name = '';
  let all = false;
  let shown = BATCH;

  const sheet = makeSheet('compare', host, (s) => {
    const { body } = s;
    let changes: Change[] = [];
    let now: Paragraph[] = [];

    const label = (p: Paragraph) => BASE[p.type].label;
    const card = (c: Change, k: number): string => {
      const p = c.b !== undefined ? now[c.b] : old[c.a!];
      const words =
        c.k === 'mod'
          ? c.words!.map((w) => (w.k === 'same' ? esc(w.text) : w.k === 'del' ? `<del>${esc(w.text)}</del>` : `<ins>${esc(w.text)}</ins>`)).join('')
          : esc(paragraphText(p)) || '<i>(baris kosong)</i>';
      const retyped = c.k === 'mod' && old[c.a!].type !== now[c.b!].type ? `${label(old[c.a!])} → ${label(now[c.b!])}` : '';
      const what = c.moved ? (c.k === 'del' ? 'Dipindah dari sini' : 'Dipindah ke sini') : { mod: retyped || 'Diubah', del: 'Dihapus', add: 'Ditambah', same: '' }[c.k];
      return `<div class="df ${c.k}${c.moved ? ' moved' : ''}" data-k="${k}">
        ${c.k === 'same' ? '' : `<div class="df-h"><b>${what}</b><small>${label(p)}</small>${c.b !== undefined ? '<button type="button" class="linkish" data-do="jump">Buka</button>' : ''}${c.moved ? '' : `<button type="button" class="linkish" data-do="back">${c.k === 'add' ? 'Buang' : 'Kembalikan'}</button>`}</div>`}
        <p class="df-t t-${p.type}">${words}</p>
      </div>`;
    };

    const render = () => {
      now = host.paragraphs();
      changes = diffScripts(old, now);
      const sum = summarize(changes, old, now);
      const tile = (v: string | number, l: string) => `<div><strong>${v}</strong><span>${l}</span></div>`;
      // Grouped under the scene heading they are in (as it is now; for removed text, the one just before).
      const groups: { head: string; items: number[] }[] = [];
      let head = 'Sebelum scene pertama';
      let open: { head: string; items: number[] } | undefined;
      changes.forEach((c, k) => {
        const p = c.b !== undefined ? now[c.b] : undefined;
        if (p?.type === 'scene') {
          head = paragraphText(p).toUpperCase() || '(scene tanpa heading)';
          open = undefined;
        }
        if (c.k === 'same' && (!all || p?.type === 'scene')) return;
        if (!open) groups.push((open = { head, items: [] }));
        open.items.push(k);
      });
      const total = groups.length;
      const list = groups.slice(0, shown);
      const none = !changes.some((c) => c.k !== 'same');
      body.innerHTML = `<p class="df-from">${icon('history')} <span><b>${esc(name)}</b> dibandingkan dengan naskah sekarang</span></p>
        ${
          none
            ? '<div class="st-start"><h3>Tidak ada perbedaan</h3><p class="note">Isi kedua versi sama persis.</p></div>'
            : `<div class="pp-tiles five">${tile(sum.changed, 'paragraf diubah')}${tile(sum.added, 'ditambah')}${tile(sum.removed, 'dihapus')}${tile(sum.moved, 'dipindah')}${tile(`${sum.words > 0 ? '+' : ''}${sum.words.toLocaleString('id-ID')}`, 'selisih kata')}</div>
        <div class="seg df-seg" role="radiogroup" aria-label="Yang ditampilkan"><button type="button" role="radio" data-all="" aria-checked="${!all}">Yang berubah saja</button><button type="button" role="radio" data-all="1" aria-checked="${all}">Seluruh naskah</button></div>
        ${list.map((g) => `<section class="df-scene"><h4>${esc(g.head)}</h4>${g.items.map((k) => card(changes[k], k)).join('')}</section>`).join('')}
        ${total > shown ? `<button type="button" class="beat-add" data-do="more">Tampilkan ${Math.min(BATCH, total - shown)} bagian berikutnya dari ${total - shown}</button>` : ''}`
        }`;
    };

    const apply = (make: (st: EditorState) => Transaction | null | undefined) => {
      const view = host.view();
      const tr = view && make(view.state);
      if (!tr) return host.say('Bagian ini sudah berubah lagi. Bandingkan ulang untuk melihat keadaan terbaru.');
      view.dispatch(tr.setMeta(NOT_TYPED, true));
      s.draw();
      host.say('Dikembalikan. Urungkan membatalkannya.');
    };

    body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.all !== undefined) {
        all = !!b.dataset.all;
        shown = BATCH;
        return s.draw();
      }
      if (b.dataset.do === 'more') {
        shown += BATCH;
        return s.draw();
      }
      const k = Number(b.closest<HTMLElement>('.df')?.dataset.k ?? -1);
      const c = changes[k];
      if (!c) return;
      if (b.dataset.do === 'jump') {
        s.close();
        return host.jump(c.b!);
      }
      if (b.dataset.do !== 'back') return;
      if (c.k === 'mod') return apply((st) => restoreText(st, now[c.b!].id, old[c.a!]));
      if (c.k === 'add') return apply((st) => removeAdded(st, now[c.b!].id));
      // A removed paragraph goes back behind the nearest earlier one that is still there.
      const before = changes.slice(0, k).reverse().find((x) => x.b !== undefined);
      return apply((st) => insertOld(st, old[c.a!], before ? now[before.b!].id : null)?.tr);
    });
    return { render };
  });

  return {
    ...sheet,
    show(o, n) {
      old = o;
      name = n;
      all = false;
      shown = BATCH;
      sheet.open();
    },
  };
}
