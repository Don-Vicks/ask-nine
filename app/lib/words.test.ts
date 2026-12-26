import assert from "node:assert/strict";
import { test } from "node:test";
import { roundAt } from "./drand.ts";
import { DOLLAR, type Preorder, type Terms } from "./market.ts";
import { day, glance, ifItGoesWrong, left, pitch, orderLine, paidByShop, recordLine, saleLine, when, withoutBond } from "./words.ts";

const at = (iso: string) => Date.parse(iso) / 1000;
const now = at("2026-12-17T12:00:00Z");

test("time left is in whichever unit is easiest to read", () => {
  const says: [number, string][] = [
    [-5, "0 seconds"],
    [1, "1 second"],
    [99, "99 seconds"],
    [100, "2 minutes"],
    [89 * 60, "89 minutes"],
    [90 * 60, "2 hours"],
    [47 * 3600, "47 hours"],
    [47.5 * 3600, "2 days"],
    [3 * 86_400 - 1, "3 days"],
  ];
  for (const [secs, words] of says) assert.equal(left(now + secs, now), words);
});

test("a time of day comes with its date, in the reader's time zone", () => {
  const time = at("2026-12-18T23:40:00Z");
  assert.equal(when(time, "UTC"), "Fri 18 Dec, 23:40");
  assert.equal(when(BigInt(time), "Africa/Lagos"), "Sat 19 Dec, 00:40");
});

test("a day says only as much as it needs to", () => {
  const says: [string, string][] = [
    ["2026-12-17T18:40:00Z", "18:40"],
    ["2026-12-18T18:40:00Z", "Fri 18 Dec, 18:40"],
    ["2026-12-20T18:40:00Z", "20 Dec"],
    ["2027-02-20T18:40:00Z", "20 Feb"],
    ["2027-12-17T18:40:00Z", "17 Dec 2027"],
  ];
  for (const [iso, words] of says) assert.equal(day(at(iso), now, "UTC"), words);
});

const DAY = 86_400;
const soon = (days: number) => BigInt(now + days * DAY);

function preorder(change: Partial<Preorder> = {}, terms: Partial<Terms> = {}): Preorder {
  return {
    id: 1n,
    status: "Open",
    orders: 20,
    round: 0n,
    batches: 0,
    asked: [],
    closes: 0n,
    sealed: 0,
    yes: 0,
    no: 0,
    split: false,
    refund: 0n,
    ...change,
    terms: {
      seller: "",
      token: "",
      item: "Jacket",
      shop: "Shop",
      price: 50n * DOLLAR,
      upfront: 15n * DOLLAR,
      bond: 0n,
      places: 20,
      minimum: 20,
      order_by: soon(5),
      deliver_by: soon(30),
      grace: BigInt(14 * DAY),
      answer_secs: BigInt(3 * DAY),
      ...terms,
    },
  };
}

const asking = { status: "Asking", batches: 1, closes: BigInt(at("2026-12-19T18:40:00Z")) } as const;
const late = { order_by: soon(-30), deliver_by: soon(-1) };
const tooLate = { order_by: soon(-60), deliver_by: soon(-30) };
const nothing = { asked: false, answered: false, refunded: false };

test("a buyer hears what's next, and is called on only when it's their turn", () => {
  const says: [Preorder, Partial<typeof nothing>, string, boolean][] = [
    [preorder({ orders: 3 }), {}, "You’re in. It goes ahead if 17 more order by 22 Dec.", false],
    [preorder({ orders: 3 }, late), {}, "Not enough people ordered. Open this to get your $50 back.", true],
    [preorder(), {}, "Being made. Arrives by 16 Jan.", false],
    [preorder({}, late), {}, "Running late. If it isn’t delivered by 30 Dec, you get $35 back.", false],
    [preorder({}, tooLate), {}, "It wasn’t delivered in time. Open this to get your $35 back.", true],
    [preorder({ status: "Drawing" }), {}, "Marked as delivered. Nine buyers are being picked to ask.", false],
    [preorder({ status: "Drawing", batches: 1 }), {}, "More buyers are being picked to ask.", false],
    [preorder(asking), { asked: true }, "Did yours come? Answer by Sat 19 Dec, 18:40.", true],
    [preorder(asking), { asked: true, answered: true }, "Thanks for answering. Results after Sat 19 Dec, 18:40.", false],
    [preorder(asking), {}, "Nine buyers are being asked if it came. Results after Sat 19 Dec, 18:40.", false],
    [preorder({ ...asking, closes: soon(0) }), { asked: true }, "Time’s up for answers. Open this to see what they said.", false],
    [preorder({ status: "Paid", yes: 8, no: 1 }), {}, "Finished. 8 of 9 said it came, so the shop was paid.", false],
    [preorder({ status: "Refunded", refund: 35n * DOLLAR }), {}, "You’re getting $35 back. Open this to collect it.", true],
    [preorder({ status: "Refunded", refund: 35n * DOLLAR }), { refunded: true }, "Your $35 is back with you.", false],
  ];
  for (const [p, mine, text, act] of says) {
    const line = orderLine(p, { ...nothing, ...mine }, now, "UTC");
    assert.deepEqual([line.text, !!line.act], [text, act]);
  }
});

