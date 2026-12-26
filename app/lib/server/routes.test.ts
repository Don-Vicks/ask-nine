// Runs the real routes, with files for a store and a pretend Stellar, and tries them as the wrong
// person. Nothing here touches the network. lib/server/try.ts does the same on a running site.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { StrKey } from "@stellar/stellar-sdk";
import { newBrowserKey, sign } from "../account.ts";
import { toHex } from "../bytes.ts";
import { Chain } from "../chain.ts";
import { Market, type Preorder } from "../market.ts";
import network from "../network.json" with { type: "json" };
import { proofOf } from "./proof.ts";

// Next's own ways of finding a file, so Node can open the routes as they are.
const APP = new URL("../../", import.meta.url);
const later: Promise<unknown>[] = [];
Object.assign(globalThis, { runAfter: (act: () => unknown) => later.push(Promise.resolve().then(act)) });
registerHooks({
  resolve(name, context, next) {
    if (name === "next/server") return { url: "data:text/javascript,export const after = globalThis.runAfter", shortCircuit: true };
    if (!name.startsWith("@/")) return next(name, context);
    const url = new URL(name.slice(2), APP);
    return next(existsSync(url) ? url.href : `${url.href}.ts`, context);
  },
  load(url, context, next) {
    if (!url.startsWith("file:") || !url.endsWith(".json")) return next(url, context);
    return { format: "module", source: `export default ${readFileSync(new URL(url), "utf8")}`, shortCircuit: true };
  },
});

// The store is a folder of its own, whatever this computer is set up with.
const folder = mkdtempSync(join(tmpdir(), "ask-nine-routes-"));
const home = process.cwd();
process.chdir(folder);
after(() => {
  process.chdir(home);
  rmSync(folder, { recursive: true });
});
for (const name of ["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL", "DATABASE_URL", "POSTGRES_URL", "RESEND_API_KEY", "SITE_URL"]) delete process.env[name];
Object.assign(process.env, { SESSION_SECRET: "only for tests", CRON_SECRET: "the regular check", NODE_ENV: "test" });

// Stellar has nothing to say, and anything else asked for is a mistake.
const rung: string[] = [];
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith("https://fcm.googleapis.com/")) return rung.push(String(url)), new Response(null, { status: 201 });
  const { method } = JSON.parse(String(init?.body));
  assert.equal(method, "getEvents");
  return Response.json({ result: { events: [], cursor: "", oldestLedger: 1, latestLedger: 100 } });
};
// Waiting for Stellar to catch up takes 1.5 seconds a time.
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = ((act: () => void, ms?: number) => realTimeout(act, ms === 1500 ? 0 : ms)) as typeof setTimeout;

const open = (path: string) => import(pathToFileURL(join(fileURLToPath(APP), "app/api", path, "route.ts")).href);
const [listing, delivery, deliveries, arrived, news, bell, trail] = await Promise.all(
  ["", "delivery", "deliveries", "arrived", "news", "bell", "trail"].map((name) => open(join("preorders/[id]", name))),
);
const [session, cron, setup] = [await open("session"), await open("cron"), (await import("./setup.ts")) as typeof import("./setup.ts")];

const account = (letter: string) => `C${letter.repeat(55)}`;
const [SHOP, ADA, BOB, STRANGER] = ["A", "B", "D", "E"].map(account);
const NOW = Math.floor(Date.now() / 1000);
const DAY = 86_400;
const PLACES = [ADA, BOB, ...Array.from({ length: 18 }, (_, i) => account("FGHIJKLMNOPQRSTUVW"[i]))];

