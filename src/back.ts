/**
 * The Back button (or back gesture) on Android closes what is on top (Cards, the drawer, the title page or a note)
 * instead of leaving the app. Uses the browser's CloseWatcher, which already does this for <dialog>, so the order is
 * right when a dialog is open over Cards. Where it does not exist (iPad, older browsers) nothing changes.
 */
interface Watcher {
  onclose: (() => void) | null;
  destroy(): void;
}

/** One layer that Back can close. `opened()` and `closed()` may be called repeatedly; only changes count. */
export class BackLayer {
  private watcher: Watcher | undefined;

  constructor(
    private close: () => void,
    private create: () => Watcher | undefined = nativeWatcher,
  ) {}

  opened(): void {
    if (this.watcher) return;
    const w = this.create();
    if (!w) return;
    this.watcher = w;
    w.onclose = () => {
      // The browser has ended this watcher: forget it first, so close() → closed() does not touch it again.
      if (this.watcher !== w) return;
      this.watcher = undefined;
      this.close();
    };
  }

  closed(): void {
    const w = this.watcher;
    this.watcher = undefined;
    w?.destroy();
  }

  set(open: boolean): void {
    if (open) this.opened();
    else this.closed();
  }
}

function nativeWatcher(): Watcher | undefined {
  // Touch devices only: with a keyboard, Esc would otherwise close a note while writing in it.
  if (!('CloseWatcher' in window) || !matchMedia('(pointer: coarse)').matches) return undefined;
  try {
    return new (window as unknown as { CloseWatcher: new () => Watcher }).CloseWatcher();
  } catch {
    return undefined;
  }
}
