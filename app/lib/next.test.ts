import assert from "node:assert/strict";
import { test } from "node:test";
import type { Person } from "./chain.ts";
import type { Preorder, Status } from "./market.ts";
import { mustChoose, nextStep } from "./next.ts";

const at = (status: Status, orders = 10, batches = 0) =>
  ({ status, orders, batches, terms: { seller: "shop", places: 20 } }) as Preorder;
const stranger = { run: undefined, me: undefined, mine: null, sent: false };
const playing = { ...stranger, run: { practice: true, fillTo: 20, answered: [] as number[] } };

test("the other people are only ever played in practice", () => {
  assert.equal(nextStep(at("Open"), playing), "fill");
  assert.equal(nextStep(at("Asking", 20, 1), playing), "answer");
  // A real preorder is remembered here too, and has real people.
  const real = { ...playing, run: { ...playing.run, practice: false } };
  for (const who of [stranger, real]) {
    assert.equal(nextStep(at("Open"), who), "move on");
    assert.equal(nextStep(at("Asking", 20, 1), who), "move on");
  }
});

test("practice buyers stop at the number wanted, and never pass the last place", () => {
  const upTo = (fillTo: number) => ({ ...playing, run: { ...playing.run, fillTo } });
  assert.equal(nextStep(at("Open", 9), upTo(10)), "fill");
  assert.equal(nextStep(at("Open", 10), upTo(10)), "move on");
  assert.equal(nextStep(at("Open", 20), upTo(50)), "move on");
});

test("practice buyers answer once for each group", () => {
  const answered = { ...playing, run: { ...playing.run, answered: [1] } };
  assert.equal(nextStep(at("Asking", 20, 1), answered), "move on");
  assert.equal(nextStep(at("Asking", 20, 2), answered), "answer");
});

test("money is sent by people it's about, until they've all gone", () => {
  for (const over of [at("Refunded", 20), at("Paid", 20)]) {
    assert.equal(nextStep(over, stranger), null);
    assert.equal(nextStep(over, { ...stranger, me: "someone" }), null);
    assert.equal(nextStep(over, { ...stranger, me: "buyer", mine: 3 }), "send");
    assert.equal(nextStep(over, { ...stranger, me: "shop" }), "send");
    assert.equal(nextStep(over, playing), "send");
    assert.equal(nextStep(over, { ...playing, sent: true }), null);
  }
});

test("an account opened for practice isn't used for a real order without asking", () => {
  const me = { address: "me" } as Person;
  assert.equal(mustChoose({ me: null, quick: false }, true), true);
  assert.equal(mustChoose({ me, quick: true }, true), false);
  assert.equal(mustChoose({ me, quick: true }, false), true);
  assert.equal(mustChoose({ me, quick: false }, false), false);
});