const all = new Map<bigint, Preorder>();
const make = (id: bigint, change: Partial<Preorder> = {}) => {
  const terms = {
    seller: SHOP, token: network.token, item: "Two-piece", shop: "Palmgrove", price: 500_000_000n, upfront: 0n, bond: 0n, places: 20, minimum: 20,
    order_by: BigInt(NOW + DAY), deliver_by: BigInt(NOW + 9 * DAY), grace: 1000n, answer_secs: 86_400n,
  };
  const p: Preorder = { id, terms, status: "Open", orders: 20, round: 0n, batches: 0, asked: [], closes: 0n, sealed: 0, yes: 0, no: 0, split: false, refund: 0n, ...change };
  all.set(id, p);
  return p;
};
const moved: bigint[] = [];
const stellar = {
  look: async (id: bigint) => ({ there: all.has(id), preorder: all.get(id) ?? null }),
  preorder: async (id: bigint) => all.get(id) ?? null,
  place: async (_id: bigint, n: number) => ({ buyer: PLACES[n - 1], refunded: false }),
  placeOf: async (_id: bigint, who: string) => PLACES.indexOf(who) + 1 || null,
  orders: async (): Promise<bigint[]> => [],
  sales: async (): Promise<bigint[]> => [],
  batch: async () => null,
  answer: async () => null,
  moveOn: async (p: Preorder) => (moved.push(p.id), all.set(p.id, { ...p, status: "Paid" }), "counted"),
  refundNext: async () => 0,
  owed: async () => 0n,
  sendOwed: async () => 0,
};
Object.assign(Market.prototype, stellar);
/** What each account that pays fees has, in XLM. A new one is given 10,000. */
const purses = new Map<string, number>();
let handingOut = true;
Chain.prototype.lumens = async function (this: Chain) {
  if (!purses.has(this.payer) && !handingOut) throw new Error("The test network isn’t handing out accounts right now.");
  if (!purses.has(this.payer)) purses.set(this.payer, 10_000);
  return BigInt(purses.get(this.payer)!) * 10_000_000n;
};

const REACH = {
  endpoint: "https://fcm.googleapis.com/fcm/send/ada",
  p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
};
const TO = { name: "Ada", address: "1 Sample Street", phone: "+15550100000", email: "ada@mail.example" };

