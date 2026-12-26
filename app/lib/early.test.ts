import assert from "node:assert/strict";
import { test } from "node:test";
import { roundAt } from "./drand.ts";
import { daysEarly, earlyAt } from "./early.ts";
import type { Preorder, Terms } from "./market.ts";

const DUE = 1_800_000_000;
const DAY = 86_400;
const terms = { deliver_by: BigInt(DUE), answer_secs: BigInt(3 * DAY) } as Terms;
/** The round the contract picks when the shop says it's delivered at `time`. */
const said = (time: number) => BigInt(roundAt(time + 60));
const p = (change: Partial<Preorder> = {}) => ({ terms, status: "Asking", batches: 1, round: said(DUE - 31.5 * DAY), ...change }) as Preorder;

test("it's early until two days before the due date, in whole days", () => {
  const says: [number, number][] = [[-31.5, 31], [-3, 3], [-2.01, 2], [-1.99, 0], [-0.1, 0], [0, 0], [5, 0]];
  for (const [days, early] of says) assert.equal(earlyAt(terms, DUE + days * DAY), early, `${days}`);
});

test("when the shop said so is read from the first draw, and never guessed", () => {
  assert.equal(daysEarly(p()), 31);
  assert.equal(daysEarly(p({ batches: 0, status: "Drawing" })), 31);
  // After that, Stellar's own copy only has the latest draw.
  const later = p({ batches: 2, round: said(DUE - 20 * DAY) });
  assert.equal(daysEarly(later), 0);
  assert.equal(daysEarly(later, said(DUE - 31.5 * DAY)), 31);
  // The second draw is set before the second group exists.
  assert.equal(daysEarly(p({ status: "Drawing", batches: 1, round: said(DUE - 28 * DAY) })), 0);
  assert.equal(daysEarly(p({ status: "Open", batches: 0, round: 0n })), 0);
});

test("practice, and test runs that were over in minutes, are never called early", () => {
  assert.equal(daysEarly(p({ terms: { ...terms, answer_secs: 90n } })), 0);
  // Like #196: due two hours after it opened.
  assert.equal(daysEarly(p({ terms: { ...terms, answer_secs: 180n }, round: said(DUE - 1.96 * 3600) })), 0);
});
