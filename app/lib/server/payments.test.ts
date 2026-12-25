import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Keypair, nativeToScVal } from "@stellar/stellar-sdk";
import type { Preorder } from "../market.ts";
import { catchUp, fewAtOnce, paidThrough, trailFor } from "./payments.ts";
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
  assert.equal((await trailFor(store, rpc, p, new Map(), new Set(), undefined, 1)).behind, true);
  assert.equal((await trailFor(store, rpc, p, new Map(), new Set(), undefined, 5)).behind, undefined);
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
