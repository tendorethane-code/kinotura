// Where the words a comment is about stand in their paragraph. They are found again by what stands around them, never
// by taking the first place with the same words: with "Aku tahu. Aku tahu." a comment on the second one stays there.

export interface Span {
  /** Offset in the paragraph when last seen. */
  from: number;
  /** The words as they are now (Comment.quote keeps them as they were). */
  text: string;
  /** What stands just before and after, up to CONTEXT characters; EDGE where the paragraph begins or ends. */
  before: string;
  after: string;
}

const CONTEXT = 24;
const EDGE = '\u0002';

const beforeOf = (text: string, at: number) => `${at <= CONTEXT ? EDGE : ''}${text.slice(Math.max(0, at - CONTEXT), at)}`;
const afterOf = (text: string, at: number) => `${text.slice(at, at + CONTEXT)}${at + CONTEXT >= text.length ? EDGE : ''}`;

export const spanOf = (text: string, from: number, to: number): Span => ({ from, text: text.slice(from, to), before: beforeOf(text, from), after: afterOf(text, to) });

/** Equal characters going outward from the words: at the end of the text before, at the start of the text after. */
function shared(a: string, b: string, fromEnd: boolean): number {
  let n = 0;
  while (n < a.length && n < b.length && (fromEnd ? a[a.length - 1 - n] === b[b.length - 1 - n] : a[n] === b[n])) n++;
  return n;
}

function places(text: string, words: string): number[] {
  const out: number[] = [];
  for (let i = words ? text.indexOf(words) : -1; i >= 0; i = text.indexOf(words, i + 1)) out.push(i);
  return out;
}

/** Long enough to be recognised without anything around it. */
const telling = (words: string) => words.length >= 8 || (words.match(/\S+/g)?.length ?? 0) >= 3;

/** `gone`: those words are not here any more. `unsure`: they are, but which ones is anyone's guess. */
export type Found = [number, number] | 'gone' | 'unsure';

/** How many open comments are about words that changed, are gone, or could be in several places. */
export function astray(comments: readonly { para: string; quote?: string; span?: Span; done?: boolean }[], textOf: (para: string) => string | undefined): number {
  return comments.filter((c) => {
    if (c.done) return false;
    const text = textOf(c.para);
    if (text === undefined) return true;
    if (!c.quote) return false;
    const at = locate(text, c.span, c.quote);
    return typeof at === 'string' || text.slice(...at) !== c.quote;
  }).length;
}

export function locate(text: string, span: Span | undefined, quote: string | undefined): Found {
  const words = span?.text || quote;
  if (!words) return 'gone';
  const at = places(text, words);
  if (!at.length) return 'gone';
  let hit: number;
  if (!span) {
    // A comment from before places were kept: only when there is no choice.
    if (at.length > 1) return 'unsure';
    hit = at[0];
  } else {
    const scored = at
      .map((i) => {
        const b = beforeOf(text, i);
        const a = afterOf(text, i + words.length);
        return { i, n: shared(b, span.before, true) + shared(a, span.after, false), exact: b === span.before && a === span.after };
      })
      .sort((x, y) => y.n - x.n);
    const [best, next] = scored;
    // The paragraph is as it was, so the offset decides between places that look alike on both sides.
    const same = scored.find((s) => s.exact && s.i === span.from);
    if (same) hit = same.i;
    else if (next && next.n === best.n) return 'unsure';
    else if (!telling(words) && best.n < Math.min(4, span.before.length + span.after.length)) return 'gone'; // "pintu" in an entirely different sentence
    else hit = best.i;
  }
  // Words that were cut short or changed and are now back: take the whole quote again.
  if (span && quote && quote !== words) {
    const back = places(text, quote).find((i) => i <= hit && i + quote.length >= hit + words.length);
    if (back !== undefined) return [back, back + quote.length];
  }
  return [hit, hit + words.length];
}
