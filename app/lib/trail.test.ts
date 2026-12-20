import assert from "node:assert/strict";
import { test } from "node:test";
import { follow, type Payment } from "./trail.ts";

const pay = (from: string, to: string): Payment => ({ from, to, amount: 1n, ledger: 1 });
const MARKET = "market";
const skip = new Set([MARKET]);
const buyers = new Map([
  ["real", 1],
  ["fake1", 2],
  ["fake2", 3],
  ["fake3", 4],
  ["refunded", 5],
]);

test("a buyer the seller paid directly is flagged", () => {
  const flagged = follow("seller", buyers, [pay("seller", "fake1")], skip);
  assert.deepEqual(flagged, [{ place: 2, buyer: "fake1", via: null }]);
});

test("a buyer paid through one account in between is flagged, with that account", () => {
  const flagged = follow("seller", buyers, [pay("seller", "middle"), pay("middle", "fake2")], skip);
  assert.deepEqual(flagged, [{ place: 3, buyer: "fake2", via: "middle" }]);
});

test("three steps away isn't followed", () => {
  const trail = [pay("seller", "a"), pay("a", "b"), pay("b", "fake3")];
  assert.deepEqual(follow("seller", buyers, trail, skip), []);
});

test("money through the market doesn't count, or every refund would look like a fake", () => {
  const trail = [pay("seller", MARKET), pay(MARKET, "refunded"), pay(MARKET, "real")];
  assert.deepEqual(follow("seller", buyers, trail, skip), []);
});

test("buyers who got nothing from the seller aren't flagged", () => {
  const trail = [pay("bank", "real"), pay("seller", "supplier"), pay("supplier", "someone")];
  assert.deepEqual(follow("seller", buyers, trail, skip), []);
});

test("several fakes come back in place order", () => {
  const trail = [pay("seller", "fake3"), pay("seller", "middle"), pay("middle", "fake1")];
  assert.deepEqual(
    follow("seller", buyers, trail, skip).map((f) => f.place),
    [2, 4],
  );
});
