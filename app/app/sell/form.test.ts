import assert from "node:assert/strict";
import { test } from "node:test";
import { PRACTICE_ANSWER_SECS } from "../../lib/dates.ts";
import { DOLLAR, type Preorder, type Terms } from "../../lib/market.ts";
import { fromNaira } from "../../lib/naira.ts";
import type { Listing } from "../../lib/shop.ts";
import { ASKED, check, copyOf, EMPTY, type Form, leftPlaces, PRACTICE, priceOf, sameDeal, termsOf, tokenOf } from "./form.ts";

/** One with nothing wrong, for a real shop. */
const good: Form = {
  ...EMPTY, item: "Ankara two-piece", shop: "Palmgrove", photo: "data:image/jpeg;base64,AA", price: "45,000",
  delivers: { included: true, note: "" }, contact: "@palmgrove", bonded: "no",
};
/** The things that are wrong once that's changed. */
const wrongs = (change: Partial<Form>, details = true) => {
  const wrong = check({ ...good, ...change }, details);
  return ASKED.filter((k) => wrong[k]);
};
const price = (typed: string, currency: Form["currency"] = "$") => priceOf({ ...EMPTY, price: typed, currency });

test("a price is only read when there's one way to read it", () => {
  assert.equal(price("49.99"), 499_900_000n);
  assert.equal(price("$1,250"), 1250n * DOLLAR);
  assert.equal(price("45,000", "₦"), fromNaira(45_000));
  assert.equal(price("NGN 45 000", "₦"), fromNaira(45_000));
  // The sign of the other money, commas in odd places, and part of a cent.
  for (const typed of ["₦45,000", "45,00", "4,5000", "1.999", "-5", "fifty", ""]) assert.equal(price(typed), 0n, typed);
  assert.equal(price("$45,000", "₦"), 0n);
});

test("a real shop starts at 40 places and needs 30 to sell. Practice stays at 20", () => {
  assert.deepEqual([EMPTY.places, EMPTY.minimum], ["40", "30"]);
  assert.deepEqual([PRACTICE.places, PRACTICE.minimum], ["20", "20"]);
  assert.deepEqual(wrongs({}), []);
  // Practice is filled in already, so there's nothing to fix before trying it.
  assert.deepEqual(check(PRACTICE, false), {});
});

test("an empty form asks for everything a shop has to say, and only that", () => {
  const asked = (details: boolean) => ASKED.filter((k) => check(EMPTY, details)[k]);
  assert.deepEqual(asked(true), ["item", "shop", "photo", "price", "delivers", "contact", "bonded"]);
  // With nowhere to keep them, a shop can still open one.
  assert.deepEqual(asked(false), ["item", "shop", "price", "bonded"]);
});

test("the numbers stay inside what the contract takes", () => {
  assert.deepEqual(wrongs({ places: "19" }), ["places"]);
  assert.deepEqual(wrongs({ places: "201" }), ["places"]);
  assert.deepEqual(wrongs({ places: "30", minimum: "31" }), ["minimum"]);
  assert.deepEqual(wrongs({ share: "50" }), ["share"]);
  assert.deepEqual(wrongs({ orderDays: "90" }), ["orderDays"]);
  // Counted from today, so it has to be after orders close.
  assert.deepEqual(wrongs({ orderDays: "14", deliverDays: "14" }), ["deliverDays"]);
  assert.deepEqual(wrongs({ answerDays: "0" }), ["answerDays"]);
  assert.deepEqual(wrongs({ currency: "$", price: "0.99" }), ["price"]);
  assert.deepEqual(wrongs({ currency: "$", price: "10,000.01" }), ["price"]);
  // Only 17 characters, but too many bytes for the contract.
  assert.deepEqual(wrongs({ item: "👗".repeat(17) }), ["item"]);
});

test("offering fewer than the minimum brings the minimum down with it", () => {
  const after = (places: string, minimum = "30") => ({ ...good, places, minimum, ...leftPlaces({ ...good, places, minimum }) });
  assert.equal(after("25").minimum, "25");
  assert.deepEqual(wrongs(after("25")), []);
  assert.equal(after("20").minimum, "20");
  // It never goes up, and one they chose themselves stays.
  assert.equal(after("30").minimum, "30");
  assert.equal(after("200").minimum, "30");
  assert.equal(after("60", "50").minimum, "50");
  // Too few to open with, or not a number: that's what needs fixing, not the minimum.
  for (const typed of ["19", "2", "", "abc"]) assert.deepEqual([after(typed).minimum, wrongs(after(typed))], ["30", ["places"]], typed);
});

test("a bond is chosen, never assumed, and has a limit", () => {
  assert.deepEqual(wrongs({ bonded: "" }), ["bonded"]);
  // Nothing is paid up front, so there's nothing for a bond to cover.
  assert.deepEqual(wrongs({ bonded: "", share: "0" }), []);
  const dear: Partial<Form> = { currency: "$", price: "1,000", share: "30", places: "40" };
  assert.deepEqual(wrongs({ ...dear, bonded: "yes" }), ["share"]);
  assert.deepEqual(wrongs({ ...dear, bonded: "no" }), []);
});

