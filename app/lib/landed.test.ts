import assert from "node:assert/strict";
import { test } from "node:test";
import { ContractError } from "./chain.ts";
import { PRACTICE_ANSWER_SECS } from "./dates.ts";
import { beforeOpening, inDoubt, openedSince, paymentIs, tookNothing, unnoticed } from "./landed.ts";
import type { Preorder } from "./market.ts";

const sent = 1_800_000_000;
/** That many seconds after it was sent, in milliseconds. */
const after = (secs: number) => (sent + secs) * 1000;

test("a payment that could still land is looked for, not sent again", () => {
  // Never looked yet, however long ago it was sent: a reload hours later has to look first.
  assert.equal(paymentIs(sent, undefined, 0, after(5 * 3600)), "looking");
  assert.equal(paymentIs(sent, null, after(2), after(3)), "looking");
  // What counts is when we last looked, not what time it is. That look was too early to be sure.
  assert.equal(paymentIs(sent, null, after(89), after(300)), "looking");
  assert.equal(paymentIs(sent, null, after(90), after(90)), "lost");
});

test("a payment is only a worry until its place turns up, or it's old news", () => {
  assert.equal(paymentIs(sent, 4, after(1), after(2)), null);
  assert.equal(paymentIs(undefined, null, 0, after(0)), null);
  assert.equal(paymentIs(sent, null, after(3500), after(3599)), "lost");
  assert.equal(paymentIs(sent, null, after(3500), after(3600)), null);
});

test("nobody is looked for when nothing was sent", () => {
  assert.equal(inDoubt(undefined, 0), false);
  assert.equal(inDoubt(sent, after(89)), true);
  assert.equal(inDoubt(sent, after(90)), false);
});

test("only a clear refusal means no money moved", () => {
  assert.equal(tookNothing(new ContractError(6, "full")), true);
  // They already have a place, so an earlier payment of theirs did go through.
  assert.equal(tookNothing(new ContractError(7, "already in")), false);
  // They closed the fingerprint sheet, so nothing was signed.
  assert.equal(tookNothing(new DOMException("no", "NotAllowedError")), true);
  assert.equal(tookNothing(new Error("HostError: Error(Value, InvalidInput)")), true);
  assert.equal(tookNothing(new Error("Stellar didn’t take it. Try again.")), true);
  assert.equal(tookNothing(new Error("Stellar’s server asked for more than this, so nothing was signed.")), true);
  // These could have reached Stellar.
  assert.equal(tookNothing(new Error("Stellar is slow right now, so we don’t know if that worked. Check before you try again.")), false);
  assert.equal(tookNothing(new TypeError("Failed to fetch")), false);
  assert.equal(tookNothing("lost"), false);
});

test("before opening another preorder, look at the ones that turned up since the last try", () => {
  const last = beforeOpening("me", [12n, 9n, 100n]);
  assert.deepEqual(openedSince(last, "me", [101n, 100n, 12n, 9n]), [101n]);
  assert.deepEqual(openedSince(last, "me", [100n, 12n, 9n]), []);
  // Somebody else's try on this browser says nothing about theirs.
  assert.deepEqual(openedSince(last, "you", [101n]), []);
  // The last try said how it went, so there's nothing to look for.
  assert.deepEqual(openedSince(null, "me", [101n]), []);
  // Their very first: whatever is there now is it. It's kept as JSON, which has no big numbers.
  assert.deepEqual(openedSince(JSON.parse(JSON.stringify(beforeOpening("me", []))), "me", [1n]), [1n]);
});

test("a preorder they'd have noticed isn't taken for the one that's missing", () => {
  const one = (change: Partial<Preorder>, answer_secs = 259_200n) =>
    ({ status: "Open", orders: 0, terms: { answer_secs }, ...change }) as Preorder;
  assert.equal(unnoticed(one({})), true);
  assert.equal(unnoticed(one({ orders: 1 })), false);
  assert.equal(unnoticed(one({ status: "Refunded" })), false);
  assert.equal(unnoticed(one({}, BigInt(PRACTICE_ANSWER_SECS))), false);
  // One in some other money can't be read.
  assert.equal(unnoticed(null), false);
});
