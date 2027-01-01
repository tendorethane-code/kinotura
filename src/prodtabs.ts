// What the tabs of the Produksi screen share: the numbers they show, and saving with undo.

import type { CastRow, SceneRow } from './model/production';
import type { Paragraph, Production } from './model/types';
import type { AppHost, SheetParts } from './sheet';

export interface ProdData {
  prod: Production;
  rows: SceneRow[];
  ps: Paragraph[];
  cast: CastRow[];
}

export interface ProdCtx {
  host: AppHost;
  s: SheetParts;
  /** As it is now. */
  get(): ProdData;
  /** Save, and draw again unless a field is being typed in. */
  set(p: Production, o?: { quiet?: boolean }): void;
  /** Share or download a file. */
  give(kind: GiveKind, dayId?: string): Promise<boolean>;
  go(tab: 'script' | 'breakdown' | 'schedule' | 'sheet', day?: string): void;
}
export type GiveKind = 'breakdown-pdf' | 'breakdown-csv' | 'schedule-pdf' | 'schedule-csv' | 'dood-pdf' | 'ics' | 'sheet-pdf';

export interface Tab {
  html(d: ProdData): string;
  click?(b: HTMLElement, d: ProdData): void | Promise<void>;
  /** A field was changed: `key` is its data-f. */
  field?(key: string, value: string, d: ProdData): Production | null;
  ready?(): void;
  reset?(): void;
}

/** "6.30", "630", "06:30" → "06:30"; anything else ''. */
export function toTime(v: string): string {
  const m = /^\s*(\d{1,2})(?:[:.,\s]?(\d{2}))?\s*$/.exec(v);
  if (!m) return '';
  const [h, min] = [Number(m[1]), Number(m[2] ?? 0)];
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : '';
}
