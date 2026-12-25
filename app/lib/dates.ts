// The dates a preorder opens with, and how to tell a practice one from a real one.
import { now as clock } from "./clock.ts";
import type { Terms } from "./market.ts";

const DAY = 86_400;
/** Practice buyers get this long to answer. Real ones get days. */
export const PRACTICE_ANSWER_SECS = 90;

export function dates(orderDays: number, deliverDays: number, answerSecs: number) {
  const now = clock();
  return {
    order_by: BigInt(now + orderDays * DAY),
    deliver_by: BigInt(now + deliverDays * DAY),
    grace: BigInt(14 * DAY),
    answer_secs: BigInt(answerSecs),
  };
}

/** Stellar doesn't say which preorders are practice, but only those give so little time to answer. */
export const forReal = ({ answer_secs }: Pick<Terms, "answer_secs">) => answer_secs > BigInt(PRACTICE_ANSWER_SECS);
