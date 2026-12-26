// Tries the running server from outside, with real accounts and a real preorder
// on the test network: 20 buyers, each with an address. Start the site first. Takes about ten minutes.
//
//   node --experimental-strip-types lib/server/try.ts http://localhost:3000
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { newBrowserKey, sign } from "../account.ts";
import { toHex } from "../bytes.ts";
import { Chain, type Network, type Person } from "../chain.ts";
import { EXAMPLE } from "../example.ts";
import { DOLLAR, Market } from "../market.ts";
import * as shop from "../shop.ts";
import { proofOf } from "./proof.ts";

const SITE = process.argv[2] ?? "http://localhost:3000";
const network: Network = JSON.parse(readFileSync(new URL("../network.json", import.meta.url), "utf8"));
const connect = () => new Market(new Chain(network, Keypair.random().secret()));
const market = connect();
const now = () => Math.floor(Date.now() / 1000);
const pause = (secs: number) => new Promise((r) => setTimeout(r, secs * 1000));
const ok = (what: string) => console.log(`ok  ${what}`);

// Just enough of a browser for the app's own client to run here.
const kept = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  },
});
const realFetch = globalThis.fetch;
globalThis.fetch = (to, init) => realFetch(typeof to === "string" && to.startsWith("/") ? SITE + to : to, init);

/** Runs a job for each item, a few at a time. */
async function each<T>(items: T[], job: (item: T) => Promise<unknown>) {
  const left = [...items];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let item = left.shift(); item !== undefined; item = left.shift()) await job(item);
  }));
}

const refused = async (what: string, status: number, act: Promise<unknown>) => {
  const e = await act.then(
    () => assert.fail(`${what}: it was let in`),
    (e: Error & { status?: number }) => e,
  );
  assert.equal(e.status, status, `${what}: ${e.message}`);
  ok(`${what}: “${e.message}”`);
};

/** The smallest JPEG there is: one grey dot. */
const DOT =
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AR//Z";
const photo = `data:image/jpeg;base64,${DOT}`;
const ADDRESS = { name: "Zed Sample", address: "1 Sample Street\nSampleton", phone: "+15550100000", size: "M" };
const DELIVERS = { included: false, note: "about ₦3,000 in Lagos" };

const { store } = await shop.ready();
assert.ok(store);
const people: Person[] = [];
for (let i = 0; i < 4; i++) people.push(await market.chain.openAccount(newBrowserKey()));
const [seller, buyer, second, stranger] = people;
for (const b of [buyer, second]) await market.money(b.address);
ok("a seller, two buyers and a stranger have accounts");

// Signing in
const signIn = async (address: string, by: Person, at = now()) => {
  const signed = await sign(by.key, proofOf(address, at));
  const proof = Object.fromEntries(Object.entries(signed).map(([k, v]) => [k, toHex(v)]));
  const answer = await fetch("/api/session", { method: "POST", body: JSON.stringify({ address, at, ...proof }) });
  if (!answer.ok) throw Object.assign(new Error((await answer.json()).error), { status: answer.status });
};
await signIn(seller.address, seller);
await refused("someone else's key", 401, signIn(seller.address, stranger));
await refused("an old proof", 401, signIn(seller.address, seller, now() - 400));
await refused("a contract that isn't an account", 401, signIn(network.market, stranger));
await refused("no contract at all", 401, signIn("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM", stranger));

const { id } = await market.create(seller, {
  ...EXAMPLE,
  price: 50n * DOLLAR,
  upfront: 15n * DOLLAR,
  bond: 0n,
  places: 20,
  minimum: 20,
  order_by: BigInt(now() + 3600),
  deliver_by: BigInt(now() + 7200),
  grace: 3600n,
  answer_secs: 180n,
});
ok(`preorder ${id} is open`);

// The listing
assert.equal(await shop.getListing(id), null);
await refused("a stranger saving the listing", 403, shop.saveListing(stranger, id, { description: "Mine" }));
await refused("a photo that isn't one", 400, shop.saveListing(seller, id, { description: "", photo: "data:image/jpeg;base64,aGVsbG8=" }));
await refused("a way to be reached that isn’t one", 400, shop.saveListing(seller, id, { description: "", contact: "javascript:alert(1)" }));
await shop.saveListing(seller, id, { description: "Warm and dry", photo, sizes: ["S", "M", "L"], contact: "+234 801 234 5678", email: "shop@mail.example" });
assert.deepEqual(await shop.getListing(id), { description: "Warm and dry", photo: true, sizes: ["S", "M", "L"], contact: "+2348012345678", guide: "", delivery: null });
await refused("no word on what delivery costs", 400, shop.saveListing(seller, id, { description: "", delivery: { included: false, note: " " } }));
await shop.saveListing(seller, id, { description: "Warm, dry and green", guide: "M: bust 36 in", delivery: DELIVERS });
assert.deepEqual(await shop.getListing(id), { description: "Warm, dry and green", photo: true, sizes: ["S", "M", "L"], contact: "+2348012345678", guide: "M: bust 36 in", delivery: DELIVERS });
const picture = await fetch(shop.photoUrl(id));
assert.equal(picture.headers.get("content-type"), "image/jpeg");
assert.equal(picture.headers.get("x-content-type-options"), "nosniff");
assert.equal(Buffer.from(await picture.arrayBuffer()).toString("base64"), DOT);
const again = await fetch(shop.photoUrl(id), { headers: { "if-none-match": picture.headers.get("etag")! } });
assert.equal(again.status, 304);
ok("the listing and its photo are there for everyone");

