import assert from "node:assert/strict";
import { test } from "node:test";
import { DOLLAR } from "./market.ts";
import { fromNaira, naira } from "./naira.ts";

test("a price typed in naira comes back as the same naira", () => {
  for (const typed of [1500, 12_000, 45_000, 69_900, 250_000]) {
    assert.equal(naira(fromNaira(typed)), `₦${typed.toLocaleString("en-NG")}`);
    assert.equal(fromNaira(typed) % (DOLLAR / 100n), 0n);
  }
  assert.equal(naira(50n * DOLLAR), "₦69,900");
});
