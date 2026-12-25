import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { scValToNative, xdr } from "@stellar/stellar-sdk";
import { addressOf, type Chain, ContractError } from "./chain.ts";
import { DOLLAR } from "./market.ts";
import network from "./network.json" with { type: "json" };
import { getUsdc, KEEP, quote, short, unwritten, USDC, written } from "./usdc.ts";

const ME = { address: addressOf(new Uint8Array(32).fill(1))! };
const PAYER = "GBDEVU63Y6NTHJQQZIKVTC23NWLQVP3WJ2RI2OTSJTNYOIGICST6DUXR";
const PRICE = 50n * DOLLAR;

test("the money in network.json is Circle's, from its own issuer", () => {
  assert.equal(USDC.contractId(network.passphrase), network.usdc);
});

test("amounts are written the way the exchange reads them", () => {
  assert.equal(written(PRICE), "50.0000000");
  assert.equal(written(1n), "0.0000001");
  for (const n of [0n, 1n, 123n, PRICE, 12_345_678_901n]) assert.equal(unwritten(written(n)), n);
  assert.equal(unwritten("28.8"), 288_000_000n);
});

test("it gets whole dollars, and never too few", () => {
  assert.equal(short(PRICE, 0n), PRICE);
  assert.equal(short(PRICE, PRICE), 0n);
  assert.equal(short(PRICE, PRICE + 1n), 0n);
  assert.equal(short(PRICE, PRICE - 1n), DOLLAR);
  assert.equal(short(322_000_000n, 0n), 33n * DOLLAR);
});

/** An exchange that sells at these prices, and the accounts either side of it. */
function set(t: TestContext, { ways = ["30"], me = 0n, payer = null as bigint | null | Error, xlm = 10_000n * DOLLAR, sold = true } = {}) {
  const did: string[] = [];
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ _embedded: { records: ways.map((source_amount, i) => ({ source_amount, path: i ? [{ asset_type: "credit_alphanum4", asset_code: "VIA", asset_issuer: PAYER }] : [] })) } }),
  );
  const chain = {
    network,
    payer: PAYER,
    lumens: async () => xlm,
    read: async (_token: string, _method: string, who: xdr.ScVal) => {
      if (scValToNative(who) === ME.address) return me;
      if (payer === null) throw new ContractError(13, "no trustline");
      if (payer instanceof Error) throw payer;
      return payer;
    },
    asPayer: async (...ops: xdr.Operation[]) => {
      const swap = ops[1].body().pathPaymentStrictReceiveOp();
      if (!sold) throw new Error("Stellar didn’t take it. Try again.");
      did.push(`buy ${swap.destAmount()} for up to ${swap.sendMax()} by ${swap.path().length}`);
    },
    send: async (token: string, method: string, [from, to, amount]: xdr.ScVal[]) => {
      assert.deepEqual([token, method, scValToNative(from), scValToNative(to)], [network.usdc, "transfer", PAYER, ME.address]);
      did.push(`move ${scValToNative(amount)}`);
    },
  };
  return { did, go: () => getUsdc(chain as unknown as Chain, ME, PRICE) };
}

test("it buys what's missing by the cheapest way, and moves it to the person's account", async (t) => {
  const { did, go } = set(t, { ways: ["30", "20", "40"] });
  await go();
  assert.deepEqual(did, [`buy ${PRICE} for up to ${24n * DOLLAR} by 1`, `move ${PRICE}`]);
});

test("doing it again after it stopped buys nothing twice", async (t) => {
  // Bought, but it never got moved.
  const half = set(t, { payer: PRICE });
  await half.go();
  assert.deepEqual(half.did, [`move ${PRICE}`]);
  // Some of it was left over from before.
  const some = set(t, { payer: 20n * DOLLAR });
  await some.go();
  assert.deepEqual(some.did, [`buy ${30n * DOLLAR} for up to ${36n * DOLLAR} by 0`, `move ${PRICE}`]);
  // Not knowing what's there isn't the same as nothing being there.
  const lost = set(t, { payer: new Error("Network Error") });
  await assert.rejects(lost.go(), /Network Error/);
  assert.deepEqual(lost.did, []);
  // All there already.
  const all = set(t, { me: PRICE });
  await all.go();
  assert.deepEqual(all.did, []);
});

test("it says so, and spends nothing, when it can't be done", async (t) => {
  const none = set(t, { ways: [] });
  await assert.rejects(none.go(), /isn’t enough test USDC on sale/);
  const poor = set(t, { xlm: KEEP + 30n * DOLLAR });
  await assert.rejects(poor.go(), /used up its free test money/);
  const gone = set(t, { sold: false });
  await assert.rejects(gone.go(), /couldn’t fill that/);
  assert.deepEqual([...none.did, ...poor.did, ...gone.did], []);
  t.mock.method(globalThis, "fetch", async () => new Response("busy", { status: 503 }));
  await assert.rejects(quote(PRICE), /didn’t answer/);
});
