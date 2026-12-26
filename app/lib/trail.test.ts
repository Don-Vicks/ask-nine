import assert from "node:assert/strict";
import { test } from "node:test";
import { follow, reachedLater, keepWarnings, type Payment, type Trail } from "./trail.ts";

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

/** What one buyer of a $50 order was sent, and whether that's a warning. They paid for it in ledger 100. */
const price = 50n * 10_000_000n;
const sent = (from: string, to: string, share: number, ledger: number, more: Partial<Payment> = {}): Payment => ({
  from,
  to,
  amount: BigInt(Math.round(share * Number(price))),
  ledger,
  ...more,
});
const check = (payments: Payment[], depth = 3) =>
  follow("seller", new Map([["buyer", 1]]), payments, skip, depth, { price, ordered: new Map([["buyer", 100]]) });
const warns = (payments: Payment[]) => check(payments).length === 1;

test("a crumb of the shop's money passing through doesn't make a buyer look fake", () => {
  const crumb = { amount: 1n };
  assert.ok(!warns([sent("seller", "friend", 1, 10, crumb), sent("friend", "buyer", 1, 20, crumb)]));
  // The rest of what the friend paid was never the shop's.
  assert.ok(!warns([sent("seller", "friend", 1, 10, crumb), sent("friend", "buyer", 1, 20)]));
  assert.ok(!warns([sent("seller", "friend", 0.09, 10), sent("friend", "buyer", 1, 20)]));
  // Sending it round and round doesn't make it more.
  const round = Array.from({ length: 40 }, (_, i) => (i % 2 ? sent("b", "a", 0.02, 11 + i) : sent("a", "b", 0.02, 11 + i)));
  assert.ok(!warns([sent("seller", "a", 0.02, 10), ...round, sent("a", "buyer", 1, 90)]));
});

test("money only counts if it left each account after the shop's got there, and reached the buyer before they ordered", () => {
  assert.ok(warns([sent("seller", "friend", 1, 10), sent("friend", "buyer", 1, 20)]));
  // The friend paid the buyer long before the shop paid the friend.
  assert.ok(!warns([sent("friend", "buyer", 1, 10), sent("seller", "friend", 1, 20)]));
  assert.ok(!warns([sent("seller", "a", 1, 10), sent("b", "buyer", 1, 15), sent("a", "b", 1, 20)]));
  // In the same ledger there's no telling which came first, so it counts.
  assert.ok(warns([sent("seller", "friend", 1, 100), sent("friend", "buyer", 1, 100)]));
  assert.ok(!warns([sent("seller", "buyer", 1, 101)]));
  // Money through the market counts from when it arrived.
  assert.ok(warns([sent("seller", "buyer", 1, 10, { order: true, landed: 100 })]));
  assert.ok(!warns([sent("seller", "buyer", 1, 10, { order: true, landed: 101 })]));
});

test("a shop can't hide by splitting what it pays, or by paying only part of the price", () => {
  // Fifty small payments, straight.
  assert.ok(warns(Array.from({ length: 50 }, (_, i) => sent("seller", "buyer", 0.02, i))));
  // Fifty go-betweens, a dollar each, and then two of them for every dollar.
  const each = Array.from({ length: 50 }, (_, i) => i);
  assert.ok(warns(each.flatMap((i) => [sent("seller", `m${i}`, 0.02, i), sent(`m${i}`, "buyer", 0.02, 50 + i)])));
  assert.ok(warns(each.flatMap((i) => [sent("seller", `m${i}`, 0.02, 1), sent(`m${i}`, `n${i}`, 0.02, 2), sent(`n${i}`, "buyer", 0.02, 3)])));
  // One go-between, given it in crumbs and passing it on in one go.
  assert.ok(warns([...each.map((i) => sent("seller", "m", 0.02, i)), sent("m", "buyer", 1, 60)]));
  // Topping up someone who had most of it, down to a tenth of the price.
  assert.ok(warns([sent("seller", "buyer", 0.1, 10)]));
  assert.ok(!warns([sent("seller", "buyer", 0.0999, 10)]));
  // Some straight, some through others.
  assert.ok(warns([sent("seller", "buyer", 0.04, 1), sent("seller", "a", 0.04, 1), sent("a", "buyer", 0.04, 2), sent("seller", "b", 0.04, 1), sent("b", "buyer", 0.04, 2)]));
});

test("a go-between with money of its own doesn't hide the shop's", () => {
  const own = [sent("elsewhere", "m", 5, 5), sent("seller", "m", 1, 10)];
  assert.ok(warns([...own, sent("m", "buyer", 1, 20)]));
  // Nor does paying somebody else first: that could have been its own money.
  assert.ok(warns([...own, sent("m", "decoy", 1, 15), sent("m", "buyer", 1, 20)]));
  assert.ok(warns([sent("m", "buyer", 0.5, 8), ...own, sent("m", "buyer", 0.5, 20)]));
  // It's named for whoever sent the most.
  const [found] = check([...own, sent("m", "buyer", 1, 20), sent("seller", "z", 0.05, 1), sent("z", "buyer", 0.05, 2)]);
  assert.deepEqual([found.via, found.steps], ["m", 2]);
});

test("without knowing when they ordered, or the market's times, it still counts", () => {
  const one = new Map([["buyer", 1]]);
  assert.equal(follow("seller", one, [sent("seller", "buyer", 1, 500)], skip, 3, { price }).length, 1);
  assert.ok(warns([sent("seller", "m", 1, 90), sent("m", "buyer", 0.3, Infinity, { order: true, landed: 0 })]));
});

test("paying a buyer or a go-between back afterwards isn't called paying for the order, but it isn't hidden either", () => {
  const buyers = new Map([["fake", 1], ["other", 2]]);
  const ordered = new Map([["fake", 100], ["other", 100]]);
  const about = (payments: Payment[]) => {
    const flagged = follow("shop", buyers, payments, new Set(), 3, { price: 50n, ordered });
    return [flagged.length, reachedLater("shop", buyers, payments, new Set(), 3, 50n, flagged)];
  };
  // Straight, after they ordered.
  assert.deepEqual(about([{ from: "shop", to: "fake", amount: 50n, ledger: 101 }]), [0, 1]);
  // Through someone who paid first and was paid back before the order.
  const swapped = [{ from: "helper", to: "fake", amount: 50n, ledger: 10 }, { from: "shop", to: "helper", amount: 50n, ledger: 11 }];
  assert.deepEqual(about(swapped), [0, 1]);
  // One that's already flagged isn't counted twice, and a crumb is still a crumb.
  assert.deepEqual(about([{ from: "shop", to: "fake", amount: 50n, ledger: 9 }, { from: "shop", to: "fake", amount: 50n, ledger: 101 }]), [1, 0]);
  assert.deepEqual(about([{ from: "shop", to: "fake", amount: 1n, ledger: 101 }]), [0, 0]);
});
