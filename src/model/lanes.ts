// The structure strip above the script: acts, sequences, beats and scenes side by side on one page ruler. Everything in
// it is worked out from the Story Map, the Beat Board and the page layout; it stores nothing of its own.

import { beatLength, beatsInOrder } from './beats';
import type { StoryMap } from './structure';
import type { Beat, Plot, StoryStructure } from './types';

export interface LaneBlock {
  id: string;
  title: string;
  /** In eighths of a page. */
  start: number;
  length: number;
  color?: string;
  /** Paragraph to go to; undefined = not written yet. */
  para?: number;
  /** Planned, not written. */
  plan: boolean;
  number?: string;
}

export interface LaneRow {
  kind: 'act' | 'seq' | 'beat' | 'scene';
  /** Plot.id for a beat row; '' = beats without one. */
  id: string;
  label: string;
  color?: string;
  blocks: LaneBlock[];
}

const PAGE = 8;

export function laneRows(map: StoryMap, structure: StoryStructure | undefined, beats: Beat[] = [], plots: Plot[] = []): { span: number; rows: LaneRow[] } {
  const rows: LaneRow[] = [];
  const startOf = new Map<string, number>();
  const colorOf = (k: number) => map.parts.slice(0, k + 1).reverse().find((p) => p.part.level === 'act')?.part.color;
  for (const level of ['act', 'seq'] as const) {
    const blocks: LaneBlock[] = [];
    // A part without a starting scene stands where the script still has to go: never over pages already written.
    let free = map.total;
    map.parts.forEach((p, k) => {
      if (p.part.level !== level) return;
      const written = p.scene >= 0;
      // Passed over: a later part has begun, so this one has no pages left to stand on.
      if (!written && map.parts.slice(k + 1).some((x) => x.scene >= 0)) return;
      const start = written ? p.start : Math.max(free, (p.targetStart ?? 0) * PAGE);
      const length = written ? p.length : (p.target ?? 0) * PAGE;
      startOf.set(p.part.id, start);
      if (!written) free = start + length;
      if (!length) return;
      blocks.push({ id: p.part.id, title: p.part.title, start, length, color: colorOf(k), para: written ? map.scenes[p.scene].para : undefined, plan: !written });
    });
    if (blocks.length) rows.push({ kind: level, id: level, label: level === 'act' ? 'Act' : 'Sequence', blocks });
  }

  const known = new Set(plots.map((p) => p.id));
  const order = beatsInOrder(beats, structure);
  for (const plot of [...plots, undefined]) {
    const mine = order.filter((b) => (b.plot && known.has(b.plot) ? b.plot : undefined) === plot?.id);
    const real = mine.map((b) => ({ b, ...beatLength(b, map) }));
    // Where the next written beat of this row begins: a planned one may not run over it.
    const ahead = real.map((_, i) => Math.min(Infinity, ...real.slice(i + 1).filter((x) => x.scenes.length).map((x) => x.scenes[0].start)));
    let at = 0;
    const blocks = real.map(({ b, scenes }, i): LaneBlock => {
      const base = { id: b.id, title: b.title || b.text || 'Beat tanpa judul', color: b.color ?? plot?.color };
      if (scenes.length) {
        const last = scenes[scenes.length - 1];
        const start = scenes[0].start;
        at = Math.max(at, last.start + last.length);
        return { ...base, start, length: last.start + last.length - start, para: scenes[0].para, plan: false };
      }
      const start = Math.max(at, startOf.get(b.part ?? '') ?? 0);
      const length = Math.max(2, Math.min((b.pages ?? 1) * PAGE, ahead[i] > start ? ahead[i] - start : Infinity));
      at = start + length;
      return { ...base, start, length, plan: true };
    });
    if (blocks.length) rows.push({ kind: 'beat', id: plot?.id ?? '', label: plot?.name ?? 'Beats', color: plot?.color, blocks });
  }

  rows.push({
    kind: 'scene',
    id: 'scene',
    label: 'Scene',
    blocks: map.scenes.map((s) => ({ id: s.id, title: s.heading || '(scene tanpa heading)', number: s.number, start: s.start, length: s.length, color: s.color ?? map.parts[s.act]?.part.color, para: s.para, plan: false })),
  });
  const span = Math.max(PAGE, map.total, map.target * PAGE, ...rows.flatMap((r) => r.blocks.map((b) => b.start + b.length)));
  return { span, rows };
}

export interface StructureLine {
  level: 'act' | 'seq';
  title: string;
  color: string;
  /** Paragraphs it covers: from, up to (not including) to. */
  from: number;
  to: number;
}

/** The lines in the margin of the script and the PDF: one per act and sequence that has a starting scene. */
export function structureLines(map: StoryMap, paragraphs: number): StructureLine[] {
  const out: StructureLine[] = [];
  let color = '#7a7a7a';
  for (const p of map.parts) {
    if (p.part.level === 'act') color = /^#[0-9a-f]{6}$/i.test(p.part.color ?? '') ? p.part.color! : '#7a7a7a';
    if (p.scene < 0) continue;
    out.push({ level: p.part.level, title: p.part.title, color, from: map.scenes[p.scene].para, to: map.scenes[p.sceneEnd]?.para ?? paragraphs });
  }
  return out;
}
