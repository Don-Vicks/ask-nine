import assert from "node:assert/strict";
import { test } from "node:test";
import { play } from "./odds.ts";

const fakes = (n: number) => new Set(Array.from({ length: n }, (_, i) => i + 1));
const share = (n: number, replies: number, times = 3000) => {
  let paid = 0;
  for (let i = 0; i < times; i++) if (play(200, fakes(n), replies).paid) paid++;
  return paid / times;
};

test("80 fake buyers of 200 rarely win when everyone answers", () => {
  const won = share(80, 1);
  assert.ok(won > 0.015 && won < 0.042, `${won}`);
});

test("silence from everyone else lets 80 win, but never six", () => {
  assert.ok(share(80, 0, 300) > 0.99);
  assert.equal(share(6, 0, 300), 0);
});