type Handler = (request: Request, context: unknown) => Promise<Response>;
async function ask(handle: Handler, { token, id = 1n, body, method = "GET" }: { token?: string; id?: bigint; body?: unknown; method?: string } = {}) {
  const request = new Request(`https://shop.example/api/preorders/${id}`, {
    method: body === undefined ? method : "PUT",
    headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const answer = await handle(request, { params: Promise.resolve({ id: String(id) }) });
  const said = await answer.json();
  await Promise.all(later.splice(0));
  return { status: answer.status, said };
}
const { secrets } = setup.shelf();
const tokenOf = (address: string, at = NOW - 60) => secrets.session(address, at).token;
const [shopToken, adaToken] = [SHOP, ADA].map((a) => tokenOf(a));

/** Every route that checks who's asking, with a request it would take from `who`. */
const ref = "0".repeat(24);
const PRIVATE: { name: string; handle: Handler; body?: unknown; who: "shop" | "buyer" | "either" }[] = [
  { name: "saving the listing", handle: listing.PUT, body: { description: "Mine" }, who: "shop" },
  { name: "reading an address", handle: delivery.GET, who: "buyer" },
  { name: "saving an address", handle: delivery.PUT, body: TO, who: "buyer" },
  { name: "reading the parcel list", handle: deliveries.GET, who: "shop" },
  { name: "ticking parcels off", handle: deliveries.PUT, body: { refs: [ref], sent: true }, who: "shop" },
  { name: "saying it came", handle: arrived.PUT, body: { arrived: true }, who: "buyer" },
  { name: "posting an update", handle: news.POST, body: { words: "Hello" }, who: "shop" },
  { name: "asking for notifications", handle: bell.PUT, body: REACH, who: "either" },
];

/** Everyone who ordered gives an address, except `but`. */
async function everyone(p: Preorder, but: string[] = []) {
  for (const [i, buyer] of PLACES.slice(0, p.orders).entries()) {
    if (!but.includes(buyer)) await setup.shelf().saveDelivery(p, buyer, buyer === ADA ? TO : { name: `Buyer ${i + 1}`, address: "1 Sample Street" });
  }
}

const kept = () => readdirSync(join(folder, ".data")).filter((name) => !name.includes("count")).sort();
beforeEach(() => {
  rmSync(join(folder, ".data"), { recursive: true, force: true });
  all.clear();
  rung.length = moved.length = 0;
  purses.clear();
  handingOut = true;
  make(1n);
});

test("every private route refuses no token, and made-up, changed, expired and signed-out ones", async () => {
  await setup.shelf().saveDelivery(all.get(1n)!, ADA, TO);
  await setup.shelf().signOut(BOB, NOW);
  const before = kept();
  const [body, until, mark] = [adaToken.slice(0, 56), Number(adaToken.split(".")[1]), adaToken.split(".")[2]];
  const bad = {
    none: undefined,
    empty: "",
    "made up": `${SHOP}.${until}.${"A".repeat(43)}`,
    "someone else's name on it": `${SHOP}.${until}.${mark}`,
    "a later end": `${body}.${until + DAY}.${mark}`,
    "a changed mark": `${body}.${until}.${mark[0] === "A" ? "B" : "A"}${mark.slice(1)}`,
    expired: tokenOf(ADA, NOW - 31 * DAY),
    "an expired one of the shop's": tokenOf(SHOP, NOW - 31 * DAY),
    "signed out": tokenOf(BOB),
  };
  for (const { name, handle, body: sent } of PRIVATE) {
    for (const [what, token] of Object.entries(bad)) {
      const { status, said } = await ask(handle, { token, body: sent });
      assert.equal(status, 401, `${name}, ${what}`);
      assert.deepEqual(Object.keys(said), ["error"]);
    }
  }
  for (const token of Object.values(bad)) assert.equal((await ask(session.DELETE, { token, method: "DELETE" })).status, 401);
  assert.deepEqual(kept(), before);
});

test("every private route refuses the wrong person, and takes the right one", async () => {
  const shelf = setup.shelf();
  await everyone(all.get(1n)!);
  const before = kept();
  for (const { name, handle, body, who } of PRIVATE) {
    const wrong = { shop: [ADA, STRANGER], buyer: [SHOP, STRANGER], either: [STRANGER] }[who];
    for (const person of wrong) assert.equal((await ask(handle, { token: tokenOf(person), body })).status, 403, name);
  }
  assert.deepEqual(kept(), before);
  assert.equal((await shelf.delivery(1n, ADA) as typeof TO).address, TO.address);

  await shelf.markSent(all.get(1n)!, (await shelf.parcels(1n)).parcels.map((d) => d.ref), true, NOW);
  for (const { name, handle, body, who } of PRIVATE) {
    assert.equal((await ask(handle, { token: who === "shop" ? shopToken : adaToken, body })).status, 200, name);
  }
});

test("a buyer reads only their own address", async () => {
  const p = all.get(1n)!;
  await setup.shelf().saveDelivery(p, ADA, TO);
  await setup.shelf().saveDelivery(p, BOB, { name: "Bob", address: "2 Sample Street" });
  assert.deepEqual((await ask(delivery.GET, { token: adaToken })).said, { ...TO, sent: null, arrived: null });
  assert.equal((await ask(delivery.GET, { token: tokenOf(BOB) })).said.address, "2 Sample Street");
  // One who hasn't given theirs yet gets nothing, not somebody else's.
  assert.equal((await ask(delivery.GET, { token: tokenOf(PLACES[5]) })).said, null);
});

test("the shop's parcel list never says which place or account is whose", async () => {
  const p = all.get(1n)!;
  // Saved in the opposite order to their names, so the order can't give places away either.
  for (const [i, buyer] of PLACES.entries()) {
    await setup.shelf().saveDelivery(p, buyer, { name: `Buyer ${String.fromCharCode(90 - i)}`, address: "1 Sample Street" });
  }
  const list = async () => {
    const { status, said } = await ask(deliveries.GET, { token: shopToken });
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(said).sort(), ["here", "parcels"]);
    const { parcels } = said as { parcels: { name: string; ref: string }[] };
    assert.equal(parcels.length, 20);
    for (const one of parcels) assert.deepEqual(Object.keys(one).sort(), ["address", "late", "name", "ref", "sent"]);
    for (const buyer of [...PLACES, SHOP]) assert.ok(!JSON.stringify(said).includes(buyer));
    assert.deepEqual(parcels.map((d) => d.name), parcels.map((d) => d.name).sort());
    return parcels;
  };
  const parcels = await list();
  assert.equal((await ask(deliveries.PUT, { token: shopToken, body: { refs: [parcels[0].ref], sent: true } })).status, 200);
  await setup.shelf().saveArrived(p, PLACES[19], false);
  await list();
  // While they're being asked, it doesn't say whose hasn't come.
  make(1n, { status: "Asking", batches: 1, asked: [20], closes: BigInt(NOW + DAY) });
  assert.ok(!JSON.stringify(await list()).includes('"late":true'));
  // Nor before orders have closed, when each new address would be the newest order's, even once it's going ahead.
  const open = { ...p.terms, places: 40, order_by: BigInt(NOW + DAY) };
  for (const early of [{ orders: 19 }, { orders: 20, terms: open }]) {
    make(1n, early);
    assert.equal((await ask(deliveries.GET, { token: shopToken })).status, 409);
    assert.equal((await ask(deliveries.PUT, { token: shopToken, body: { refs: [parcels[0].ref], sent: true } })).status, 409);
  }
});

const HOUR = 3600;
/** The shop asks for its list, and tries to tick one off. Both have to agree on whether it's open. */
async function look() {
  const { status, said } = await ask(deliveries.GET, { token: shopToken });
  assert.equal((await ask(deliveries.PUT, { token: shopToken, body: { refs: [ref], sent: true } })).status, status);
  return status === 200 ? (said.parcels.length as number) : (said.error as string);
}

test("when the last place sells, the shop can't open its list before that buyer's address is in", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW * 1000 });
  const last = PLACES[19];
  await everyone(make(1n), [last]);
  await setup.shelf().saveBell(all.get(1n)!, "seller", REACH);
  assert.match(String(await look()), /^Orders have closed, .* within 60 minutes\.$/);
  t.mock.timers.tick(5 * 60_000);
  // It says the same however many are missing, and asking again doesn't start the hour again.
  assert.match(String(await look()), /within 55 minutes\.$/);
  assert.deepEqual(rung, []);
  const { status } = await ask(delivery.PUT, { token: tokenOf(last), body: { ...TO, name: "Last" } });
  assert.deepEqual([status, await look()], [200, 20]);
  // The shop hears that it's there, once.
  assert.equal(rung.length, 1);
  assert.equal((await ask(delivery.PUT, { token: tokenOf(last), body: { ...TO, name: "Last", address: "2 Sample Street" } })).status, 200);
  assert.deepEqual([rung.length, await look()], [1, 20]);
});