// Addresses
await refused("an address before ordering", 403, shop.saveDelivery(buyer, id, ADDRESS));
await market.order(id, buyer, 50n * DOLLAR);
await refused("an order with no size", 400, shop.saveDelivery(buyer, id, { ...ADDRESS, size: undefined }));
await refused("a size the shop doesn’t make", 400, shop.saveDelivery(buyer, id, { ...ADDRESS, size: "XXL" }));
await shop.saveDelivery(buyer, id, { ...ADDRESS, size: "S" });
await shop.saveDelivery(buyer, id, ADDRESS);
assert.deepEqual(await shop.myDelivery(buyer, id), { ...ADDRESS, sent: null, arrived: null });
await refused("an order with no phone number for the rider", 400, shop.saveDelivery(buyer, id, { ...ADDRESS, phone: "" }));
ok("a buyer's address is saved right after ordering");
await refused("a stranger saving an address", 403, shop.saveDelivery(stranger, id, ADDRESS));
await refused("a stranger reading one", 403, shop.myDelivery(stranger, id));
await refused("the shop reading one as a buyer", 403, shop.myDelivery(seller, id));
await refused("changing the listing after an order", 409, shop.saveListing(seller, id, { description: "Something else" }));
await shop.saveListing(seller, id, { description: "Warm, dry and green", contact: "@Palmgrove" });
assert.equal((await shop.getListing(id))!.contact, "@palmgrove");
await refused("changing who pays for delivery after an order", 409, shop.saveListing(seller, id, { description: "Warm, dry and green", delivery: { included: false, note: "₦9,000" } }));
assert.deepEqual((await shop.getListing(id))!.delivery, DELIVERS);
ok("the shop can still change how buyers reach it, and nothing they paid for");

// Notifications. The address is one Google would refuse, so nothing is really sent.
const browser = createECDH("prime256v1");
const reach = {
  endpoint: "https://fcm.googleapis.com/fcm/send/ask-nine-try",
  p256dh: browser.generateKeys().toString("base64url"),
  auth: randomBytes(16).toString("base64url"),
};
const bell = (me: Person, to: object) => shop.saveBell(me, id, to);
await bell(seller, reach);
await bell(buyer, reach);
ok("the shop and a buyer can each ask to be notified");
await refused("a stranger asking to be notified", 403, bell(stranger, reach));
await refused("notifications to a server we don’t know", 400, bell(buyer, { ...reach, endpoint: "https://example.com/hook" }));
await refused("the shop asking for addresses too early", 409, shop.getDeliveries(seller, id));
await market.order(id, second, 50n * DOLLAR);
await shop.saveDelivery(second, id, { ...ADDRESS, name: "Ann Sample" });

const buyers = new Map<number, { at: Market; person: Person }>();
for (const person of [buyer, second]) buyers.set((await market.placeOf(id, person.address))!, { at: market, person });
await each(Array.from({ length: 18 }, (_, i) => i), async () => {
  const at = connect();
  const person = await at.chain.openAccount(newBrowserKey());
  await at.money(person.address, 50n * DOLLAR);
  buyers.set((await at.order(id, person, 50n * DOLLAR)).place, { at, person });
});
ok("all 20 places are sold");
const [last, ...others] = [...buyers].filter(([, { person }]) => person !== buyer && person !== second).sort(([a], [b]) => b - a);
const save = ([place, { person }]: typeof last) => shop.saveDelivery(person, id, { ...ADDRESS, name: `Kim Sample ${place}` });
await each(others, save);
await refused("the shop asking for addresses while the last buyer’s is on its way", 409, shop.getDeliveries(seller, id));
await save(last);
const list = (await shop.getDeliveries(seller, id)).parcels;
// By name: Ann, then the 18 Kims, then Zed.
const zed = list[19];
assert.deepEqual([list[0], zed].map(({ ref: _, ...rest }) => rest), [{ ...ADDRESS, name: "Ann Sample", sent: null, late: false }, { ...ADDRESS, sent: null, late: false }]);
const all = JSON.stringify(list);
assert.ok(![...buyers.values()].some(({ person }) => all.includes(person.address)));
const named = (parcels: shop.Parcel[], which: "late" | "sent") => parcels.filter((d) => d[which]).map((d) => d.name);
ok("it's going ahead, and the shop gets the addresses in name order and nothing else");
await refused("changing size once orders have closed", 409, shop.saveDelivery(buyer, id, { ...ADDRESS, size: "L" }));
await refused("a buyer asking for everyone's", 403, shop.getDeliveries(buyer, id));
await refused("a stranger asking for everyone's", 403, shop.getDeliveries(stranger, id));
const open = (path: string, token: string) => fetch(`/api/preorders/${id}/${path}`, { headers: { authorization: `Bearer ${token}` } });
for (const token of ["", "made.up.token", `${seller.address}.9999999999.${"A".repeat(43)}`]) {
  assert.equal((await open("deliveries", token)).status, 401);
}
ok("a made-up token is refused");

