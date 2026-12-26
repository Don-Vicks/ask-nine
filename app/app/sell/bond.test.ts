// The shop's screens are in components/seller. `npm test` only looks in here and in lib.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bondBack, bondLine, shared } from "../../components/seller/bond.ts";
import { DOLLAR, type Preorder, type Terms } from "../../lib/market.ts";

/** 40 places at $50, $15 of it up front, with a $15 bond on each. It goes ahead at 20. */
const terms = { price: 50n * DOLLAR, upfront: 15n * DOLLAR, bond: 15n * DOLLAR, places: 40, minimum: 20 } as Terms;
const after = (orders: number, refund?: bigint, bond = terms.bond) =>
  ({ terms: { ...terms, bond }, orders, status: refund === undefined ? "Open" : "Refunded", refund: (refund ?? 0n) * DOLLAR }) as Preorder;

// As in `give_back` in contracts/preorder/src/lib.rs.
test("too few orders: the whole bond comes back to the shop", () => {
  assert.equal(bondLine(after(0)), "Your whole $600 bond comes back to you.");
  assert.equal(bondLine(after(19)), "Your whole $600 bond comes back to you.");
  assert.equal(bondLine(after(19, 50n)), "Your whole $600 bond came back to you.");
  assert.equal(shared(after(19, 50n)), false);
});

test("it went ahead and the shop let them down: buyers get theirs, and the rest comes back", () => {
  assert.equal(bondLine(after(25)), "The other $225 of your bond, for places nobody took, comes back to you.");
  assert.equal(bondLine(after(25, 50n)), "The other $225 of your bond, for places nobody took, came back to you.");
  assert.equal(shared(after(25, 50n)), true);
  // Every place was taken, so there's no rest.
  assert.equal(bondLine(after(40, 50n)), "");
});

test("the random number never came: that isn't the shop's doing, so it keeps its bond", () => {
  assert.equal(shared(after(25, 35n)), false);
  assert.equal(bondBack(after(25, 35n)), 600n * DOLLAR);
});

test("no bond: nothing's said about one", () => {
  for (const p of [after(0, undefined, 0n), after(19, 50n, 0n), after(25, undefined, 0n), after(25, 35n, 0n)]) assert.equal(bondLine(p), "");
});
