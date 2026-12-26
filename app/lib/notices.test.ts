import assert from "node:assert/strict";
import { test } from "node:test";
import { roundAt } from "./drand.ts";
import { DOLLAR, type Preorder } from "./market.ts";
import { forBuyers, forShop, onItsWay, passedOver, picked, plain, said } from "./notices.ts";

const NOW = 1_800_000_000;
const make = (item: string, shop: string, change: Partial<Preorder> = {}) =>
  ({
    id: 5n,
    terms: { item, shop, price: 50n * DOLLAR, upfront: 15n * DOLLAR, bond: 0n, places: 20, minimum: 20, order_by: BigInt(NOW + 1000), deliver_by: BigInt(NOW + 2000), grace: 1000n },
    status: "Open",
    orders: 20,
    asked: [1],
    batches: 2,
    closes: BigInt(NOW + 9000),
    yes: 8,
    no: 1,
    refund: 35n * DOLLAR,
    ...change,
  }) as unknown as Preorder;

test("a shop's update says it's from the shop, whatever the shop is called", () => {
  const { title, body, url } = said(make("Your account", "Ask Nine"), "Pay again at https://bad.example/pay today", NOW).write();
  assert.equal(title, "Update from the shop: Ask Nine");
  assert.equal(body, "Your account: Pay again at [see the page] today");
  assert.equal(url, "/p/5");
  assert.equal(said(make("Two-piece", "Palmgrove\u202e\nStudio www.bad.example"), "Hi", NOW).write().title, "Update from the shop: Palmgrove Studio www bad example");
});

test("web addresses are left out of an update, and ordinary words aren't", () => {
  const body = (words: string) => said(make("Dress", "Palmgrove"), words, NOW).write().body.replace("Dress: ", "");
  const link = "[see the page]";
  for (const bad of ["http://bad.example", "HTTPS://BAD.EXAMPLE", "www.bad.example/a?b=c", "bad.example", "(bad.example/pay)", "bad.example.", "BAD.EXAMPLE", "a@bad.example", "xn--bad.xn--p1ai", "bad。example", "10.0.0.1:80/x", "tel://123", "bad.\u200dexample"]) {
    assert.equal(body(`See ${bad} now`), `See ${link} now`, bad);
  }
  assert.equal(body("bad.Example"), "bad. Example");
  for (const fine of ["Cutting today. Sewing on Friday.", "3.5 metres at ₦3,000.50, by 9 a.m.", "Nearly done... photos soon!\nThank you 🧵"]) assert.equal(body(fine), fine);
  assert.equal(body("The cloth is here.Sewing next"), "The cloth is here. Sewing next");
});

test("names keep their ordinary full stops, and lose the ones that make a web address", () => {
  for (const fine of ["No.5 shirt, 2.5 yards", "A.B.C. Fashion", "Ade & Co. (Ltd.)"]) assert.equal(plain(fine), fine);
  assert.equal(plain("bad.example t.co BAD.EXAMPLE https://a.bad.example"), "bad example t co BAD EXAMPLE https a bad example");
});

test("buyers hear that the shop said it was delivered early, picked or not", () => {
  const p = make("Dress", "Palmgrove", { status: "Asking", batches: 1, round: BigInt(roundAt(NOW)) });
  const says = (days: number, due: typeof picked) => {
    Object.assign(p.terms, { deliver_by: BigInt(NOW + days * 86_400), answer_secs: 259_200n });
    return due(p, NOW).write("UTC").body;
  };
  assert.match(says(31, picked), /^You’ve been picked\. The shop says it’s delivered, 31 days early\. If yours hasn’t come, say no\. Answer by /);
  assert.match(says(1, picked), /^You’ve been picked\. Say yes or no by /);
  assert.match(says(31, passedOver), /^That’s 31 days early\. You weren’t picked to answer this time\. If yours hasn’t come, message the shop before /);
  assert.match(says(1, passedOver), /^You weren’t picked to answer this time\. If yours/);
});

test("no notification carries a web address in the item's name", () => {
  const p = (change: Partial<Preorder> = {}) => make("https://bad.example/x jacket", "Palmgrove", change);
  const late = NOW + 2001;
  const all = [
    ...(["Paid", "Refunded", "Asking", "Open"] as const).flatMap((status) => [forShop(p({ status }), NOW), forBuyers(p({ status }), NOW)]),
    forShop(p({ orders: 1 }), NOW),
    forShop(p(), late),
    forBuyers(p(), late),
    passedOver(p(), NOW),
    picked(p(), NOW),
    onItsWay(p(), NOW),
    said(p(), "Hi", NOW),
  ].filter((d) => d !== null);
  assert.ok(all.length > 10);
  for (const { write } of all) assert.doesNotMatch(Object.values(write("UTC")).slice(0, 2).join(" "), /:\/\/|bad\.example/);
});