// Sending them out
await refused("a buyer ticking parcels off", 403, shop.markSent(buyer, id, [zed.ref], true));
await shop.markSent(seller, id, [zed.ref], true);
await refused("a buyer saying it came before it was sent", 409, shop.sayArrived(second, id, true));
await refused("a stranger saying it came", 403, shop.sayArrived(stranger, id, true));
await shop.sayArrived(buyer, id, false);
assert.deepEqual(named((await shop.getDeliveries(seller, id)).parcels, "late"), [ADDRESS.name]);
await shop.sayArrived(buyer, id, true);
const after = await shop.getDeliveries(seller, id);
assert.deepEqual([after.here, named(after.parcels, "late")], [1, []]);
assert.ok(!JSON.stringify(after.parcels).includes("arrived"));
assert.equal((await shop.myDelivery(buyer, id))!.arrived, true);
assert.equal((await shop.getLatest(id)).sent, 1);
ok("a buyer can say it hasn’t come, and the shop only counts the ones that have");
assert.deepEqual(named((await shop.getDeliveries(seller, id)).parcels, "sent"), [ADDRESS.name]);
assert.ok((await shop.myDelivery(buyer, id))!.sent);
assert.equal((await shop.myDelivery(second, id))!.sent, null);
ok("the shop ticks one off as sent, and only that buyer is told");
await shop.markSent(seller, id, [zed.ref], false);
assert.equal((await shop.myDelivery(buyer, id))!.sent, null);

await refused("a buyer posting as the shop", 403, shop.postNews(buyer, id, "Hello"));
await refused("an empty update", 400, shop.postNews(seller, id, "  "));
await shop.postNews(seller, id, "The fabric is here");
await refused("an update with a photo that isn’t one", 400, shop.postNews(seller, id, "Look", "data:image/jpeg;base64,aGVsbG8="));
await shop.postNews(seller, id, "They are on the way", photo);
const { news } = await shop.getLatest(id);
assert.deepEqual(news.map((n) => [n.words, !!n.photo]), [["They are on the way", true], ["The fabric is here", false]]);
assert.equal(Buffer.from(await (await fetch(shop.newsPhotoUrl(id, news[0]))).arrayBuffer()).toString("base64"), DOT);
assert.equal((await fetch(shop.newsPhotoUrl(id, news[1]))).status, 404);
ok("the shop's updates are there for everyone, newest first");

// Moving on, with nobody's page open
await shop.markSent(seller, id, [zed.ref], true);
await shop.sayArrived(buyer, id, false);
await market.delivered(id, seller);
const asked = await shop.getDeliveries(seller, id);
assert.deepEqual([asked.here, named(asked.parcels, "late")], [0, []]);
ok("once buyers are being asked, the shop can't see who said theirs hadn't come");
await shop.nudge(id);
await refused("an update once buyers are being asked", 409, shop.postNews(seller, id, "Say yes"));
await refused("saying it came once buyers are being asked", 409, shop.sayArrived(buyer, id, true));
await refused("ticking one off once buyers are being asked", 409, shop.markSent(seller, id, [list[0].ref], true));
await refused("changing an address after delivery", 409, shop.saveDelivery(buyer, id, ADDRESS));
const until = async (done: (status: string) => boolean) => {
  for (let tries = 0; tries < 50; tries++, await pause(3)) {
    const p = (await market.preorder(id))!;
    if (done(p.status)) return p;
  }
  throw new Error("The server didn’t move it on.");
};
const asking = await until((s) => s === "Asking");
ok("one nudge, and the server stayed for the draw");
await each(asking.asked, (place) => buyers.get(place)!.at.reply(asking, buyers.get(place)!.person, place, true));
await pause(Math.max(0, Number(asking.closes) - now() + 1));
await shop.nudge(id);
assert.equal((await until((s) => s !== "Asking")).status, "Paid");
ok("the server counted the answers and the shop was paid");
await refused("asking to be notified once it’s over", 409, bell(buyer, reach));
assert.equal((await fetch("/api/cron")).status, 401);
ok("the regular check is for Vercel only");
