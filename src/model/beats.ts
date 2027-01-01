// Beat Board: the story as beats, placed under the acts and sequences of the Story Map and tied to scenes.

import type { MapScene, StoryMap } from './structure';
import { newId, paragraphText, type Beat, type Paragraph, type StoryStructure } from './types';

export interface BeatGroup {
  /** StoryPart.id, or '' for beats that have no place yet. */
  id: string;
  title: string;
  level: 'act' | 'seq' | 'none';
  beats: Beat[];
}

/** One column per act, each with the act's own beats and one group per sequence. The first column holds the rest. */
export interface BeatColumn {
  id: string;
  title: string;
  color?: string;
  groups: BeatGroup[];
}

export function beatColumns(beats: Beat[], structure: StoryStructure | undefined): BeatColumn[] {
  const parts = structure?.parts ?? [];
  const known = new Set(parts.map((p) => p.id));
  const of = (id: string) => beats.filter((b) => (b.part && known.has(b.part) ? b.part : '') === id);
  const loose: BeatColumn = { id: '', title: parts.length ? 'Belum ditempatkan' : 'Beats', groups: [{ id: '', title: '', level: 'none', beats: of('') }] };
  const cols: BeatColumn[] = [loose];
  for (const p of parts) {
    const g: BeatGroup = { id: p.id, title: p.title, level: p.level, beats: of(p.id) };
    if (p.level === 'act' || cols.length === 1) cols.push({ id: p.id, title: p.title, color: p.color, groups: [g] });
    else cols[cols.length - 1].groups.push(g);
  }
  return cols;
}

/** Beats in the order of the story: by part, then as arranged inside it. Loose beats last. */
export function beatsInOrder(beats: Beat[], structure: StoryStructure | undefined): Beat[] {
  const [loose, ...rest] = beatColumns(beats, structure);
  return [...rest, loose].flatMap((c) => c.groups.flatMap((g) => g.beats));
}

export function addBeat(beats: Beat[], part: string, patch: Partial<Beat> = {}): { beats: Beat[]; beat: Beat } {
  const beat: Beat = { id: newId(), title: '', ...(part ? { part } : {}), ...patch };
  return { beats: [...beats, beat], beat };
}

export function patchBeat(beats: Beat[], id: string, patch: Partial<Beat>): Beat[] {
  return beats.map((b) => {
    if (b.id !== id) return b;
    const next = { ...b, ...patch };
    for (const k of Object.keys(next) as (keyof Beat)[]) if (next[k] === undefined || (k !== 'title' && next[k] === '')) delete next[k];
    return next;
  });
}

export const removeBeat = (beats: Beat[], id: string): Beat[] => beats.filter((b) => b.id !== id);

/** Put a beat in `part` ('' = loose), in front of `before` (null = last there). */
export function moveBeat(beats: Beat[], id: string, part: string, before: string | null): Beat[] {
  const me = beats.find((b) => b.id === id);
  if (!me || before === id) return beats;
  const { part: _old, ...rest } = me;
  const moved: Beat = part ? { ...rest, part } : rest;
  const others = beats.filter((b) => b.id !== id);
  const at = before ? others.findIndex((b) => b.id === before) : -1;
  return at < 0 ? [...others, moved] : [...others.slice(0, at), moved, ...others.slice(at)];
}

/** Pages a beat's scenes take now, in eighths. */
export function beatLength(b: Beat, map: StoryMap): { scenes: MapScene[]; length: number } {
  const scenes = map.scenes.filter((s) => b.scenes?.includes(s.id));
  return { scenes, length: scenes.reduce((n, s) => n + s.length, 0) };
}

/** At most `max` characters, cut between words. */
function clip(t: string, max: number): string {
  return t.length <= max ? t : `${t.slice(0, max).replace(/[\s,;:.]*\s\S*$/, '')}…`;
}

/**
 * Beats without a place go to the act or sequence their first scene is in: a board made before the script was
 * divided into acts sorts itself. Beats the writer placed stay where they are.
 */
export function placeByScenes(beats: Beat[], structure: StoryStructure | undefined, map: StoryMap): Beat[] {
  const known = new Set(structure?.parts.map((p) => p.id));
  return beats.map((b) => {
    if (b.part && known.has(b.part)) return b;
    const s = beatLength(b, map).scenes[0];
    const part = s && (map.parts[s.seq] ?? map.parts[s.act])?.part.id;
    return part ? { ...b, part } : b;
  });
}

/** Beats made from scenes that no beat covers yet, so a written script gets a board at once. */
export function beatsFromScenes(beats: Beat[], ps: Paragraph[], map: StoryMap): Beat[] {
  const covered = new Set(beats.flatMap((b) => b.scenes ?? []));
  const made = map.scenes
    .filter((s) => !covered.has(s.id))
    .map((s): Beat => {
      const card = ps[s.para].card;
      const part = map.parts[s.seq]?.part.id ?? map.parts[s.act]?.part.id;
      let text = card?.summary ?? '';
      for (let i = s.para + 1; !text && i < ps.length && ps[i].type !== 'scene'; i++) if (ps[i].type === 'action') text = clip(paragraphText(ps[i]).trim(), 200);
      return { id: newId(), title: card?.title || s.heading || `Scene ${s.number}`, ...(text ? { text } : {}), ...(card?.color ? { color: card.color } : {}), ...(part ? { part } : {}), scenes: [s.id] };
    });
  return [...beats, ...made];
}

/**
 * Where a new scene for this beat belongs: after the last scene of the nearest earlier beat that has scenes, but
 * always inside the beat's own act or sequence (at its end when no earlier beat there has scenes: in front of its
 * first scene would be the part before). Index in map.scenes the new scene goes in front of.
 */
export function sceneSlot(beat: Beat, beats: Beat[], structure: StoryStructure | undefined, map: StoryMap): number {
  const order = beatsInOrder(beats, structure);
  const at = order.findIndex((b) => b.id === beat.id);
  let slot = -1;
  for (let i = at - 1; i >= 0 && slot < 0; i--) for (const s of beatLength(order[i], map).scenes) slot = Math.max(slot, map.scenes.indexOf(s) + 1);
  const part = map.parts.find((p) => p.part.id === beat.part);
  if (part && part.scene >= 0) return slot <= part.scene ? part.sceneEnd : Math.min(slot, part.sceneEnd);
  return slot < 0 ? map.scenes.length : slot;
}