test("with every address in, the list opens as soon as the last place sells", async () => {
  await everyone(make(1n));
  assert.equal(await look(), 20);
});

test("an hour after the server first saw the last place sold, the list opens without the ones still missing", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW * 1000 });
  const [early, last] = [PLACES[3], PLACES[19]];
  // Any buyer's address starts the hour, before the shop has looked.
  await everyone(make(1n), [early, last, ADA]);
  assert.equal((await ask(delivery.PUT, { token: adaToken, body: TO })).status, 200);
  t.mock.timers.tick((HOUR - 1) * 1000);
  assert.match(String(await look()), /within 1 minute\.$/);
  t.mock.timers.tick(1000);
  assert.equal(await look(), 18);
  assert.equal((await ask(delivery.PUT, { token: tokenOf(early), body: TO })).status, 200);
  assert.equal(await look(), 19);
  // Saying they've been delivered doesn't open it any sooner.
  make(2n, { status: "Drawing", round: 1n });
  assert.equal((await ask(deliveries.GET, { token: shopToken, id: 2n })).status, 409);
  t.mock.timers.tick(HOUR * 1000);
  assert.equal((await ask(deliveries.GET, { token: shopToken, id: 2n })).status, 200);
});

test("when orders close by time, the list waits for every address, or an hour", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: NOW * 1000 });
  const terms = { ...all.get(1n)!.terms, places: 40, order_by: BigInt(NOW + 100) };
  await everyone(make(1n, { terms }));
  assert.equal(await look(), "You’ll get the addresses after orders close.");
  // Stellar can take a few seconds to show an order made just in time, so not on the dot.
  t.mock.timers.tick(100_000);
  assert.match(String(await look()), /within 1 minute\.$/);
  t.mock.timers.tick(60_000);
  assert.equal(await look(), 20);

  await setup.shelf().store.remove(`ask-nine:${network.market}:people:1`);
  await everyone(all.get(1n)!, [ADA]);
  assert.match(String(await look()), /within 59 minutes\.$/);
  t.mock.timers.tick((HOUR - 60) * 1000 - 1);
  assert.match(String(await look()), /within 1 minute\.$/);
  t.mock.timers.tick(1);
  assert.equal(await look(), 19);
});

test("a size can't change once orders have closed, and an address can", async () => {
  const p = all.get(1n)!;
  await setup.shelf().saveListing(p, { description: "", sizes: ["S", "M"], contact: "", guide: "", delivery: null });
  await setup.shelf().saveDelivery(p, ADA, { ...TO, size: "S" });
  const change = (body: object) => ask(delivery.PUT, { token: adaToken, body: { ...TO, ...body } }).then(({ status }) => status);
  assert.deepEqual([await change({ size: "M" }), await change({ size: "S", address: "2 Sample Street" })], [409, 200]);
});

