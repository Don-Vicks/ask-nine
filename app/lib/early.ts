// Whether the shop said "delivered" well before the day it promised. The contract allows it as soon
// as orders close, and buyers may not be looking yet, so the app tells them.
import { forReal } from "./dates.ts";
import { timeOf } from "./drand.ts";
import type { Preorder, Terms } from "./market.ts";

const DAY = 86_400;
/** From here on it's nearly due, so buyers are expecting it and it isn't early. */
export const NEARLY_DUE = 2 * DAY;
/** The contract sets the first draw for this long after the shop says so. */
const DRAW_DELAY = 60;

/**
 * How many whole days early it would be to say so at `at`. 0 if it isn't early. A share of the making
 * time would let a slow shop off for months, and Stellar doesn't keep when orders closed, so it's plain
 * days. Practice skips the wait on purpose.
 */
export function earlyAt(t: Pick<Terms, "deliver_by" | "answer_secs">, at: number) {
  const before = Number(t.deliver_by) - at;
  return forReal(t) && before > NEARLY_DUE ? Math.floor(before / DAY) : 0;
}

/**
 * How many days early the shop said it was delivered, or 0. A preorder only has its latest draw's
 * round, so from the second on, this needs the first one's. Without it, it says nothing. The second
 * is set while there's still only one group on record.
 */
export const daysEarly = (p: Preorder, first = p.batches > (p.status === "Drawing" ? 0 : 1) ? 0n : p.round) =>
  first ? earlyAt(p.terms, timeOf(Number(first)) - DRAW_DELAY) : 0;
