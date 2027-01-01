// The day's goal, what was written on the last days, and sprints (write against the clock).

import { icon } from './icons';
import { goalDone, lastDays, streak } from './model/writing';
import type { WritingLog } from './model/types';
import type { AppHost } from './sheet';
import { pct, stepper } from './ui';

const SPRINTS = [10, 15, 25, 45];
const num = (n: number) => n.toLocaleString('id-ID');
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export interface WritingUi {
  /** Words were added to the log: move the sprint and the line on the project card along. */
  wrote(words: number): void;
  /** The line on the project card. */
  renderCard(): void;
  open(): void;
  /** Another script was opened: a sprint belongs to the script it was started in. */
  reset(): void;
}

export function initWriting(host: AppHost & { flush(): void }): WritingUi {
  const chip = document.querySelector<HTMLButtonElement>('#sprint')!;
  let sprint: { until: number; minutes: number; words: number; timer: number } | null = null;
  let choice = Number(localStorage.getItem('kinotura:sprint')) || 25;
  let dlg: HTMLDialogElement | null = null;

  const log = (): WritingLog | undefined => host.script()?.writing;
  const today = () => lastDays(log(), Date.now(), 1)[0];

  function renderCard(): void {
    const el = document.getElementById('writing');
    if (!el) return;
    const d = today();
    const g = log()?.goal;
    const done = goalDone(log(), d);
    el.querySelector('b')!.textContent = g ? (done >= 1 ? 'Target hari ini tercapai' : `Hari ini ${num(g.unit === 'words' ? d.w : d.m)} dari ${num(g.amount)} ${g.unit === 'words' ? 'kata' : 'menit'}`) : d.w || d.m ? `Hari ini ${num(d.w)} kata` : 'Target dan sprint menulis';
    el.querySelector('small')!.textContent = g && g.unit === 'minutes' ? `${num(d.w)} kata` : d.m ? `${d.m} menit menulis` : 'Ketuk untuk mengatur target harian';
    const bar = el.querySelector<HTMLElement>('.wr-bar')!;
    bar.hidden = !g;
    (bar.firstElementChild as HTMLElement).style.width = pct(done);
  }

  // ---------- sprint ----------
  const stopSprint = () => {
    if (sprint) window.clearInterval(sprint.timer);
    sprint = null;
  };
  const tick = () => {
    if (!sprint) return;
    const left = Math.max(0, Math.round((sprint.until - Date.now()) / 1000));
    chip.querySelector('b')!.textContent = clock(left);
    chip.querySelector('small')!.textContent = `${num(sprint.words)} kata`;
    if (left) return;
    host.flush(); // the last words typed count too
    const { words, minutes } = sprint;
    stopSprint();
    chip.classList.add('over');
    chip.querySelector('b')!.textContent = 'Selesai';
    chip.querySelector('small')!.textContent = `${num(words)} kata`;
    host.say(`Sprint ${minutes} menit selesai: ${num(words)} kata.`, 7000);
  };
  const startSprint = (minutes: number) => {
    stopSprint();
    localStorage.setItem('kinotura:sprint', String(minutes));
    sprint = { until: Date.now() + minutes * 60_000, minutes, words: 0, timer: window.setInterval(tick, 1000) };
    chip.hidden = false;
    chip.classList.remove('over');
    tick();
  };
  chip.addEventListener('click', () => {
    if (!sprint) {
      chip.hidden = true;
      return;
    }
    open();
  });

  // ---------- the dialog ----------
  const draw = () => {
    const box = dlg?.querySelector<HTMLElement>('.wr-body');
    if (!box) return;
    const l = log();
    const days = lastDays(l, Date.now(), 14);
    const d = days[13];
    const g = l?.goal;
    const unit = g?.unit ?? 'words';
    const val = (x: { w: number; m: number }) => (unit === 'words' ? x.w : x.m);
    const max = Math.max(...days.map(val), g?.amount ?? 0, 1);
    const run = streak(l, Date.now());
    const written = days.filter((x) => x.w || x.m);
    const avg = written.length ? Math.round(written.reduce((n, x) => n + val(x), 0) / written.length) : 0;
    const word = unit === 'words' ? 'kata' : 'menit';
    const name = (k: string) => new Date(`${k}T12:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
    box.innerHTML = `
      <div class="pp-tiles">
        <div><strong>${num(d.w)}</strong><span>kata hari ini</span></div>
        <div><strong>${num(d.m)}</strong><span>menit hari ini</span></div>
        <div><strong>${run}</strong><span>${run === 1 ? 'hari menulis' : 'hari berturut-turut'}</span></div>
      </div>
      <h3>Target harian</h3>
      <div class="seg" role="radiogroup" aria-label="Target harian">${([['', 'Tanpa target'], ['words', 'Kata'], ['minutes', 'Menit']] as const).map(([v, t]) => `<button type="button" role="radio" data-goal="${v}" aria-checked="${v === (g?.unit ?? '')}">${t}</button>`).join('')}</div>
      ${g ? `<div class="st-line"><span>${unit === 'words' ? 'Kata' : 'Menit'} per hari</span>${stepper('goal', g.amount, `target ${word}`, unit === 'words' ? 50 : 5)}</div>` : ''}
      <h3>14 hari terakhir</h3>
      <div class="wr-chart" role="img" aria-label="${word} per hari, 14 hari terakhir, rata-rata ${num(avg)} di hari menulis">
        ${g ? `<span class="wr-goal" style="bottom:${pct(g.amount / max)}"></span>` : ''}
        ${days.map((x, i) => `<span class="wr-day${i === 13 ? ' now' : ''}" tabindex="0" data-tip="${name(x.day)}: ${num(x.w)} kata, ${num(x.m)} menit"><i style="height:${pct(val(x) / max)}"></i></span>`).join('')}
      </div>
      <p class="note wr-tip">${written.length ? `Rata-rata ${num(avg)} ${word} di hari kamu menulis${g ? '. Garis putus-putus adalah targetnya' : ''}.` : 'Grafik mulai terisi begitu kamu menulis.'}</p>
      <h3>Sprint</h3>
      ${
        sprint
          ? `<div class="st-line"><span>Sprint ${sprint.minutes} menit sedang berjalan</span><button type="button" class="danger" data-do="stop">Hentikan</button></div>`
          : `<div class="seg" role="radiogroup" aria-label="Lama sprint">${SPRINTS.map((m) => `<button type="button" role="radio" data-min="${m}" aria-checked="${m === choice}">${m} menit</button>`).join('')}</div>
             <button type="button" class="primary wide" data-do="start">${icon('timer')} Mulai sprint</button>
             <p class="note">Sisa waktu dan jumlah kata tampil di bar atas selama kamu menulis.</p>`
      }
      <p class="note">Dihitung untuk naskah ini saja. Teks yang ditempel tidak dihitung sebagai tulisan.</p>`;
  };
  const setGoal = (g: WritingLog['goal']) => {
    const { goal: _old, ...rest } = log() ?? { days: {} };
    host.patch({ writing: g ? { ...rest, goal: g } : rest });
    draw();
    renderCard();
  };

  function open(): void {
    host.flush();
    dlg?.remove();
    const d = (dlg = document.createElement('dialog'));
    d.className = 'sheet wr-sheet';
    d.innerHTML = `<div class="sheet-body"><div class="sheet-head"><h2>Target &amp; sprint</h2><button type="button" class="ib" data-x aria-label="Tutup">${icon('close')}</button></div><div class="wr-body"></div></div>`;
    d.addEventListener('close', () => {
      d.remove();
      if (dlg === d) dlg = null;
    });
    const tip = (e: Event) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('.wr-day')?.dataset.tip;
      if (t) d.querySelector('.wr-tip')!.textContent = t;
    };
    d.addEventListener('pointerover', tip);
    d.addEventListener('focusin', tip);
    d.addEventListener('change', (e) => {
      const t = e.target as HTMLInputElement;
      const g = log()?.goal;
      if (t.name === 'goal' && g) setGoal({ ...g, amount: Math.min(99_999, Math.max(1, Number(t.value.replace(/\D/g, '')) || g.amount)) });
    });
    d.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === d || t.closest('[data-x]')) return d.close();
      const b = t.closest<HTMLElement>('button');
      if (!b) return;
      const g = log()?.goal;
      if (b.dataset.goal !== undefined) return setGoal(b.dataset.goal === 'words' ? { unit: 'words', amount: 500 } : b.dataset.goal === 'minutes' ? { unit: 'minutes', amount: 30 } : undefined);
      if (b.dataset.by && g) {
        const step = g.unit === 'words' ? 50 : 5;
        return setGoal({ ...g, amount: Math.min(99_999, Math.max(step, g.amount + Number(b.dataset.by) * step)) });
      }
      if (b.dataset.min) {
        choice = Number(b.dataset.min);
        return draw();
      }
      if (b.dataset.do === 'start') {
        startSprint(choice);
        d.close();
        host.say(`Sprint ${choice} menit dimulai. Selamat menulis.`);
      }
      if (b.dataset.do === 'stop') {
        stopSprint();
        chip.hidden = true;
        draw();
      }
    });
    document.body.appendChild(d);
    draw();
    host.showDialog(d);
  }

  return {
    wrote(words) {
      if (sprint) {
        sprint.words += words;
        tick();
      }
      renderCard();
    },
    renderCard,
    open,
    reset() {
      stopSprint();
      chip.hidden = true;
    },
  };
}