test("signing out ends a copied token, and signing in again works", async () => {
  await everyone(all.get(1n)!);
  const copied = tokenOf(ADA, NOW - 5 * DAY);
  assert.equal((await ask(delivery.GET, { token: copied })).status, 200);
  assert.deepEqual(await ask(session.DELETE, { token: adaToken, method: "DELETE" }), { status: 200, said: { ok: true } });
  assert.equal((await ask(delivery.GET, { token: copied })).status, 401);
  assert.equal((await ask(delivery.GET, { token: adaToken })).status, 401);
  assert.equal((await ask(delivery.GET, { token: tokenOf(ADA, NOW + 60) })).status, 200);
  assert.equal((await ask(deliveries.GET, { token: shopToken })).status, 200);
});

test("a copied sign-in can't be used again, and a new fingerprint always can", async () => {
  const me = { address: StrKey.encodeContract(Buffer.alloc(32, 7)), key: newBrowserKey() };
  setup.market().chain.accountKey = async () => me.key.publicKey;
  const proof = async (at: number, key = me.key) => {
    const signed = await sign(key, proofOf(me.address, at));
    return { address: me.address, at, ...Object.fromEntries(Object.entries(signed).map(([k, v]) => [k, toHex(v)])) };
  };
  const signIn = (body: unknown) => ask(session.POST, { body });
  const now = Math.floor(Date.now() / 1000);

  // A stranger's try doesn't use up the real one.
  assert.equal((await signIn(await proof(now - 60, newBrowserKey()))).status, 401);
  const first = await proof(now - 60);
  const { status, said } = await signIn(first);
  assert.equal(status, 200);
  const again = await signIn(first);
  assert.deepEqual([again.status, /Use your fingerprint again/.test(again.said.error)], [401, true]);
  // Signing the same second again is still the same proof.
  assert.equal((await signIn(await proof(now - 60))).status, 401);
  // Someone who never heard back makes a new one.
  assert.equal((await signIn(await proof(now - 59))).status, 200);

  const unused = await proof(now - 30);
  assert.equal((await ask(session.DELETE, { token: said.token, method: "DELETE" })).status, 200);
  const late = await signIn(unused);
  assert.deepEqual([late.status, /Use your fingerprint again/.test(late.said.error)], [401, true]);
  assert.equal((await signIn(first)).status, 401);
  assert.equal((await signIn(await proof(Math.floor(Date.now() / 1000) + 2))).status, 200);
});

test("only the regular check can start it, and hundreds of empty preorders don't hold it up", async () => {
  for (const token of [undefined, "", "wrong", "the regular chec", shopToken]) assert.equal((await ask(cron.GET, { token })).status, 401);
  assert.deepEqual(moved, []);
  all.clear();
  for (let id = 1n; id <= 300n; id++) make(id, { orders: 0 });
  make(301n, { status: "Asking", batches: 1, asked: [1], closes: BigInt(NOW - 60) });
  const { status, said } = await ask(cron.GET, { token: "the regular check" });
  assert.deepEqual([status, said, moved], [200, { looked: 1, failed: 0 }, [301n]]);
  delete process.env.CRON_SECRET;
  assert.equal((await ask(cron.GET, { token: "undefined" })).status, 401);
  process.env.CRON_SECRET = "the regular check";
});

test("the regular check swaps a fee account that's running out, once, and everything uses the new one", async (t) => {
  const errors = t.mock.method(console, "error", () => {});
  const check = () => ask(cron.GET, { token: "the regular check" }).then(({ said }) => said.failed);
  const payer = async () => (await setup.mover()).chain.payer;
  const first = await payer();
  assert.deepEqual([await check(), await payer(), errors.mock.callCount()], [0, first, 0]);

  // No new one to be had: it says so, and keeps the old one.
  purses.set(first, 999);
  handingOut = false;
  assert.deepEqual([await check(), await payer()], [1, first]);
  assert.match(String(errors.mock.calls[0].arguments[0]), /down to 999 XLM/);

  handingOut = true;
  assert.deepEqual(await Promise.all([check(), check()]), [0, 0]);
  const second = await payer();
  assert.notEqual(second, first);
  assert.equal(purses.get(second), 10_000);
  assert.deepEqual([await check(), await payer()], [0, second]);
  // A check that looked before the swap doesn't undo it.
  assert.equal(await setup.shelf().swapFeeAccount("the old one", "one more"), true);
  assert.equal(await payer(), second);
});

