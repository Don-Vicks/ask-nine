import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, type TestContext, test } from "node:test";
import { Keypair, nativeToScVal, scValToNative, xdr as sdk } from "@stellar/stellar-sdk";
import type { Preorder } from "../market.ts";
import { catchUp, fewAtOnce, keepFollowing, paidThrough, trailFor } from "./payments.ts";
import { fileStore } from "./store.ts";

const folder = mkdtempSync(join(tmpdir(), "ask-nine-payments-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const someone = () => Keypair.random().publicKey();
const [seller, middle, fake, real] = [someone(), someone(), someone(), someone()];
const xdr = (v: ReturnType<typeof nativeToScVal>) => v.toXDR("base64");
const transfer = (from: string, to: string, ledger: number) => ({
  id: `${ledger}-${from.slice(0, 4)}-${to.slice(0, 4)}`,
  ledger,
  topic: [
    xdr(nativeToScVal("transfer", { type: "symbol" })),
    xdr(nativeToScVal(from, { type: "address" })),
    xdr(nativeToScVal(to, { type: "address" })),
  ],
  value: xdr(nativeToScVal(10_000_000n, { type: "i128" })),
});

test("the record keeps payments the network has forgotten", async (t) => {
  // The network keeps a window of ledgers that moves on.
  const net = { oldest: 1, latest: 1000, events: [transfer(seller, middle, 500), transfer(middle, fake, 600)] };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { params } = JSON.parse(init.body as string);
    const start = params.startLedger ?? net.oldest;
    const end = params.endLedger ?? net.latest + 1;
    const events = net.events.filter((e) => e.ledger >= Math.max(start, net.oldest) && e.ledger < end);
    return Response.json({ result: { events, cursor: "", oldestLedger: net.oldest, latestLedger: net.latest } });
  });
  const store = fileStore(folder);
  const rpc = { url: "https://rpc.example", token: "TOKEN" };
  await catchUp(store, rpc);

  // A week later the network has forgotten both payments. The fake orders now.
  net.oldest = 5000;
  net.latest = 9000;
  net.events = [transfer(real, someone(), 8000)];
  const p = { terms: { seller } } as unknown as Preorder;
  const buyers = new Map([
    [real, 1],
    [fake, 2],
  ]);
  const trail = await trailFor(store, rpc, p, buyers, new Set());
  assert.deepEqual(
    trail.flagged.map((f) => [f.place, f.steps]),
    [[2, 2]],
  );
  assert.equal(trail.kept, true);
});

test("money sent round through the market to a fake seller is still followed", async (t) => {
  // The shop pays a helper. The helper orders from a preorder the fake is selling, so the
  // market pays the fake. The fake then orders from the shop.
  const [shop, helper, fakeSeller] = [someone(), someone(), someone()];
  const net = { oldest: 1, latest: 1000, events: [transfer(shop, helper, 500)] };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ result: { events: net.events, cursor: "", oldestLedger: net.oldest, latestLedger: net.latest } }),
  );
  const store = fileStore(mkdtempSync(join(tmpdir(), "ask-nine-market-")));
  const p = { terms: { seller: shop } } as unknown as Preorder;
  const buyers = new Map([[fakeSeller, 3]]);
  const ordered = async (account: string) => ({ paid: account === helper ? [fakeSeller] : [], missed: false });
  const rpc = { url: "https://rpc.example", token: "TOKEN" };
  const found = await trailFor(store, rpc, p, buyers, new Set(), ordered);
  assert.deepEqual(
    found.flagged.map((f) => [f.place, f.steps, f.byOrder]),
    [[3, 2, true]],
  );
  // Without following orders, the market hides it.
  assert.deepEqual((await trailFor(store, rpc, p, buyers, new Set())).flagged, []);
});

test("a new record on a network with very little history still starts", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ result: { events: [], cursor: "", oldestLedger: 1, latestLedger: 100 } }),
  );
  const store = fileStore(mkdtempSync(join(tmpdir(), "ask-nine-new-")));
  const read = await catchUp(store, { url: "https://rpc.example", token: "TOKEN" });
  assert.equal(read.ledger, 100);
});

test("a check that stops before the newest payments says so", async (t) => {
  // 25,000 ledgers to read and one chunk allowed: the result is marked behind.
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ result: { events: [], cursor: "", oldestLedger: 1, latestLedger: 25_000 } }),
  );
  const store = fileStore(mkdtempSync(join(tmpdir(), "ask-nine-behind-")));
  const p = { terms: { seller: someone() } } as unknown as Preorder;
  const rpc = { url: "https://rpc.example", token: "TOKEN" };
  assert.equal((await trailFor(store, rpc, p, new Map(), new Set(), undefined, { chunks: 1 })).behind, true);
  assert.equal((await trailFor(store, rpc, p, new Map(), new Set(), undefined, { chunks: 5 })).behind, undefined);
});

