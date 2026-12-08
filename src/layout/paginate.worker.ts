// Pagination off the main thread: a long script (130+ pages) takes tens of milliseconds to lay out
// on a phone, which would otherwise freeze typing for a moment after every pause.

import { paginate, type LayoutOptions } from './paginate';
import type { Paragraph } from '../model/types';

export interface PaginateRequest {
  seq: number;
  paragraphs: Paragraph[];
  opts: LayoutOptions;
}

self.onmessage = (e: MessageEvent<PaginateRequest>) => {
  const { seq, paragraphs, opts } = e.data;
  const layout = paginate(paragraphs, opts);
  (self as unknown as Worker).postMessage({ seq, layout });
};
