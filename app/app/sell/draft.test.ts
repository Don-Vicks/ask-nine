import assert from "node:assert/strict";
import { test } from "node:test";
import { draft, remember } from "./draft.ts";
import { EMPTY, tokenOf } from "./form.ts";

/** Somewhere to keep things, like a browser has. */
function storage() {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
}
const NETWORK = { token: "dollar", usdc: "usdc" };

test("a draft keeps the money they chose, and one from before there was a choice is in practice money", () => {
  Object.defineProperty(globalThis, "sessionStorage", { value: storage(), configurable: true });
  draft.write({ ...EMPTY, item: "Print shirt", paidIn: "usdc" });
  const back = { ...EMPTY, ...draft.read() };
  assert.deepEqual([back.item, tokenOf(back, false, NETWORK)], ["Print shirt", "usdc"]);
  // Saved again once it's open, with its details still to go.
  draft.write({ ...back, opened: "7", by: "me", older: false });
  assert.deepEqual([draft.read().opened, draft.read().paidIn], ["7", "usdc"]);
  draft.clear();
  assert.deepEqual(draft.read(), {});

  const { paidIn: _, ...old } = EMPTY;
  draft.write(old);
  assert.equal(tokenOf({ ...EMPTY, ...draft.read() }, false, NETWORK), "dollar");
});

test("a browser that won't keep anything doesn't stop the form", () => {
  const no = () => {
    throw new Error("Not allowed");
  };
  const kept = remember("x", no);
  kept.write({ a: 1 });
  kept.clear();
  assert.deepEqual(kept.read(), {});
});
