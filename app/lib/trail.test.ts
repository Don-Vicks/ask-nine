import assert from "node:assert/strict";
import { test } from "node:test";
import { follow, keepWarnings, type Payment, type Trail } from "./trail.ts";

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
  assert.deepEqual(flagged, [{ place: 2, buyer: "fake1", via: null, steps: 1 }]);
});

test("a buyer paid through one account in between is flagged, with that account", () => {
  const flagged = follow("seller", buyers, [pay("seller", "middle"), pay("middle", "fake2")], skip);
  assert.deepEqual(flagged, [{ place: 3, buyer: "fake2", via: "middle", steps: 2 }]);
});

test("the browser stops at two steps; the site's own record follows three, and no further", () => {
  const trail = [pay("seller", "a"), pay("a", "b"), pay("b", "fake3")];
  assert.deepEqual(follow("seller", buyers, trail, skip), []);
  assert.deepEqual(follow("seller", buyers, trail, skip, 3), [{ place: 4, buyer: "fake3", via: "b", steps: 3 }]);
  assert.deepEqual(follow("seller", buyers, [pay("seller", "z"), ...trail.map((p) => (p.from === "seller" ? pay("z", p.to) : p))], skip, 3), []);
});

test("a loop back through the seller doesn't hide anyone or run forever", () => {
  const trail = [pay("seller", "a"), pay("a", "seller"), pay("a", "a"), pay("a", "fake1")];
  assert.deepEqual(follow("seller", buyers, trail, skip, 3), [{ place: 2, buyer: "fake1", via: "a", steps: 2 }]);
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

test("a warning isn't cleared by a check that saw less", () => {
  const trail = (places: number[], more: Partial<Trail> = {}): Trail => ({
    flagged: places.map((place) => ({ place, buyer: `fake${place}`, via: null, steps: 1 })),
    buyers: 9,
    since: 0,
    depth: 3,
    kept: true,
    ...more,
  });
  const places = (t: Trail) => t.flagged.map((f) => f.place);
  const before = trail([3], { partial: true });
  // Stellar was still busy, or only the browser looked.
  for (const less of [trail([2], { partial: true }), trail([2], { kept: undefined })]) {
    const now = keepWarnings(before, less);
    assert.deepEqual(places(now), [2, 3]);
    assert.equal(now.partial, true);
  }
  // A whole one decides, and one that found the same is left as it is.
  assert.deepEqual(places(keepWarnings(before, trail([]))), []);
  const same = trail([3], { partial: true });
  assert.equal(keepWarnings(before, same), same);
  assert.deepEqual(places(keepWarnings(undefined, trail([1]))), [1]);
});
