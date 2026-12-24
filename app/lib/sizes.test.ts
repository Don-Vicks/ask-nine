import assert from "node:assert/strict";
import { test } from "node:test";
import { countSizes, readSizes, sizesProblem } from "./sizes.ts";

test("sizes are read the way a shop types them", () => {
  assert.deepEqual(readSizes(" S, M,L ,, xl, s ,UK  10"), ["S", "M", "L", "xl", "UK 10"]);
  assert.deepEqual(readSizes(" , "), []);
  assert.equal(sizesProblem([]), undefined);
  assert.equal(sizesProblem(["S", "M"]), undefined);
  assert.ok(sizesProblem(["One size"]));
  assert.ok(sizesProblem(["Small medium large", "XL"]));
  assert.ok(sizesProblem(Array.from({ length: 13 }, (_, i) => `${i}`)));
});

test("the cutting list keeps the shop's order and leaves out nobody's size", () => {
  const orders = [{ size: "M" }, { size: "S" }, { size: "M" }, {}];
  assert.deepEqual(countSizes(["S", "M", "L"], orders), [
    { size: "S", count: 1 },
    { size: "M", count: 2 },
    { size: "L", count: 0 },
  ]);
});
