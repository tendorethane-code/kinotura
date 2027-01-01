// What an opened PDF or Word file was taken for, line by line, before it becomes a script: the writer corrects what was
// guessed wrong, one line or all that look alike.

import { nameDialog } from './a11y';
import { joinRuns, type Guess } from './convert/lines';
import { summaryOf } from './convert/import';
import { icon } from './icons';
import { BASE } from './model/elements';
import { paragraphText, type ElementType, type Paragraph } from './model/types';
import { esc } from './ui';

const CHOICES: ElementType[] = ['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'general', 'act'];
const SHORT: Partial<Record<ElementType, string>> = { scene: 'Scene', parenthetical: 'Parens', cast: 'Cast', act: 'Act', endact: 'End Act' };
const label = (t: ElementType) => SHORT[t] ?? BASE[t].label;

interface Row extends Guess {
  drop?: boolean;
  /** Part of the line above it. */
  join?: boolean;
}

/** The corrected paragraphs, or null when the writer changed their mind. */
export function reviewImport(file: string, guesses: Guess[]): Promise<Paragraph[] | null> {
  return new Promise((resolve) => {
    const rows: Row[] = guesses;
    let only = false;
    let openAt = -1;
    let all = false;
    const d = document.createElement('dialog');
    d.className = 'sheet import-sheet';
    d.innerHTML = `<div class="sheet-body">
      <div class="im-top">
        <div class="sheet-head"><h2>Cek hasil baca</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div>
        <p class="note">File ini tidak menyimpan jenis tiap baris, jadi Kinotura mengenalinya dari letak dan bentuknya. Ketuk baris yang jenisnya keliru.</p>
        <div class="im-sum"></div>
        <div class="seg im-seg" role="tablist"></div>
      </div>
      <div class="im-list"></div>
      <div class="im-foot"><button type="button" class="primary wide" data-ok>Buka sebagai naskah</button></div>
    </div>`;
    const list = d.querySelector<HTMLElement>('.im-list')!;
    const alike = (i: number) => rows.filter((r, k) => k !== i && r.like === rows[i].like && !r.drop && r.p.type === rows[i].p.type).length;

    const rowHtml = (r: Row, i: number): string => {
      const on = i === openAt;
      const near = on ? alike(i) : 0;
      const pages = r.page && r.page !== rows[i - 1]?.page ? `<div class="im-page">Halaman ${r.page}</div>` : '';
      return `${only ? '' : pages}<div class="im-row${r.sure ? '' : ' unsure'}${r.drop ? ' drop' : ''}${r.join ? ' join' : ''}" data-i="${i}">
        <button type="button" class="im-line" aria-expanded="${on}"><span class="im-kind">${r.drop ? 'Dibuang' : r.join ? 'Disambung' : label(r.p.type)}</span><span class="im-text t-${r.p.type}">${esc(paragraphText(r.p)).replace(/\n/g, '<br>')}</span></button>
        ${on ? `<div class="im-edit"><div class="im-kinds" role="radiogroup" aria-label="Jenis baris">${CHOICES.map((t) => `<button type="button" role="radio" class="pill" data-type="${t}" aria-checked="${!r.drop && !r.join && r.p.type === t}">${label(t)}</button>`).join('')}</div>
          <div class="im-more"><button type="button" class="pill" data-join ${i ? '' : 'disabled'}>${r.join ? 'Pisahkan lagi' : 'Sambung ke baris di atas'}</button><button type="button" class="pill danger" data-drop>${r.drop ? 'Jangan dibuang' : 'Buang'}</button></div>
          ${near ? `<label class="check"><input type="checkbox" data-all ${all ? 'checked' : ''} /> <span>Ubah juga ${near} baris lain yang bentuknya sama</span></label>` : ''}</div>` : ''}
      </div>`;
    };
    const head = () => {
      const s = summaryOf(rows.filter((r) => !r.drop));
      const who = s.characters.slice(0, 6).join(', ');
      d.querySelector('.im-sum')!.innerHTML = `<b>${esc(file)}</b><span>${s.scenes} scene, ${s.characters.length} tokoh${who ? `: ${esc(who)}${s.characters.length > 6 ? ', dan lainnya' : ''}` : ''}</span>`;
      const seg = d.querySelector<HTMLElement>('.im-seg')!;
      seg.hidden = !s.unsure && !only;
      seg.innerHTML = `<button type="button" role="tab" data-only="" aria-selected="${!only}">Semua baris</button><button type="button" role="tab" data-only="1" aria-selected="${only}">Perlu dicek ${s.unsure}</button>`;
    };
    const draw = () => {
      head();
      const shown = rows.map((r, i) => (only && r.sure && i !== openAt ? '' : rowHtml(r, i))).join('');
      list.innerHTML = shown || '<p class="note">Tidak ada lagi yang perlu dicek.</p>';
    };
    /** Draw one line again, so a long script does not jump or stutter. */
    const redraw = (i: number) => {
      const el = list.querySelector<HTMLElement>(`[data-i="${i}"]`);
      if (!el) return;
      const t = document.createElement('template');
      t.innerHTML = rowHtml(rows[i], i);
      el.replaceWith(t.content.querySelector('.im-row')!);
    };
    const toggle = (i: number) => {
      const was = openAt;
      openAt = was === i ? -1 : i;
      all = false;
      if (was >= 0) redraw(was);
      if (openAt >= 0) redraw(openAt);
      list.querySelector<HTMLElement>(`[data-i="${i}"] .im-line`)?.focus({ preventScroll: true });
    };

    let result: Paragraph[] | null = null;
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-x]')) return d.close();
      if (t.closest('[data-ok]')) {
        result = finish(rows);
        return d.close();
      }
      const tab = t.closest<HTMLElement>('[data-only]');
      if (tab) {
        only = tab.dataset.only === '1';
        openAt = -1;
        draw();
        list.scrollTop = 0;
        return;
      }
      const el = t.closest<HTMLElement>('[data-i]');
      if (!el) return;
      const i = Number(el.dataset.i);
      const r = rows[i];
      if (t.closest('.im-line')) return toggle(i);
      const box = t.closest<HTMLInputElement>('[data-all]');
      if (box) {
        all = box.checked;
        return;
      }
      const group = all ? rows.map((_, k) => k).filter((k) => k === i || (rows[k].like === r.like && rows[k].p.type === r.p.type && !rows[k].drop)) : [i];
      const type = t.closest<HTMLElement>('[data-type]')?.dataset.type as ElementType | undefined;
      const change = (f: (x: Row) => void) => {
        const dropped = !!r.drop;
        const joined = !!r.join;
        for (const k of group) {
          rows[k].drop = dropped;
          rows[k].join = joined;
          f(rows[k]);
          rows[k].sure = true;
        }
      };
      if (type)
        change((x) => {
          x.p = { ...x.p, type };
          x.drop = x.join = false;
        });
      else if (t.closest('[data-join]')) change((x) => void ((x.join = !x.join), (x.drop = false)));
      else if (t.closest('[data-drop]')) change((x) => void ((x.drop = !x.drop), (x.join = false)));
      else return;
      openAt = -1;
      all = false;
      for (const k of group) redraw(k);
      head();
      list.querySelector<HTMLElement>(`[data-i="${i}"] .im-line`)?.focus({ preventScroll: true });
    });
    // A tap beside the sheet must not throw away the corrections.
    const opener = document.activeElement as HTMLElement | null;
    d.addEventListener('close', () => {
      d.remove();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      resolve(result);
    });
    document.body.appendChild(d);
    draw();
    nameDialog(d);
    d.showModal();
    d.querySelector<HTMLElement>('[data-ok]')?.focus({ preventScroll: true });
  });
}

function finish(rows: Row[]): Paragraph[] {
  const out: Paragraph[] = [];
  for (const r of rows) {
    if (r.drop) continue;
    const last = out[out.length - 1];
    if (r.join && last) last.runs = joinRuns([...last.runs, { text: ' ' }, ...r.p.runs]);
    else {
      const p = { ...r.p };
      // A centred action line that turned out to be something else takes that element's own place.
      if (p.type !== 'action' && p.type !== 'general' && p.extraAttrs?.Alignment) {
        const { Alignment: _, ...rest } = p.extraAttrs;
        p.extraAttrs = Object.keys(rest).length ? rest : undefined;
      }
      out.push(p);
    }
  }
  return out;
}
