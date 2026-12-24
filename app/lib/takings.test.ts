import assert from "node:assert/strict";
import { test } from "node:test";
import { DOLLAR, type Preorder } from "./market.ts";
import { takings } from "./takings.ts";

const one = (status: Preorder["status"], orders: number) =>
  ({ status, orders, terms: { price: 50n * DOLLAR, upfront: 15n * DOLLAR, bond: 15n * DOLLAR, places: 40, minimum: 20 } }) as Preorder;
const dollars = (...all: Preorder[]) => Object.values(takings(all)).map((v) => Number(v / DOLLAR));

test("a shop's money, at each stage and added up", () => {
  assert.deepEqual(dollars(), [0, 0, 0]);
  // Not going ahead yet: buyers' whole price is held, and the bond for all 40 places.
  assert.deepEqual(dollars(one("Open", 10)), [0, 500, 600]);
  assert.deepEqual(dollars(one("Open", 20)), [300, 700, 600]);
  assert.deepEqual(dollars(one("Asking", 20)), [300, 700, 600]);
  assert.deepEqual(dollars(one("Paid", 20)), [1000, 0, 0]);
  // Refunded after it went ahead: the shop keeps the first part and loses the bond.
  assert.deepEqual(dollars(one("Refunded", 20)), [300, 0, 0]);
  assert.deepEqual(dollars(one("Refunded", 5)), [0, 0, 0]);
  assert.deepEqual(dollars(one("Open", 10), one("Paid", 20)), [1000, 500, 600]);
});