test("a lookup Stellar didn't answer makes the result partial, and keeps what was found", async (t) => {
  const [shop, helper, busy, fakeSeller] = [someone(), someone(), someone(), someone()];
  const events = [transfer(shop, helper, 500), transfer(shop, busy, 501)];
  t.mock.method(globalThis, "fetch", async () => Response.json({ result: { events, cursor: "", oldestLedger: 1, latestLedger: 1000 } }));
  const store = fileStore(mkdtempSync(join(tmpdir(), "ask-nine-partial-")));
  const p = { id: 1n, terms: { seller: shop } } as unknown as Preorder;
  const sold = { id: 7n, orders: 20, terms: { seller: fakeSeller, minimum: 20 } } as unknown as Preorder;
  let down = "";
  const market = {
    orders: async (account: string) => {
      if (account === busy && down === "orders") throw new Error("busy");
      return account === helper ? [7n] : account === busy ? [8n] : [];
    },
    preorder: async (id: bigint) => {
      if (id === 8n && down === "preorder") throw new Error("busy");
      return id === 7n ? sold : null;
    },
    sales: async () => {
      if (down === "sales") throw new Error("busy");
      return [];
    },
    place: async () => null,
  };
  const check = () =>
    trailFor(store, { url: "https://rpc.example", token: "TOKEN" }, p, new Map([[fakeSeller, 3]]), new Set(), paidThrough(market, 1n, fewAtOnce(2, 5000)));
  for (down of ["orders", "preorder", "sales"]) {
    const trail = await check();
    assert.equal(trail.partial, true, down);
    assert.deepEqual(trail.flagged.map((f) => f.place), [3]);
  }
  // Nothing about the failure is kept: the next one is whole.
  down = "";
  assert.equal("partial" in (await check()), false);
});

test("fakes paid through a refund bigger than their price are followed, and ordinary refunds aren't", async (t) => {
  const [shop, helper, stranger] = [someone(), someone(), someone()];
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ result: { events: [transfer(shop, helper, 500)], cursor: "", oldestLedger: 1, latestLedger: 1000 } }),
  );
  const store = fileStore(mkdtempSync(join(tmpdir(), "ask-nine-bond-")));
  const all = new Map<bigint, { p: Preorder; buyer: string }>();
  /** One of $50 with $15 of it upfront, refunded the way the contract does it (`give_back`). */
  const refunded = (id: bigint, seller: string, bond: bigint, { ahead = true, failed = true } = {}) => {
    const terms = { seller, price: 50n, upfront: 15n, bond, places: 20, minimum: 20 };
    const refund = ahead ? 35n + (failed ? bond : 0n) : 50n;
    const buyer = someone();
    all.set(id, { p: { id, status: "Refunded", orders: ahead ? 20 : 19, refund, terms } as unknown as Preorder, buyer });
    return buyer;
  };
  const others = Array.from({ length: 19 }, someone);
  let down = false;
  const market = {
    orders: async () => [],
    sales: async (who: string) => [...all.values()].filter(({ p }) => p.terms.seller === who).map(({ p }) => p.id),
    preorder: async (id: bigint) => all.get(id)?.p ?? null,
    place: async (id: bigint, n: number) => {
      if (down && n === 20) throw new Error("busy");
      return { buyer: n === 1 ? all.get(id)!.buyer : others[n - 2], refunded: true };
    },
  };
  const buyers = [
    refunded(1n, shop, 50n), // the one being checked: it can't flag its own buyers
    refunded(2n, shop, 50n), // the shop's own, with a bond as big as the price
    refunded(3n, helper, 16n), // a helper's, where buyers come out only a little ahead
    refunded(4n, shop, 15n), // what the app makes: everything back, and nothing more
    refunded(5n, shop, 0n),
    refunded(6n, shop, 50n, { ahead: false }),
    refunded(7n, shop, 50n, { failed: false }), // no random number came
    refunded(8n, stranger, 50n), // the shop never paid this seller
  ];
  // Paid, not refunded, so the bond went back to the shop.
  const paid = refunded(9n, shop, 50n);
  Object.assign(all.get(9n)!.p, { status: "Paid", refund: 0n });
  const places = new Map([...buyers, paid].map((b, i) => [b, i + 1]));
  const check = () =>
    trailFor(store, { url: "https://rpc.example", token: "TOKEN" }, all.get(1n)!.p, places, new Set(), paidThrough(market, 1n, fewAtOnce(5, 5000)));
  const trail = await check();
  assert.deepEqual(
    trail.flagged.map((f) => [f.place, f.steps, f.via, f.byOrder]),
    [
      [2, 1, null, true],
      [3, 2, helper, true],
    ],
  );
  assert.equal(trail.partial, undefined);
  // A buyer who couldn't be read may be a fake.
  down = true;
  assert.deepEqual(await check().then((c) => [c.flagged.length, c.partial]), [2, true]);
});

