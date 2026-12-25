import assert from "node:assert/strict";
import { test } from "node:test";
import { play } from "../../lib/odds.ts";
import { chanceNote, ENOUGH, paidOf100 } from "./chance.ts";

test("the chances shown to shops are the ones you get by playing it out", () => {
  const nobody = new Set<number>();
  for (let orders = 20; orders <= ENOUGH; orders++) {
    let paid = 0;
    // "no" is what a liar would say, so everyone who answers here says it came.
    for (let i = 0; i < 2500; i++) if (play(orders, nobody, 0.3, "no").paid) paid++;
    const got = (paid / 2500) * 100;
    assert.ok(Math.abs(got - paidOf100(orders)!) < 5, `${orders} orders: ${got}, not about ${paidOf100(orders)}`);
  }
});

test("they match docs/fake-buyers.md, and stop where silence hardly matters", () => {
  assert.deepEqual([20, 30, 40].map(paidOf100), [39, 84, 97]);
  assert.equal(ENOUGH, 40);
  assert.equal(paidOf100(19), undefined);
  assert.equal(paidOf100(41), undefined);
});

test("a shop hears about its bond only if it's putting one up", () => {
  assert.equal(
    chanceNote(20, false),
    "If only 3 in 10 people reply when asked, a shop with 20 orders that delivered them all is paid about 39 times in 100. With 40 it’s about 97. Plan to remind your buyers: if fewer than 7 answer, you aren’t paid.",
  );
  assert.match(chanceNote(25, true), /with 25 orders .* about 66 times .* you aren’t paid, and each buyer gets a share of your bond\.$/);
});

test("40 is only held up as better when it is", () => {
  assert.match(chanceNote(38, false), /With 40 it’s about 97/);
  assert.doesNotMatch(chanceNote(39, false), /With 40/);
});
