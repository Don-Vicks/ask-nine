import assert from "node:assert/strict";
import { test } from "node:test";
import { closest, play } from "./odds.ts";

const fakes = (n: number) => new Set(Array.from({ length: n }, (_, i) => i + 1));
const share = (n: number, replies: number, times = 3000, places = 200, lie: "yes" | "no" = "yes") => {
  let paid = 0;
  for (let i = 0; i < times; i++) if (play(places, fakes(n), replies, lie).paid) paid++;
  return paid / times;
};
const near = (got: number, want: number) => assert.ok(Math.abs(got - want) < 0.04, `${got}, not about ${want}`);

test("80 fake buyers of 200 rarely win when everyone answers", () => {
  const won = share(80, 1);
  assert.ok(won > 0.015 && won < 0.042, `${won}`);
});

test("silence from everyone else lets 80 win, but never six", () => {
  assert.ok(share(80, 0, 300) > 0.99);
  assert.equal(share(6, 0, 300), 0);
});

test("small preorders are easier to cheat: the 20-order odds in docs/fake-buyers.md", () => {
  near(share(7, 0.5, 3000, 20), 0.07);
  near(share(10, 0.5, 3000, 20), 0.68);
});

test("buyers who falsely say no: five of 20 never cost an honest shop its money, seven usually do", () => {
  assert.equal(share(5, 1, 1000, 20, "no"), 1);
  assert.ok(share(6, 1, 1000, 20, "no") > 0.98);
  near(share(7, 1, 3000, 20, "no"), 0.27);
  near(share(8, 1, 3000, 20, "no"), 0.16);
  near(share(10, 1, 3000, 20, "no"), 0.03);
  // Silence makes lying easier.
  near(share(5, 0.5, 3000, 20, "no"), 0.21);
});

test("40 orders, the size we suggest: the odds in docs/fake-buyers.md and the README", () => {
  // Fakes of a shop that sent nothing.
  assert.ok(share(10, 1, 1000, 40) < 0.01);
  near(share(14, 0.5, 3000, 40), 0.105);
  near(share(20, 0.5, 3000, 40), 0.7);
  near(share(10, 0.3, 3000, 40), 0.14);
  // Buyers who lie to a shop that sent everything.
  near(share(10, 1, 3000, 40, "no"), 0.96);
  near(share(10, 0.5, 3000, 40, "no"), 0.31);
});

test("another size of preorder keeps about the same share of liars", () => {
  assert.equal(closest([5, 7, 10, 14, 20], 7 / 20, 40), 14);
  assert.equal(closest([2, 5, 7, 10, 14], 14 / 40, 20), 7);
  assert.equal(closest([20, 40, 70, 100, 140], 20 / 40, 200), 100);
  assert.equal(closest([5, 7, 10, 14, 20], 14 / 20, 40), 20);
});