test("a shop can't bury a sale under hundreds of others without the check saying it's partial", async () => {
  const market = {
    orders: async () => [],
    sales: async (_who: string, skip = 0) => Array.from({ length: 20 }, (_, i) => BigInt(skip + i + 1)),
    preorder: async () => null,
    place: async () => null,
  };
  assert.deepEqual(await paidThrough(market, 0n, fewAtOnce(10, 5000))(someone()), { paid: [], missed: true });
});

test("only a few lookups run at once, and the rest are given up when the time's gone", async () => {
  let [running, most] = [0, 0];
  const look = fewAtOnce(3, 5000);
  const one = async () => {
    most = Math.max(most, ++running);
    await new Promise((r) => setTimeout(r, 1));
    running -= 1;
  };
  await Promise.all(Array.from({ length: 20 }, (_, i) => look(i === 4 ? () => one().then(() => Promise.reject(new Error("busy"))) : one).catch(() => {})));
  assert.deepEqual([running, most], [0, 3]);

  let started = 0;
  const short = fewAtOnce(1, 20);
  const stuck = () => (started++, new Promise(() => {}));
  const all = await Promise.allSettled([short(stuck), short(stuck), short(stuck)]);
  assert.ok(all.every((r) => r.status === "rejected"));
  assert.equal(started, 1);
});

/** A network that answers about the senders it's asked for, the way Stellar does. Says who that was. */
function busyNetwork(t: TestContext) {
  const net = { oldest: 1, latest: 30_000, events: [] as ReturnType<typeof transfer>[], asked: [] as string[][] };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { params } = JSON.parse(init.body as string);
    const senders = params.filters.flatMap((f: { topics: string[][] }) => f.topics.map(([, from]) => from));
    if (senders.length) net.asked.push(senders.map((s: string) => (s === "*" ? s : scValToNative(sdk.ScVal.fromXDR(s, "base64")))));
    const start = Math.max(params.startLedger, net.oldest);
    const events = net.events.filter((e) => e.ledger >= start && e.ledger < (params.endLedger ?? Infinity) && senders.includes(e.topic[1]));
    return Response.json({ result: { events, cursor: "", oldestLedger: net.oldest, latestLedger: net.latest } });
  });
  return net;
}
const usdc = { url: "https://rpc.example", token: "USDC", followed: true };
const made = () => fileStore(mkdtempSync(join(tmpdir(), "ask-nine-usdc-")));

test("in Circle's dollar only the accounts the shop's money reached are recorded, and they stay on record", async (t) => {
  const net = busyNetwork(t);
  const [shop, helper, buyer, other] = [someone(), someone(), someone(), someone()];
  net.events = [transfer(shop, helper, 500), transfer(helper, buyer, 29_000), transfer(other, someone(), 600)];
  const store = made();
  const p = { id: 1n, terms: { seller: shop, token: "USDC" } } as unknown as Preorder;
  const market = { orders: async () => [], sales: async () => [], preorder: async () => p, place: async () => null };
  // The regular check reads it before anyone has ordered.
  await keepFollowing(store, usdc, market, [1n], new Set(), Infinity);
  assert.ok(net.asked.every((senders) => !senders.includes("*") && !senders.includes(other)));

  // Weeks later the network has forgotten all of it.
  net.oldest = 29_500;
  net.latest = 40_000;
  net.events = [];
  net.asked.length = 0;
  const trail = await trailFor(store, usdc, p, new Map([[buyer, 4], [other, 5]]), new Set());
  assert.deepEqual(trail.flagged.map((f) => [f.place, f.steps]), [[4, 2]]);
  assert.deepEqual([trail.kept, trail.buyers], [true, 2]);
  // Only what's new since then was asked for.
  assert.deepEqual(net.asked, [[shop], [helper], [buyer]]);
});

test("buyers who got their USDC from the same exchange as the shop aren't called fakes", async (t) => {
  const net = busyNetwork(t);
  const [shop, exchange, buyer, fake] = [someone(), someone(), someone(), someone()];
  net.events = [
    transfer(shop, exchange, 500),
    transfer(shop, fake, 501),
    transfer(exchange, buyer, 29_000),
    ...Array.from({ length: 120 }, (_, i) => transfer(exchange, someone(), 29_001 + i)),
  ];
  const store = made();
  const p = { id: 1n, terms: { seller: shop } } as unknown as Preorder;
  const check = () => trailFor(store, usdc, p, new Map([[buyer, 1], [fake, 2]]), new Set());
  assert.deepEqual((await check()).flagged.map((f) => f.place), [2]);
  // Once it's known for an exchange, it isn't read again.
  net.asked.length = 0;
  net.latest += 10;
  assert.deepEqual((await check()).flagged.map((f) => f.place), [2]);
  assert.ok(!net.asked.flat().includes(exchange));
  // A shop that has paid a crowd is still followed itself.
  const big = { id: 2n, terms: { seller: exchange } } as unknown as Preorder;
  assert.deepEqual((await trailFor(store, usdc, big, new Map([[buyer, 1]]), new Set())).flagged.map((f) => f.place), [1]);
});

