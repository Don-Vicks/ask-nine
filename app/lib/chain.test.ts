import assert from "node:assert/strict";
import { test } from "node:test";
import { steady } from "./chain.ts";

test("a busy server is asked again, and a real refusal isn't", async () => {
  let asks = 0;
  const busyOnce = async () => {
    if (++asks === 1) throw { code: -32004, message: "preflight queue full; retry later" };
    return "in";
  };
  assert.equal(await steady(busyOnce), "in");
  assert.equal(asks, 2);

  asks = 0;
  await assert.rejects(steady(async () => {
    asks++;
    throw { code: -32602, message: "invalid parameters" };
  }));
  assert.equal(asks, 1);
});
