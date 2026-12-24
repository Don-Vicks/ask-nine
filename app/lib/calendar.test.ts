import assert from "node:assert/strict";
import { test } from "node:test";
import { calendar } from "./calendar.ts";
import { DOLLAR, type Preorder } from "./market.ts";

const p = {
  id: 7n,
  terms: { item: "Adire boubou, long; “sea” blue 👗 with a very long name that goes on and on", shop: "Kemi", price: 50n * DOLLAR, upfront: 0n, bond: 0n, deliver_by: 1_800_000_000n, grace: 1_209_600n },
} as Preorder;

test("a phone's calendar can read it, however odd the item's name", () => {
  const file = calendar(p, "https://shop.example/p/7", 1_799_000_000);
  const lines = file.split("\r\n");
  assert.equal(lines.pop(), "");
  assert.ok(lines.every((l) => Buffer.byteLength(l) <= 75 && !/[\r\n]/.test(l)));
  const whole = file.replace(/\r\n /g, "");
  assert.match(whole, /SUMMARY:Has your Adire boubou\\, long\\; “sea” blue 👗/);
  assert.match(whole, /DTSTART:20270115T080000Z/);
  assert.equal(whole.match(/BEGIN:VEVENT/g)!.length, whole.match(/END:VEVENT/g)!.length);
});