test("a seller hears how it's going, and is called on only to deliver", () => {
  const says: [Preorder, string, boolean][] = [
    [preorder({ orders: 0 }), "No orders yet. It needs 20 by 22 Dec.", false],
    [preorder({ orders: 1 }), "1 order. It goes ahead with 19 more by 22 Dec.", false],
    [preorder({ orders: 3 }, late), "Not enough orders, so it isn’t going ahead. Buyers get all their money back.", false],
    [preorder({ orders: 23 }, { places: 40 }), "23 orders, so it’s going ahead. Open until 22 Dec.", false],
    [preorder(), "20 sold. Say when they’re delivered, by 16 Jan.", true],
    [preorder({}, late), "Running late. Deliver by 30 Dec, or buyers get their held money back.", true],
    [preorder({}, tooLate), "It wasn’t delivered in time. Buyers get their held money back.", false],
    [preorder({ ...asking, split: true }), "More buyers are being asked if it came. Results after Sat 19 Dec, 18:40.", false],
    [preorder({ status: "Paid", yes: 8, no: 1 }), "8 of 9 said it came. You got the held $700.", false],
    [preorder({ status: "Refunded", batches: 1, yes: 1, no: 8 }), "Only 1 of the 9 buyers who answered said it came. Buyers get their held money back.", false],
    [preorder({ status: "Refunded", batches: 1, yes: 5, no: 0 }), "Only 5 answered, and it takes 7. Buyers get their held money back.", false],
    [preorder({ status: "Refunded", batches: 0 }), "It wasn’t delivered. Buyers get their held money back.", false],
    [preorder({ status: "Refunded", orders: 4 }), "It didn’t go ahead. Buyers get their money back.", false],
  ];
  for (const [p, text, act] of says) {
    const line = saleLine(p, now, "UTC");
    assert.deepEqual([line.text, !!line.act], [text, act]);
  }
});

test("the list and the link say when the shop said so early", () => {
  // Due in 30 days, and said today.
  const round = BigInt(roundAt(now + 60));
  const mine = (p: Preorder) => orderLine(p, { ...nothing, asked: true }, now, "UTC").text;
  assert.equal(mine(preorder({ ...asking, round })), "The shop says it’s delivered, 30 days early. Did yours come? Answer by Sat 19 Dec, 18:40.");
  assert.equal(mine(preorder({ status: "Drawing", round })), "Marked as delivered, 30 days early. Nine buyers are being picked to ask.");
  assert.equal(glance(preorder({ ...asking, round }), now), "The shop says it’s delivered, 30 days early. Buyers picked at random are being asked if theirs came.");
  assert.equal(mine(preorder({ ...asking, round }, { deliver_by: soon(1) })), "Did yours come? Answer by Sat 19 Dec, 18:40.");
});

test("what a refund would have been with no bond is only said when a bond paid some of it", () => {
  const ended = (change: Partial<Preorder>) => withoutBond(preorder(change, { bond: 15n * DOLLAR }));
  assert.equal(ended({ status: "Refunded", refund: 50n * DOLLAR }), "That’s with the shop’s bond. With no bond, you’d get $35 back, not $50.");
  assert.equal(ended({ status: "Paid" }), "");
  // It never went ahead, so everything came back and the bond wasn't used.
  assert.equal(ended({ status: "Refunded", orders: 10, refund: 50n * DOLLAR }), "");
  assert.equal(withoutBond(preorder({ status: "Refunded", refund: 35n * DOLLAR })), "");
});