test("sizes, contact, email and later dates are checked", () => {
  assert.deepEqual(wrongs({ sizes: "S" }), ["sizes"]);
  assert.deepEqual(wrongs({ contact: "call me later" }), ["contact"]);
  assert.deepEqual(wrongs({ email: "ada@" }), ["email"]);
  assert.deepEqual(wrongs({ orderDays: "14", deliverDays: "194" }), []);
  assert.deepEqual(wrongs({ orderDays: "14", deliverDays: "195" }), ["deliverDays"]);
  assert.deepEqual(wrongs({ answerDays: "8" }), ["answerDays"]);
});

test("what's wrong with the delivery note counts only when there's somewhere to keep it", () => {
  assert.equal(check(good, true, "Say roughly how much.").deliversNote, "Say roughly how much.");
  assert.equal(check(good, false, "Say roughly how much.").deliversNote, undefined);
});

test("nothing typed into a number stops the page", () => {
  for (const typed of ["30.5", "1e999", "-1", "abc", "", "0"]) {
    const form = { ...EMPTY, price: "49.99", bonded: "yes" as const, share: typed, places: typed, minimum: typed, orderDays: typed, deliverDays: typed, answerDays: typed };
    assert.ok(check(form, false).places, typed);
    assert.equal(termsOf(form, false).upfront, 0n, typed);
  }
  // Zero is a number, so the range is more use.
  assert.match(check({ ...EMPTY, price: "0" }, false).price!, /^From /);
});

test("the terms it opens with", () => {
  const terms = termsOf({ ...good, item: " Print shirt ", currency: "$", price: "49.99", bonded: "yes" }, false);
  assert.equal(terms.item, "Print shirt");
  assert.equal(terms.price, 499_900_000n);
  // 30% is $14.997. It's rounded down to a whole cent, and the bond matches it.
  assert.equal(terms.upfront, 149_900_000n);
  assert.equal(terms.bond, terms.upfront);
  assert.equal(terms.deliver_by - terms.order_by, 28n * 86_400n);
  assert.equal(terms.answer_secs, 3n * 86_400n);
  assert.equal(terms.grace, 14n * 86_400n);
  assert.equal(termsOf(good, false).bond, 0n);
  assert.equal(termsOf(PRACTICE, true).answer_secs, BigInt(PRACTICE_ANSWER_SECS));
});

test("opening again a minute later is the same deal, and a new price or date isn't", () => {
  const first = { ...termsOf(good, false), seller: "shop", token: "dollar" } as Terms;
  const later = { ...first, order_by: first.order_by + 60n, deliver_by: first.deliver_by + 60n };
  assert.equal(sameDeal(first, later), true);
  const others: Partial<Terms> = {
    item: "Print shirt", shop: "Another", token: "usdc", price: first.price + 1n, upfront: 0n, bond: 1n, places: 20, minimum: 21,
    order_by: first.order_by + 86_400n, deliver_by: first.deliver_by + 86_400n, answer_secs: 86_400n,
  };
  for (const [k, v] of Object.entries(others)) assert.equal(sameDeal(first, { ...later, [k]: v }), false, k);
});

test("it opens in practice money unless the shop picks USDC, and there is some to pick", () => {
  const both = { token: "dollar", usdc: "usdc" };
  assert.equal(EMPTY.paidIn, "practice");
  assert.equal(tokenOf(good, false, both), "dollar");
  assert.equal(tokenOf({ ...good, paidIn: "usdc" }, false, both), "usdc");
  // Never in practice, or on the spare network, even if a draft from before says so.
  assert.equal(tokenOf({ ...good, paidIn: "usdc" }, true, both), "dollar");
  assert.equal(tokenOf({ ...good, paidIn: "usdc" }, false, { token: "dollar" }), "dollar");
  // There's always an answer, so it's never what stops them.
  assert.deepEqual(wrongs({ paidIn: "usdc" }), []);
});

test("a copy of an old preorder has its terms, but not its photo or dates", () => {
  const terms = { ...termsOf({ ...good, currency: "$", price: "50", places: "60", minimum: "25", bonded: "yes" }, false), seller: "shop", token: "dollar" };
  const old = { id: 7n, terms } as Preorder;
  const said: Listing = { description: "Lined", photo: true, sizes: ["S", "M"], contact: "@palmgrove", guide: "", delivery: { included: false, note: "₦3,000" } };
  const copy = copyOf(old, said, false);
  assert.deepEqual(
    [copy.again, copy.price, copy.places, copy.minimum, copy.deliverDays, copy.share, copy.bonded, copy.sizes],
    ["7", "50", "60", "25", "42", "30", "yes", "S, M"],
  );
  assert.equal("photo" in copy, false);
  assert.equal(copyOf({ ...old, terms: { ...terms, bond: 0n } }, said, false).bonded, "no");
  assert.deepEqual(wrongs({ ...copy, photo: good.photo }), []);
  // When its details can't be read, what's in the form already stays.
  assert.deepEqual([copy.paidIn, copyOf(old, said, true).paidIn], ["practice", "usdc"]);
  assert.equal("sizes" in copyOf(old, null, false), false);
});
