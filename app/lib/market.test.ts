import assert from "node:assert/strict";
import { test } from "node:test";
import beacons from "./beacons.json" with { type: "json" };
import { Address, scValToNative, type xdr } from "@stellar/stellar-sdk";
import { type Chain, ContractError, type Person } from "./chain.ts";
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

test("we show preorders in our own dollar and in Circle's, and no others", async () => {
  const seen = async (token: string, status: string) => {
    const chain = { network, read: async () => ({ terms: { token }, status: [status] }) };
    return (await new Market(chain as unknown as Chain).look(1n)).preorder !== null;
  };
  for (const status of ["Open", "Paid", "Refunded"]) {
    assert.equal(await seen(network.token, status), true);
    assert.equal(await seen(network.usdc, status), true);
    assert.equal(await seen("SOMETHING-ELSE", status), false);
  }
});

test("an order, a balance and a bond are in the preorder's own money", async () => {
  const asked: unknown[] = [];
  const chain = {
    network,
    read: async (at: string, method: string) => (asked.push([method, at]), 0n),
    send: async (_at: string, method: string, args: xdr.ScVal[], _who: unknown, pays: bigint, token: string) => {
      asked.push([method, pays, token]);
      if (method === "create") assert.equal(scValToNative(args[0]).token, token);
      return { result: 1, hash: "" };
    },
  };
  const market = new Market(chain as unknown as Chain);
  const me = { address: Address.contract(Buffer.alloc(32, 1)).toString() } as Person;
  await market.balance(me.address);
  await market.balance(me.address, network.usdc);
  await market.order(1n, me, 50n);
  await market.order(1n, me, 50n, network.usdc);
  const terms = { item: "x", shop: "y", price: 50n, upfront: 15n, bond: 15n, places: 40, minimum: 20, order_by: 1n, deliver_by: 2n, grace: 1n, answer_secs: 1n };
  await market.create(me, terms, network.usdc);
  assert.deepEqual(asked, [
    ["balance", network.token],
    ["balance", network.usdc],
    ["order", 50n, network.token],
    ["order", 50n, network.usdc],
    ["create", 600n, network.usdc],
  ]);
});

test("a refund the contract couldn't deliver is found and sent on", async () => {
  // Real addresses, because these are read back out of what's sent to Stellar.
  const [seller, ...buyers] = Array.from({ length: 4 }, (_, i) => Address.contract(Buffer.alloc(32, i + 1)).toString());
  const owed = new Map([[seller, 5n], [buyers[1], 35n], [buyers[2], 35n]]);
  const sent: string[] = [];
  const chain = {
    network,
    read: async (_at: string, method: string, one: xdr.ScVal, two: xdr.ScVal) =>
      method === "get_owed" ? (owed.get(scValToNative(two)) ?? 0n) : { buyer: buyers[scValToNative(two) - 1], refunded: true },
    send: async (_at: string, method: string, [, person]: xdr.ScVal[]) => {
      const to = scValToNative(person);
      // This one's account still can't take it.
      if (to === buyers[2]) throw new ContractError(13, "no trustline");
      sent.push(`${method} ${to}`);
      owed.delete(to);
    },
  };
  const p = { id: 1n, status: "Refunded", orders: 3, terms: { seller, token: network.token } } as Preorder;
  const market = new Market(chain as unknown as Chain);
  // Every place is marked refunded, but two buyers and the shop haven't had their money.
  assert.equal(await market.refundNext(p), 2);
  assert.deepEqual(sent, [`claim ${seller}`, `claim ${buyers[1]}`]);
  // The one that can't be delivered doesn't look like progress, or it would be tried for ever.
  assert.equal(await market.refundNext(p), 0);
});
