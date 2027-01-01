// This device, for telling copies of one script apart. Every save counts for the device it was made on, so two copies
// can be compared without trusting clocks: one is older, one is newer, or both were changed.

import { hash } from './model/production';
import { newId, paragraphText, type Script } from './model/types';
import type { ExportKind, StoredScript } from './storage/db';

const KEY = 'kinotura:device';

export function deviceId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) localStorage.setItem(KEY, (id = newId().slice(0, 8)));
  return id;
}

/** What people call it. An iPad says it is a Mac; it has a touch screen. */
export function deviceName(ua = navigator.userAgent, touch = navigator.maxTouchPoints): string {
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'HP Android' : 'tablet Android';
  if (/Windows/.test(ua)) return 'laptop Windows';
  if (/Macintosh/.test(ua)) return 'Mac';
  return /Linux|CrOS/.test(ua) ? 'komputer Linux' : 'perangkat lain';
}

/** The script was changed here and now. */
export function touched(rec: StoredScript): void {
  const id = deviceId();
  rec.updatedAt = Date.now();
  rec.edits = { ...rec.edits, [id]: (rec.edits?.[id] ?? 0) + 1 };
  rec.by = { id, name: deviceName() };
}

/** What is printed: changes when the text does, not when a comment or a colour does. */
export const textState = (s: Pick<Script, 'paragraphs'>): string => hash(s.paragraphs.map((p) => `${p.type}:${paragraphText(p)}`).join('\n'));

export const exported = (rec: StoredScript, kind: ExportKind, now = Date.now()): NonNullable<StoredScript['exports']> => ({ ...rec.exports, [kind]: { at: now, text: textState(rec.script) } });
