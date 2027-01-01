import { sceneLabel } from './model/elements';
import type { Paragraph, PrintSettings } from './model/types';

/**
 * "Lanjut nulis": where the writer was, per script. Pure logic, kept apart from the UI so the timing
 * rules can be tested with fake timers.
 *
 * Rules:
 * - id, paragraph id and index are captured when the write is scheduled, never read when the timer fires
 *   (a script switch in between must not file a position under the wrong script; GPT review).
 * - A pending write for another script is written at once instead of dropped, so A→B→A inside the delay
 *   keeps A's last position.
 * - The paragraph id is stored with the index: edits above the cursor shift the index, the id survives.
 *   If the paragraph is gone, the index is used, clamped to the script.
 */
export interface SavedPosition {
  /** Paragraph id (stable across edits). May be empty for old saves. */
  pid: string;
  /** Paragraph index when saved; fallback when the id no longer exists. */
  index: number;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const POSITION_DELAY = 800;
const KEY = (id: string) => `kinotura:pos:${id}`;

export function parseSaved(raw: string | null): SavedPosition | undefined {
  if (raw === null || raw === '') return undefined;
  // Old saves were the bare index.
  if (/^\d+$/.test(raw)) return { pid: '', index: Number(raw) };
  try {
    const v = JSON.parse(raw) as Partial<SavedPosition>;
    if (typeof v.index !== 'number' || !Number.isFinite(v.index) || v.index < 0) return undefined;
    return { pid: typeof v.pid === 'string' ? v.pid : '', index: Math.floor(v.index) };
  } catch {
    return undefined;
  }
}

export class PositionMemory {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending: { id: string; pos: SavedPosition } | undefined;

  constructor(
    private store: KeyValueStore,
    /** Called after a write lands (e.g. to refresh the "Lanjut nulis" label if the panel is open). */
    private onWrite: (scriptId: string) => void = () => {},
    private delay = POSITION_DELAY,
  ) {}

  schedule(scriptId: string, pos: SavedPosition): void {
    if (this.pending && this.pending.id !== scriptId) this.flush();
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.pending = { id: scriptId, pos: { ...pos } };
    this.timer = setTimeout(() => this.flush(), this.delay);
  }

  /** Write the pending position now (script switch, page hide). */
  flush(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    const p = this.pending;
    this.pending = undefined;
    if (!p) return;
    this.store.setItem(KEY(p.id), JSON.stringify(p.pos));
    this.onWrite(p.id);
  }

  /** Script deleted: drop its pending write and its saved position. */
  forget(scriptId: string): void {
    if (this.pending?.id === scriptId) {
      if (this.timer !== undefined) clearTimeout(this.timer);
      this.timer = undefined;
      this.pending = undefined;
    }
    this.store.removeItem(KEY(scriptId));
  }

  read(scriptId: string): SavedPosition | undefined {
    return parseSaved(this.store.getItem(KEY(scriptId)));
  }
}

export interface ResumeTarget {
  /** Paragraph index to jump to. */
  index: number;
  /** True when the saved paragraph no longer exists and the old index was used instead. */
  approximate: boolean;
  /** Scene the paragraph is in (undefined = before the first scene). */
  scene?: { number: string; heading: string; page?: number };
  /** Text of the paragraph itself, for when there is no scene. */
  text: string;
}

/**
 * Where "Lanjut nulis" should go. Undefined when there is nothing worth offering (no save, or the very
 * start of the script). `print` decides the scene number shown, as in the Scenes panel.
 */
export function resolveResume(
  saved: SavedPosition | undefined,
  ps: readonly Paragraph[],
  pages: ReadonlyMap<number, number> = new Map(),
  print: Pick<PrintSettings, 'sceneNumbers' | 'sceneNumberStart'> = {},
): ResumeTarget | undefined {
  if (!saved || !ps.length) return undefined;
  let index = saved.pid ? ps.findIndex((p) => p.id === saved.pid) : -1;
  const approximate = index < 0;
  if (approximate) index = Math.min(saved.index, ps.length - 1);
  if (index <= 0) return undefined;
  let scene: ResumeTarget['scene'];
  let n = 0;
  for (let i = 0; i <= index; i++) {
    const p = ps[i];
    if (p.type !== 'scene') continue;
    n += 1;
    scene = { number: sceneLabel(p, n, print), heading: textOf(p).toUpperCase() || '(scene tanpa judul)', page: pages.get(i) };
  }
  return { index, approximate, scene, text: textOf(ps[index]).slice(0, 60) };
}

/** Scenes panel highlight: the last scene starting at or before the cursor; -1 before the first scene. */
export function sceneAt(sceneParas: readonly number[], cursor: number): number {
  let best = -1;
  for (let k = 0; k < sceneParas.length; k++) {
    if (sceneParas[k] <= cursor) best = k;
    else break;
  }
  return best;
}

function textOf(p: Paragraph): string {
  return p.runs.map((r) => r.text).join('');
}
