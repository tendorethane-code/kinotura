// Drag cards between and inside columns with a finger, pen or mouse: only from a handle, so the page still scrolls.
// Shows a line where the card will land, and scrolls when the pointer nears an edge.

export interface DragOptions {
  /** Selector of the handle inside an item. */
  handle: string;
  /** Items carry data-id. */
  item: string;
  /** Containers carry data-group. */
  group: string;
  scroller: HTMLElement;
  /** `before` = the item it was dropped in front of; null = at the end of the group. */
  drop(id: string, group: string, before: string | null): void;
}

export function dragSort(root: HTMLElement, o: DragOptions): void {
  let drag: { id: string; src: HTMLElement; ghost: HTMLElement; line: HTMLElement; dx: number; dy: number; x: number; y: number; raf: number; moved: boolean } | null = null;

  const place = () => {
    if (!drag) return;
    const { x, y } = drag;
    let best: HTMLElement | null = null;
    let far = Infinity;
    for (const g of root.querySelectorAll<HTMLElement>(o.group)) {
      const r = g.getBoundingClientRect();
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < far) {
        far = d;
        best = g;
      }
    }
    if (!best) return;
    const items = [...best.querySelectorAll<HTMLElement>(o.item)].filter((el) => el !== drag!.src && el.closest(o.group) === best);
    const next = items.find((el) => {
      const r = el.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    if (next) next.before(drag.line);
    else if (items.length) items[items.length - 1].after(drag.line);
    else best.appendChild(drag.line);
  };

  const tick = () => {
    if (!drag) return;
    const r = o.scroller.getBoundingClientRect();
    const edge = 56;
    const push = (at: number, lo: number, hi: number) => (at < lo + edge ? -(lo + edge - at) / 5 : at > hi - edge ? (at - hi + edge) / 5 : 0);
    const dy = push(drag.y, r.top, r.bottom);
    const dx = push(drag.x, r.left, r.right);
    if (drag.moved && (dx || dy)) {
      o.scroller.scrollBy(dx, dy);
      place();
    }
    drag.raf = requestAnimationFrame(tick);
  };

  const end = (commit: boolean) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    const group = d.line.closest<HTMLElement>(o.group);
    let next = d.line.nextElementSibling as HTMLElement | null;
    while (next && (!next.matches(o.item) || next === d.src)) next = next.nextElementSibling as HTMLElement | null;
    d.line.remove();
    d.ghost.remove();
    d.src.classList.remove('dragging');
    document.body.classList.remove('drag-on');
    if (commit && d.moved && group) o.drop(d.id, group.dataset.group!, next?.dataset.id ?? null);
  };

  root.addEventListener('pointerdown', (e) => {
    const h = (e.target as HTMLElement).closest<HTMLElement>(o.handle);
    const src = h?.closest<HTMLElement>(o.item);
    if (!h || !src || e.button || drag) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    const r = src.getBoundingClientRect();
    const ghost = src.cloneNode(true) as HTMLElement;
    ghost.classList.add('drag-ghost');
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    const line = document.createElement('div');
    line.className = 'drop-line';
    drag = { id: src.dataset.id!, src, ghost, line, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, raf: 0, moved: false };
    drag.raf = requestAnimationFrame(tick);
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!drag.moved) {
      const r = drag.src.getBoundingClientRect();
      if (Math.hypot(e.clientX - r.left - drag.dx, e.clientY - r.top - drag.dy) < 5) return;
      drag.moved = true;
      drag.src.classList.add('dragging');
      document.body.classList.add('drag-on');
      document.body.appendChild(drag.ghost);
    }
    drag.ghost.style.transform = `translate(${drag.x - drag.dx - parseFloat(drag.ghost.style.left)}px, ${drag.y - drag.dy - parseFloat(drag.ghost.style.top)}px)`;
    place();
  });
  root.addEventListener('pointerup', () => end(true));
  root.addEventListener('pointercancel', () => end(false));
  window.addEventListener('keydown', (e) => {
    if (drag && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      end(false);
    }
  }, true);
}