test("a shop can't wipe a warning by having its helper pay a crowd", async (t) => {
  const net = busyNetwork(t);
  const [shop, helper, fake, later] = [someone(), someone(), someone(), someone()];
  net.events = [transfer(shop, helper, 500), transfer(helper, fake, 600)];
  const store = made();
  const p = { id: 1n, terms: { seller: shop } } as unknown as Preorder;
  const check = () => trailFor(store, usdc, p, new Map([[fake, 1], [later, 2]]), new Set());
  assert.deepEqual(await check().then((c) => [c.flagged.map((f) => f.place), c.stopped]), [[1], undefined]);
  net.latest = 31_000;
  net.events.push(transfer(helper, later, 30_500), ...Array.from({ length: 100 }, (_, i) => transfer(helper, someone(), 30_600 + i)));
  // What it paid after that can't be told from an exchange's payments, so the page says it stopped there.
  assert.deepEqual(await check().then((c) => [c.flagged.map((f) => f.place), c.stopped]), [[1], true]);
});

test("a shop can't stop the check by paying hundreds: it says it's partial, and carries on next time", async (t) => {
  const net = busyNetwork(t);
  const [shop, fake] = [someone(), someone()];
  const helpers = Array.from({ length: 60 }, someone);
  net.latest = 2000;
  net.events = [...helpers.map((h, i) => transfer(shop, h, 500 + i)), transfer(helpers[59], fake, 900)];
  const store = made();
  const p = { id: 1n, terms: { seller: shop } } as unknown as Preorder;
  const check = (ms: number) => trailFor(store, usdc, p, new Map([[fake, 1]]), new Set(), undefined, { ms });
  assert.equal((await check(0)).partial, true);
  // The network stops answering after the shop's payments and the first helpers'.
  const answer = globalThis.fetch;
  let asks = 0;
  t.mock.method(globalThis, "fetch", (...args: Parameters<typeof fetch>) => (++asks > 4 ? new Promise<Response>(() => {}) : answer(...args)));
  const cut = await check(300);
  assert.deepEqual([cut.flagged, cut.partial], [[], true]);
  t.mock.method(globalThis, "fetch", answer);
  net.asked.length = 0;
  net.latest += 1;
  const whole = await check(5000);
  assert.deepEqual([whole.flagged.map((f) => f.place), whole.partial], [[1], undefined]);

  // More than it will follow at one step.
  const many = busyNetwork(t);
  many.latest = 2000;
  many.events = Array.from({ length: 501 }, (_, i) => transfer(shop, someone(), 500 + i));
  assert.equal((await trailFor(made(), usdc, p, new Map(), new Set(), undefined, { ms: 20_000 })).partial, true);
});

test("the regular check reads only for shops selling in that dollar, and stops when it's told", async (t) => {
  const net = busyNetwork(t);
  const shops = { 1: someone(), 2: someone() } as Record<string, string>;
  const market = {
    orders: async () => [],
    sales: async () => [],
    preorder: async (id: bigint) => ({ id, terms: { seller: shops[String(id)], token: id === 1n ? "USDC" : "PRACTICE" } }) as unknown as Preorder,
    place: async () => null,
  };
  await keepFollowing(made(), usdc, market, [1n, 2n], new Set(), Date.now() / 1000 - 1);
  assert.deepEqual(net.asked, []);
  await keepFollowing(made(), usdc, market, [1n, 2n], new Set(), Date.now() / 1000 + 20);
  assert.deepEqual([...new Set(net.asked.flat())], [shops[1]]);
});

test("money in one token doesn't point at orders in the other", async () => {
  const [helper, seller] = [someone(), someone()];
  const sale = (token: string) => ({ status: "Paid", orders: 20, terms: { token, seller, minimum: 20 } }) as unknown as Preorder;
  const market = { orders: async () => [7n], sales: async () => [], preorder: async () => sale("PRACTICE"), place: async () => null };
  assert.deepEqual((await paidThrough(market, 1n, fewAtOnce(5, 5000), "USDC")(helper)).paid, []);
  assert.deepEqual((await paidThrough(market, 1n, fewAtOnce(5, 5000), "PRACTICE")(helper)).paid, [seller]);
});
