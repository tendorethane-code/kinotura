import type { Paragraph } from './types';

// Revision sets, in the order productions use them (Final Draft names; Indonesian labels).
export interface RevisionSet {
  id: number;
  label: string;
  fdxName: string;
  color: string;
  /** Colour of a page printed for this set. */
  paper: string;
}

export const REVISION_SETS: RevisionSet[] = [
  { id: 1, label: 'Biru', fdxName: 'Blue', color: '#3f6fd1', paper: '#d6e4f7' },
  { id: 2, label: 'Merah muda', fdxName: 'Pink', color: '#d9649a', paper: '#fadbe7' },
  { id: 3, label: 'Kuning', fdxName: 'Yellow', color: '#c9a400', paper: '#fdf3bd' },
  { id: 4, label: 'Hijau', fdxName: 'Green', color: '#2f9a5d', paper: '#d5efdb' },
  { id: 5, label: 'Emas', fdxName: 'Goldenrod', color: '#c48a12', paper: '#f8dea0' },
  { id: 6, label: 'Krem', fdxName: 'Buff', color: '#b59a6a', paper: '#f2e6cb' },
  { id: 7, label: 'Salem', fdxName: 'Salmon', color: '#e2735a', paper: '#fbd6c8' },
  { id: 8, label: 'Ceri', fdxName: 'Cherry', color: '#b8243f', paper: '#f6c3cb' },
  { id: 9, label: 'Cokelat muda', fdxName: 'Tan', color: '#9a7350', paper: '#e6d5bd' },
];

export const revisionSet = (id?: number) => REVISION_SETS.find((r) => r.id === id);

/** The paragraph without any revision mark: its own and the per-run RevisionIDs from a .fdx. */
export function clearRevision(p: Paragraph): Paragraph {
  const { revision: _r, ...rest } = p;
  return {
    ...rest,
    runs: p.runs.map((run) => {
      if (!run.extra || !('RevisionID' in run.extra)) return run;
      const { RevisionID: _id, ...extra } = run.extra;
      const { extra: _e, ...plain } = run;
      return Object.keys(extra).length ? { ...plain, extra } : plain;
    }),
  };
}
