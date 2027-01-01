// Comments written on two devices, or by two people, put together. Only comments: the text of a script is never merged.
//
// Every change to a comment raises its `rev`; its words and its done mark each remember the rev they last changed at, so
// marking a comment done on one side and correcting a typo on the other both survive. Counting instead of comparing
// clocks: a device whose clock is wrong cannot win from newer work. A deleted comment leaves its id behind in
// Script.gone, otherwise an older copy of the script would bring it back.

import type { Comment, Script } from './types';

type Reply = NonNullable<Comment['replies']>[number];

/** A changed copy of a comment. */
export function changed(c: Comment, p: { text?: string; done?: boolean; reply?: Reply }): Comment {
  const rev = (c.rev ?? 0) + 1;
  const done = p.reply ? undefined : 'done' in p ? p.done || undefined : c.done; // an answer opens it again
  const out: Comment = {
    ...c,
    rev,
    ...(p.text !== undefined ? { text: p.text, textRev: rev } : {}),
    ...(!!done !== !!c.done ? { done, doneRev: rev } : {}),
    ...(p.reply ? { replies: [...(c.replies ?? []), p.reply] } : {}),
  };
  if (!out.done) delete out.done;
  return out;
}

/** What is left behind for a deleted comment. */
export const buried = (gone: Script['gone'], c: Comment): Script['gone'] => ({ ...gone, [c.id]: (c.rev ?? 0) + 1 });

interface Side {
  comments?: Comment[];
  gone?: Script['gone'];
}
export interface Merged {
  comments: Comment[] | undefined;
  gone: Script['gone'];
  /** Comments and replies that `mine` did not have. */
  news: number;
}

function one(a: Comment, b: Comment): Comment {
  const replies = new Map((a.replies ?? []).map((r) => [r.id, r]));
  for (const r of b.replies ?? []) if (!replies.has(r.id)) replies.set(r.id, r);
  const ta = a.textRev ?? 0;
  const tb = b.textRev ?? 0;
  let words = tb > ta ? b : a;
  if (ta === tb && a.text !== b.text) {
    // Rewritten on both sides: neither may vanish. The same one wins on both devices; the other becomes a reply.
    words = a.text > b.text ? a : b;
    const other = words === a ? b : a;
    const id = `${a.id}~${ta}`;
    if (!replies.has(id)) replies.set(id, { id, text: other.text, at: other.at, ...(other.author ? { author: other.author } : {}), ...(other.role ? { role: other.role } : {}) });
  }
  const da = a.doneRev ?? 0;
  const db = b.doneRev ?? 0;
  const done = da === db ? !!a.done && !!b.done : da > db ? a.done : b.done; // unclear = still to be looked at
  const out: Comment = { ...a, text: words.text };
  for (const [k, v] of Object.entries({ rev: Math.max(a.rev ?? 0, b.rev ?? 0), textRev: Math.max(ta, tb), doneRev: Math.max(da, db) })) if (v) out[k as 'rev'] = v;
  if (done) out.done = true;
  else delete out.done;
  if (replies.size) out.replies = [...replies.values()].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1));
  return out;
}

/** `mine` with everything of `theirs` in it. The place of a comment both have stays as `mine` has it. */
export function mergeComments(mine: Side, theirs: Side): Merged {
  const gone: Record<string, number> = { ...mine.gone };
  for (const [id, rev] of Object.entries(theirs.gone ?? {})) gone[id] = Math.max(gone[id] ?? 0, rev);
  // Changed after, or at the same time as, it was deleted elsewhere: kept.
  const alive = (c: Comment) => gone[c.id] === undefined || (c.rev ?? 0) >= gone[c.id];
  const other = new Map((theirs.comments ?? []).map((c) => [c.id, c]));
  const have = new Map((mine.comments ?? []).map((c) => [c.id, c]));
  const all = [...(mine.comments ?? []).map((c) => (other.has(c.id) ? one(c, other.get(c.id)!) : c)), ...(theirs.comments ?? []).filter((c) => !have.has(c.id))].filter(alive);
  for (const c of all) delete gone[c.id];
  const news = all.reduce((n, c) => {
    const was = have.get(c.id);
    return n + (was ? (c.replies?.length ?? 0) - (was.replies?.length ?? 0) : 1);
  }, 0);
  return { comments: all.length ? all : undefined, gone: Object.keys(gone).length ? gone : undefined, news };
}
