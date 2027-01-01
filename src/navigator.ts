// The scene table: filter it, choose its columns, rewrite headings and summaries in place, take it along as CSV.

import { choiceDialog } from './ask';
import { setHeading, setSceneCard } from './editor/scenes';
import { icon } from './icons';
import { COLUMNS, DEFAULT_COLUMNS, NO_FILTER, cellText, filterScenes, sceneCsv, sceneTable, type ColumnId, type SceneFilter, type SceneInfo } from './model/navigator';
import { buildStoryMap } from './model/structure';
import { makeSheet, type AppHost, type Screen } from './sheet';
import { autosize, esc, hex, pages } from './ui';

const COLS_KEY = 'kinotura:nav-cols';
function readCols(): ColumnId[] {
  try {
    const v = JSON.parse(localStorage.getItem(COLS_KEY) ?? 'null');
    const ok = Array.isArray(v) ? COLUMNS.map((c) => c.id).filter((c) => v.includes(c)) : [];
    return ok.length ? ok : DEFAULT_COLUMNS;
  } catch {
    return DEFAULT_COLUMNS;
  }
}
/** Widths on a wide screen; the two that are written in take the room that is left. */
const WIDTH: Record<ColumnId, string> = { heading: 'minmax(210px, 2fr)', summary: 'minmax(190px, 2.4fr)', page: '64px', length: '76px', act: 'minmax(96px, .8fr)', characters: 'minmax(130px, 1.3fr)', setting: '74px', location: 'minmax(120px, 1.1fr)', time: '90px', day: '110px', comments: '84px' };

