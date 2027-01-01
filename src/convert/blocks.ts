// What the writers of Word, RTF and web pages share: the paragraphs with their geometry, scene numbers, and which
// stand side by side.

import { paperOf, paragraphSpec, sceneLabel, specsFor, type ElementSpec, type PaperSize, type Specs } from '../model/elements';
import { titleLines } from '../model/titlepage';
import type { Paragraph, Script, TitleLine } from '../model/types';

export interface DocOptions {
  title: boolean;
  sceneNumbers: boolean;
  pageNumbers: boolean;
}

export interface Block {
  p: Paragraph;
  spec: ElementSpec;
  number?: string;
  /** Side by side: blocks of one pair stand together in the list, column 1 first. */
  pair?: number;
  col?: 1 | 2;
}

export function blocksOf(script: Script, o: DocOptions): { blocks: Block[]; specs: Specs; title: TitleLine[]; paper: PaperSize } {
  const specs = specsFor(script);
  const paper = paperOf(script.print);
  const ps = script.paragraphs;
  const blocks: Block[] = [];
  let scene = 0;
  let pair = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const b = (x: Paragraph, col?: 1 | 2): Block => ({ p: x, spec: paragraphSpec(specs, x), ...(col ? { pair, col } : {}) });
    if (p.dualGroup) {
      const group: Paragraph[] = [];
      let k = i;
      while (k < ps.length && ps[k].dualGroup === p.dualGroup) group.push(ps[k++]);
      const second = group.findIndex((x, n) => n > 0 && x.type === 'character');
      if (second > 0) {
        pair++;
        group.forEach((x, n) => blocks.push(b(x, n < second ? 1 : 2)));
        i = k - 1;
        continue;
      }
    }
    if (p.type === 'video' || p.type === 'audio') {
      const left: Paragraph[] = [];
      const right: Paragraph[] = [];
      let k = i;
      while (ps[k]?.type === 'video') left.push(ps[k++]);
      while (ps[k]?.type === 'audio') right.push(ps[k++]);
      pair++;
      left.forEach((x) => blocks.push(b(x, 1)));
      right.forEach((x) => blocks.push(b(x, 2)));
      i = k - 1;
      continue;
    }
    const block = b(p);
    if (p.type === 'scene') {
      scene++;
      if (o.sceneNumbers) block.number = sceneLabel(p, scene, { ...script.print, sceneNumbers: true });
    }
    blocks.push(block);
  }
  return { blocks, specs, title: o.title ? titleLines(script.titlePage, paper.lines) : [], paper };
}