test("the regular check says how many preorders it couldn't move on", async (t) => {
  make(1n, { status: "Asking", batches: 1, asked: [1], closes: BigInt(NOW - 60) });
  make(2n, { orders: 0, terms: { ...all.get(1n)!.terms, order_by: BigInt(NOW - 60) } });
  t.mock.method(console, "warn", () => {});
  t.mock.method(Market.prototype, "moveOn", async (p: Preorder) => {
    if (p.id === 2n) throw new Error("the fee account is empty");
    return stellar.moveOn(p);
  });
  assert.deepEqual((await ask(cron.GET, { token: "the regular check" })).said, { looked: 2, failed: 1 });
  assert.deepEqual(moved, [1n]);
});

test("a photo saved before it was cleaned this well is cleaned on its way out", async () => {
  const photo = await open("preorders/[id]/photo");
  const plain = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AR//Z", "base64");
  await setup.shelf().saveListing(all.get(1n)!, { description: "", sizes: [], contact: "", guide: "", delivery: null }, Buffer.concat([plain, plain]));
  const answer: Response = await photo.GET(new Request("https://shop.example/api/preorders/1/photo"), { params: Promise.resolve({ id: "1" }) });
  assert.deepEqual(Buffer.from(await answer.arrayBuffer()), plain);
});

test("the check on the shop's money says when Stellar was too busy to finish it", async (t) => {
  assert.deepEqual(await ask(trail.GET).then(({ said }) => [said.buyers, said.kept, said.partial]), [20, true, undefined]);
  const down = t.mock.method(setup.market(), "orders", async () => Promise.reject(new Error("busy")));
  assert.deepEqual(await ask(trail.GET).then(({ said }) => [said.flagged, said.partial]), [[], true]);
  down.mock.restore();
  // Asked again, it's whole: nothing about the busy time was kept.
  assert.equal((await ask(trail.GET)).said.partial, undefined);
  // A place Stellar hasn't caught up with yet isn't a buyer who was checked.
  t.mock.method(setup.market(), "place", async (_id: bigint, n: number) => (n === 20 ? null : { buyer: PLACES[n - 1], refunded: false }));
  assert.deepEqual(await ask(trail.GET).then(({ said }) => [said.buyers, said.partial]), [19, true]);
});

test("one priced in Circle's dollar is checked in that dollar, by the page and by the regular check", async (t) => {
  const [seller, buyer] = [7, 8].map((n) => StrKey.encodeContract(Buffer.alloc(32, n)));
  const read: { token: string; from: string }[] = [];
  let latestLedger = 1000;
  const real = globalThis.fetch;
  t.after(() => void (globalThis.fetch = real));
  globalThis.fetch = async (url, init) => {
    const { filters } = JSON.parse(String(init?.body)).params;
    for (const { contractIds, topics } of filters) for (const [, from] of topics) read.push({ token: contractIds[0], from });
    return Response.json({ result: { events: [], cursor: "", oldestLedger: 1, latestLedger } });
  };
  make(1n, { orders: 1, terms: { ...all.get(1n)!.terms, seller, token: network.usdc } });
  t.mock.method(setup.market(), "place", async () => ({ buyer, refunded: false }));
  const { status, said } = await ask(trail.GET);
  assert.deepEqual([status, said.buyers, said.kept, said.flagged], [200, 1, true, []]);
  // Never everybody's USDC: only what this shop paid.
  assert.ok(read.length && read.every((r) => r.token === network.usdc && r.from !== "*"));

  read.length = 0;
  latestLedger += 10;
  assert.equal((await ask(cron.GET, { token: "the regular check" })).status, 200);
  assert.deepEqual([...new Set(read.map((r) => `${r.token === network.usdc ? "usdc" : "practice"} ${r.from === "*" ? "everyone" : "the shop"}`))].sort(), ["practice everyone", "usdc the shop"]);
});

test("an update reaches the buyers who asked, and not the shop", async () => {
  await setup.shelf().saveBell(all.get(1n)!, ADA, REACH);
  await setup.shelf().saveBell(all.get(1n)!, "seller", { ...REACH, endpoint: `${REACH.endpoint}-shop` });
  assert.equal((await ask(news.POST, { token: shopToken, body: { words: "Cutting today" } })).status, 200);
  assert.deepEqual(rung, [REACH.endpoint]);
});