export function initNavigator(host: AppHost & { saveCsv(text: string): Promise<void> }): Screen {
  let cols = readCols();
  let f: SceneFilter = { ...NO_FILTER };

  return makeSheet('navigator', host, (s) => {
    const { body, pending } = s;
    let rows: SceneInfo[] = [];

    const cell = (r: SceneInfo, c: ColumnId): string => {
      const label = COLUMNS.find((x) => x.id === c)!.label;
      if (c === 'heading') return `<span role="cell" class="nv-c" data-l="${label}"><input class="nv-in nv-h" data-f="heading" value="${esc(r.heading)}" placeholder="INT. LOKASI - WAKTU" aria-label="Scene heading ${esc(r.number)}" maxlength="200" /></span>`;
      if (c === 'summary') return `<span role="cell" class="nv-c" data-l="${label}"><textarea class="nv-in" data-f="summary" rows="1" placeholder="Apa yang terjadi?" aria-label="Ringkasan scene ${esc(r.number)}">${esc(r.summary)}</textarea></span>`;
      const t = c === 'length' ? pages(r.eighths) : cellText(r, c);
      return `<span role="cell" class="nv-c${t ? '' : ' none'}" data-l="${label}">${esc(t)}</span>`;
    };

    const draw = () => {
      const l = host.layout();
      if (!l) return;
      rows = sceneTable(host.paragraphs(), buildStoryMap(host.script()?.structure, host.paragraphs(), l, host.print()), host.script()?.comments, host.script()?.timeline);
      const shown = filterScenes(rows, f);
      const on = Object.entries(f).some(([k, v]) => k !== 'q' && v);
      const chip = (k: keyof SceneFilter, label: string) => `<button type="button" class="pill${f[k] ? ' on' : ''}" data-pick="${k}">${esc(f[k] || label)}${icon('down')}</button>`;
      const total = shown.reduce((n, r) => n + r.eighths, 0);
      const list = body.querySelector<HTMLElement>('.nv-list');
      const tools = `<input type="search" class="nv-q" placeholder="Cari scene, tokoh, ringkasan" aria-label="Cari" value="${esc(f.q)}" />${chip('who', 'Tokoh')}${chip('setting', 'INT/EXT')}${chip('time', 'Waktu')}${rows.some((r) => r.act) ? chip('act', 'Act') : ''}${on ? '<button type="button" class="linkish" data-do="clear">Hapus filter</button>' : ''}`;
      const html = shown.length
        ? `<div class="nv-row nv-head" role="row"><span role="columnheader">No.</span>${cols.map((c) => `<span role="columnheader">${COLUMNS.find((x) => x.id === c)!.label}</span>`).join('')}</div>${shown.map((r) => `<div class="nv-row" role="row" data-id="${esc(r.id)}" ${hex(r.color) ? `style="--card:${hex(r.color)}"` : ''}><span role="cell" class="nv-n"><button type="button" class="num" data-do="jump" title="Buka scene ini" aria-label="Buka scene ${esc(r.number)}">${esc(r.number)}</button></span>${cols.map((c) => cell(r, c)).join('')}</div>`).join('')}`
        : `<p class="note nv-none">${rows.length ? 'Tidak ada scene yang cocok dengan filter ini.' : 'Belum ada scene di naskah.'}</p>`;
      const foot = `<span>${shown.length === rows.length ? `${rows.length} scene` : `${shown.length} dari ${rows.length} scene`} · ${pages(total)}</span><button type="button" class="pill" data-do="cols">${icon('settings')} Kolom</button><button type="button" class="pill" data-do="csv" ${shown.length ? '' : 'disabled'}>${icon('export')} Unduh CSV</button>`;
      if (list) {
        // The search box keeps its cursor: only what follows from it is drawn again.
        if (document.activeElement !== body.querySelector('.nv-q')) body.querySelector('.nv-tools')!.innerHTML = tools;
        body.querySelector('.nv-foot')!.innerHTML = foot;
        list.innerHTML = html;
      } else body.innerHTML = `<div class="nv-tools">${tools}</div><div class="nv-foot">${foot}</div><div class="nv-list" role="table" aria-label="Daftar scene">${html}</div>`;
      body.querySelector<HTMLElement>('.nv-list')!.style.setProperty('--cols', `44px ${cols.map((c) => WIDTH[c]).join(' ')}`);
      autosize(...body.querySelectorAll<HTMLTextAreaElement>('textarea.nv-in'));
    };

    const write = (id: string, field: string, value: string) => {
      const view = host.view();
      const r = rows.find((x) => x.id === id);
      if (!view || !r) return;
      if (field === 'heading') {
        const tr = setHeading(view.state, id, value.replace(/\s+/g, ' ').trim());
        if (tr) view.dispatch(tr);
        return;
      }
      const card = host.paragraphs().find((p) => p.id === id)?.card ?? {};
      if ((card.summary ?? '') === value.trimEnd()) return;
      const tr = setSceneCard(view.state, id, { ...card, summary: value });
      if (tr) view.dispatch(tr);
    };

    body.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | HTMLTextAreaElement;
      if (t.matches('.nv-q')) {
        f = { ...f, q: t.value };
        return draw();
      }
      const id = t.closest<HTMLElement>('.nv-row')?.dataset.id;
      if (!id || !t.dataset.f) return;
      if (t instanceof HTMLTextAreaElement) autosize(t);
      const field = t.dataset.f;
      pending.schedule(`${field}:${id}`, () => write(id, field, t.value));
    });
    body.addEventListener('change', () => pending.flush());
    body.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement;
      if (e.key !== 'Enter' || e.isComposing || !t.matches('.nv-in') || (e.shiftKey && t.matches('textarea'))) return;
      // Enter goes down the column, like a spreadsheet.
      e.preventDefault();
      pending.flush();
      const all = [...body.querySelectorAll<HTMLElement>(`[data-f="${t.dataset.f}"]`)];
      const next = all[all.indexOf(t) + 1];
      if (next) next.focus();
      else t.blur();
    });
    body.addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      pending.flush();
      const pick = b.dataset.pick as 'who' | 'setting' | 'time' | 'act' | undefined;
      if (pick) {
        const from = { who: (r: SceneInfo) => r.characters, setting: (r: SceneInfo) => [r.setting], time: (r: SceneInfo) => [r.time], act: (r: SceneInfo) => [r.act] }[pick];
        const n = new Map<string, number>();
        for (const r of rows) for (const v of from(r)) if (v) n.set(v, (n.get(v) ?? 0) + 1);
        const title = { who: 'Tokoh yang berbicara', setting: 'INT/EXT', time: 'Waktu', act: 'Act' }[pick];
        const v = await choiceDialog({ title, choices: [{ id: '', label: 'Semua', primary: !f[pick] }, ...[...n].sort((a, c) => c[1] - a[1]).map(([x, k]) => ({ id: x, label: x, hint: `${k} scene`, primary: f[pick] === x }))] });
        if (v === null) return;
        f = { ...f, [pick]: v };
        return s.draw();
      }
      switch (b.dataset.do) {
        case 'clear':
          f = { ...NO_FILTER, q: f.q };
          return s.draw();
        case 'jump': {
          const r = rows.find((x) => x.id === b.closest<HTMLElement>('.nv-row')!.dataset.id);
          if (!r) return;
          s.close();
          return host.jump(r.para);
        }
        case 'csv':
          return host.saveCsv(sceneCsv(filterScenes(rows, f), cols));
        case 'cols':
          return chooseColumns();
      }
    });

    const chooseColumns = () => {
      const d = document.createElement('dialog');
      d.className = 'sheet';
      d.innerHTML = `<div class="sheet-body"><div class="sheet-head"><h2>Kolom</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div><div class="ex-card">${COLUMNS.map((c) => `<label class="check"><input type="checkbox" value="${c.id}" ${cols.includes(c.id) ? 'checked' : ''} /> <span>${c.label}</span></label>`).join('')}</div></div>`;
      d.addEventListener('click', (e) => ((e.target === d || (e.target as HTMLElement).closest('[data-x]')) && d.close()) || undefined);
      d.addEventListener('change', (e) => {
        const on = [...d.querySelectorAll<HTMLInputElement>('input:checked')].map((x) => x.value as ColumnId);
        // At least one stays.
        if (!on.length) return void ((e.target as HTMLInputElement).checked = true);
        cols = on;
        localStorage.setItem(COLS_KEY, JSON.stringify(cols));
        s.draw();
      });
      d.addEventListener('close', () => d.remove());
      document.body.appendChild(d);
      host.showDialog(d);
    };

    return {
      render: draw,
      onOpen() {
        f = { ...NO_FILTER };
        body.replaceChildren();
      },
    };
  });
}
