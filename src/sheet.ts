// A full-page screen beside the rail, like Cards and Story Map: opens from its rail button, closes with ✕, Esc or the
// phone's Back button, and is never redrawn under a finger or while something is being typed in it.

import type { EditorView } from 'prosemirror-view';
import { BackLayer } from './back';
import type { Layout } from './layout/paginate';
import type { Paragraph, PrintSettings, Script } from './model/types';
import { PendingWrites } from './pending';
import { showTip } from './tips';

/** What every screen needs from the app. */
export interface AppHost {
  view(): EditorView | undefined;
  paragraphs(): Paragraph[];
  layout(): Layout | undefined;
  print(): PrintSettings;
  script(): Script | undefined;
  /** Change Kinotura's own data of the script (not its text) and save it. */
  patch(p: Partial<Script>): void;
  jump(para: number): void;
  say(msg: string, ms?: number): void;
  showDialog(d: HTMLDialogElement): void;
}

export interface Screen {
  open(): void;
  close(): void;
  refresh(): void;
  flush(): void;
  isOpen(): boolean;
}

export interface SheetParts {
  root: HTMLElement;
  /** Filled by `render`. */
  body: HTMLElement;
  scroller: HTMLElement;
  pending: PendingWrites;
  /** Draw again, keeping the scroll position. */
  draw(): void;
  /** Draw again when nothing is being pressed or typed. */
  drawSoon(): void;
  close(): void;
}

export function makeSheet(id: string, host: Pick<AppHost, 'view'>, build: (s: SheetParts) => { render(): void; onOpen?(): void }): Screen {
  const root = document.querySelector<HTMLElement>(`#${id}`)!;
  const body = root.querySelector<HTMLElement>('.story-body')!;
  const scroller = root.querySelector<HTMLElement>('.cards-scroll')!;
  const railBtn = () => document.querySelector(`.rail [data-rail="${id}"]`);
  const pending = new PendingWrites();
  const back = new BackLayer(() => close());
  let pressing = false;
  let waiting = false;
  let timer: number | undefined;
  const typing = () => {
    const a = document.activeElement;
    return !!a && body.contains(a) && a.matches('input:not([type="checkbox"]):not([type="radio"]), textarea');
  };

  const draw = () => {
    waiting = false;
    const top = scroller.scrollTop;
    const left = scroller.scrollLeft;
    parts.render();
    scroller.scrollTop = top;
    scroller.scrollLeft = left;
  };
  const drawSoon = () => {
    waiting = true;
    window.clearTimeout(timer);
    if (pressing) return;
    timer = window.setTimeout(() => {
      if (waiting && !root.hidden && !typing()) draw();
    }, 120);
  };
  const lifted = () => {
    pressing = false;
    if (waiting) drawSoon();
  };
  root.addEventListener('pointerdown', () => (pressing = true), true);
  window.addEventListener('pointerup', lifted, true);
  window.addEventListener('pointercancel', lifted, true);
  body.addEventListener('focusout', () => waiting && drawSoon());

  function close(): void {
    if (root.hidden) return;
    pending.flush();
    back.closed();
    railBtn()?.setAttribute('aria-pressed', 'false');
    root.hidden = true;
    document.body.classList.remove('cards-open');
    // On touch screens focusing the editor would bring the keyboard up.
    if (matchMedia('(pointer: fine)').matches) host.view()?.focus();
  }
  root.querySelector('.cards-close')!.addEventListener('click', close);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented) close();
  });
  const parts = build({ root, body, scroller, pending, draw, drawSoon, close });

  return {
    open() {
      parts.onOpen?.();
      back.opened();
      railBtn()?.setAttribute('aria-pressed', 'true');
      root.hidden = false;
      document.body.classList.add('cards-open');
      draw();
      showTip(root);
      scroller.scrollTop = 0;
      scroller.scrollLeft = 0;
    },
    close,
    refresh() {
      if (!root.hidden) drawSoon();
    },
    flush: () => pending.flush(),
    isOpen: () => !root.hidden,
  };
}