test("how a shop's other preorders went, in one line", () => {
  const one = (status: string, orders: number) => ({ status, orders, terms: { minimum: 20 } }) as Preorder;
  assert.equal(recordLine([]), "This is the shop’s first preorder on Ask Nine.");
  // Only practice ones among the newest twenty: there may be real ones further back.
  assert.equal(recordLine([], true), "");
  assert.equal(
    recordLine([one("Paid", 20), one("Paid", 30), one("Refunded", 20), one("Refunded", 4), one("Asking", 20)]),
    "The shop’s other preorders here: 2 delivered and paid, 1 refunded, 1 didn’t get enough orders, 1 still going.",
  );
  assert.equal(recordLine([one("Paid", 20)], true), "The shop’s latest preorders here: 1 delivered and paid.");
});

test("a preorder at a glance, for someone who's just opened the link", () => {
  const at = (change: Partial<Preorder>) => glance(preorder(change), Number(preorder().terms.order_by) - 60);
  const { places, minimum } = preorder().terms;
  assert.match(at({ orders: 0 }), new RegExp(`^Goes ahead at ${minimum} orders, by .*held until buyers say it came\\.$`));
  assert.doesNotMatch(at({ orders: 1 }), /1 of/);
  assert.match(at({ orders: places }), /It’s being made\.$/);
  assert.match(at({ status: "Asking", orders: places, batches: 1 }), /being asked if theirs came/);
  assert.match(at({ status: "Paid", orders: places, batches: 1, yes: 8, no: 1 }), /^8 of 9 buyers said it came, so the shop was paid/);
  assert.match(at({ status: "Refunded", orders: places, batches: 1, yes: 0, no: 9, refund: 50n * DOLLAR }), /^None of the 9 .* every buyer gets \$50 back\.$/);
  assert.match(at({ status: "Refunded", orders: places, batches: 1, yes: 5, no: 0, refund: 35n * DOLLAR }), /^Only 5 answered, and it takes 7, so every buyer gets \$35 back\.$/);
  assert.match(at({ status: "Refunded", orders: places, batches: 1, refund: 35n * DOLLAR }), /^Nobody answered, and it takes 7/);
  assert.match(at({ status: "Refunded", orders: 3, batches: 0, refund: 50n * DOLLAR }), /^It didn’t go ahead/);
  assert.match(at({ status: "Refunded", orders: places, batches: 0, refund: 35n * DOLLAR }), /^The shop didn’t deliver/);
});

test("what a shop sends its customers says what, how much, and by when", () => {
  const p = preorder();
  const now = Number(p.terms.order_by) - 40 * 86_400;
  const listing = { description: "", photo: true, contact: "", guide: "", sizes: ["S", "M"], delivery: { included: false, note: "about ₦3,000 in Lagos" } };
  const words = pitch(p, listing, now, "UTC");
  assert.ok(words.startsWith(`${p.terms.item} by ${p.terms.shop}. `));
  assert.match(words, /\(about ₦[\d,]+\)\. Sizes S, M\. You pay for delivery: about ₦3,000 in Lagos\. Order by .*, arrives by .*\. \$\d+ of it is held until buyers say it came\.$/);
  assert.doesNotMatch(pitch(p, null, now, "UTC"), /Sizes|delivery/);
});

test("a buyer hears all the ways it can go wrong, with this shop's own amounts", () => {
  const { terms } = preorder();
  const cover = (upfront: bigint, bond: bigint) => ifItGoesWrong({ ...terms, price: 50n * DOLLAR, upfront: upfront * DOLLAR, bond: bond * DOLLAR }, 0, "UTC");
  assert.equal(cover(15n, 15n).length, 3);
  assert.match(cover(15n, 15n)[0].then, /^You get \$50 back after/);
  assert.match(cover(15n, 0n)[1].then, /everyone gets \$35 back/);
  assert.equal(cover(15n, 5n)[3].when, "The other $10");
});

test("the warning about a shop's own money counts one order properly", () => {
  const says = (n: number, orders: number) => paidByShop(n, orders, "the shop’s");
  assert.equal(says(3, 9), "3 of 9 orders came from accounts the shop’s money reached");
  assert.equal(says(1, 9), "1 of 9 orders came from an account the shop’s money reached");
  assert.equal(says(1, 1), "The only order came from an account the shop’s money reached");
});
