import assert from "node:assert/strict";
import { test } from "node:test";
import beacons from "./beacons.json" with { type: "json" };
import type { Chain } from "./chain.ts";
import { timeOf } from "./drand.ts";
import { type Letter, writeAnswer } from "./rules.ts";
import { Market, type Preorder } from "./market.ts";
import network from "./network.json" with { type: "json" };

const [{ round, signature }] = beacons;
const CLOSES = timeOf(round);

/** One group that has finished answering, and what moving it on sends to Stellar. */
function closed(letters: Letter[]) {
  const sent: string[] = [];
  const chain = {
    network,
    read: async (_at: string, method: string, _id: unknown, n: { u32(): number }) =>
      method === "get_batch" ? { places: letters.map((_, i) => i + 1) } : { ...letters[n.u32() - 1], came: null },
    send: async (_at: string, method: string) => void sent.push(method),
  };
  const p = { id: 1n, status: "Asking", batches: 1, sealed: letters.length, closes: BigInt(CLOSES), terms: { answer_secs: 86_400n } };
  return { sent, move: (now: number) => new Market(chain as unknown as Chain).moveOn(p as Preorder, now) };
}
const real = (place: number) => writeAnswer(network.market, 1n, place, true, CLOSES);
const junk: Letter = { commitment: new Uint8Array(32), sealed: new Uint8Array(129) };

test("an answer that can't be opened doesn't look like progress, and is dropped in time", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ signature }));

  const mixed = closed([real(1), junk]);
  assert.equal(await mixed.move(CLOSES + 5), "opened");
  assert.deepEqual(mixed.sent, ["open"]);

  // Saying it had moved would make whoever's watching ask again at once, for as long as it stays shut.
  const shut = closed([junk]);
  assert.equal(await shut.move(CLOSES + 5), null);
  assert.deepEqual(shut.sent, []);
  assert.equal(await shut.move(CLOSES + 86_401), "counted");
  assert.deepEqual(shut.sent, ["settle"]);

  const all = closed([real(1), real(2)]);
  assert.equal(await all.move(CLOSES + 5), "counted");
  assert.deepEqual(all.sent, ["open", "settle"]);
});

test("we show our own dollar, and what's finished in Circle's", async () => {
  const seen = async (token: string, status: string) => {
    const chain = { network, read: async () => ({ terms: { token }, status: [status] }) };
    return (await new Market(chain as unknown as Chain).look(1n)).preorder !== null;
  };
  assert.equal(await seen(network.token, "Open"), true);
  assert.equal(await seen(network.usdc, "Paid"), true);
  assert.equal(await seen(network.usdc, "Refunded"), true);
  // The app can't pay for an order in it, so an open one isn't offered.
  assert.equal(await seen(network.usdc, "Open"), false);
  assert.equal(await seen("SOMETHING-ELSE", "Paid"), false);
});
