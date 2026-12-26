import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { ContractError } from "../chain.ts";
import { roundAt, timeOf } from "../drand.ts";
import { DOLLAR, type Preorder } from "../market.ts";
import { forBuyers, forShop } from "../notices.ts";
import { alreadyKnows, findNew, follow, followAll, type Server, worthALook } from "./follow.ts";
import type { Letter } from "./mail.ts";
import { Secrets } from "./secrets.ts";
import type { Notice } from "../notices.ts";
import { SELLER, Shelf } from "./shelf.ts";
import { fileStore } from "./store.ts";

const folder = mkdtempSync(join(tmpdir(), "ask-nine-"));
after(() => rmSync(folder, { recursive: true }));

const START = 1_800_000_000;
let next = 1n;

/** A preorder with 20 buyers, two of whom gave an email, and a clock we can move. */
async function setUp(change: Partial<Preorder> = {}) {
  const p: Preorder = {
    id: next++,
    terms: {
      seller: "SELLER",
      token: "TOKEN",
      item: "Rain jacket",
      shop: "http://bad.example",
      price: 50n * DOLLAR,
      upfront: 15n * DOLLAR,
      bond: 0n,
      places: 20,
      minimum: 20,
      order_by: BigInt(START + 1000),
      deliver_by: BigInt(START + 2000),
      grace: 1000n,
      answer_secs: 86_400n,
    },
    status: "Open",
    orders: 20,
    round: 0n,
    batches: 0,
    asked: [],
    closes: 0n,
    sealed: 0,
    yes: 0,
    no: 0,
    split: false,
    refund: 0n,
    ...change,
  };
  const time = { now: START };
  const shelf = new Shelf(fileStore(folder, () => time.now), new Secrets("one"), "MARKET");
  await shelf.saveListing(p, { description: "Warm and dry", sizes: [], contact: "", guide: "", delivery: null });
  await shelf.saveSellerEmail(p, "shop@mail.example");
  for (const n of [1, 2, 3]) {
    await shelf.saveDelivery(p, `BUYER${n}`, {
      name: `Buyer ${n}`,
      address: "1 Sample Street",
      email: n < 3 ? `buyer${n}@mail.example` : undefined,
    });
  }
  const sent: Letter[] = [];
  const rung: ({ at: string } & Notice)[] = [];
  const server: Server = {
    shelf,
    site: "https://shop.example",
    ring: async ({ endpoint }, notice) => (rung.push({ at: endpoint, ...notice }), "rang"),
    send: async (letters) => void sent.push(...letters),
    market: {
      preorder: async () => ({ ...p }),
      batch: async () => ({ round: 0n, randomness: new Uint8Array(), places: p.asked, closes: p.closes }),
      place: async (_id, n) => ({ buyer: `BUYER${n}`, refunded: false }),
      answer: async () => null,
      moveOn: async () => null,
      refundNext: async () => 0,
      owed: async () => 0n,
      sendOwed: async () => 0,
    },
  };
  const run = (orders = 0) =>
    follow(server, p.id, time.now + 180, { orders, now: () => time.now, wait: async (secs) => void (time.now += secs) });
  const to = () => sent.map((s) => s.to).sort();
  return { p, time, shelf, sent, rung, server, run, to };
}

test("the shop hears once that it's going ahead", async () => {
  const { run, sent, to } = await setUp();
  await run();
  await run();
  assert.deepEqual(to(), ["shop@mail.example"]);
  assert.match(sent[0].text, /\$300 of it up front/);
});

test("it waits for a draw that's a minute away, then asks only who was picked, once", async () => {
  // Round 1's time is fixed, so start a minute before a later one comes out.
  const round = 35_732_300n;
  const { p, time, server, run, sent, to } = await setUp({ status: "Drawing", round });
  const comesOut = 1692803367 + (Number(round) - 1) * 3;
  time.now = comesOut - 60;
  server.market.moveOn = async (_p, now) => {
    if (p.status !== "Drawing" || now <= comesOut) return null;
    Object.assign(p, { status: "Asking", batches: 1, asked: [2, 3, 4], closes: BigInt(now + 86_400) });
    return "drew";
  };
  await run();
  await run();
  assert.equal(p.status, "Asking");
  assert.deepEqual(to(), ["buyer2@mail.example"]);
  assert.match(sent[0].text, /Answer by .* UTC:\nhttps:\/\/shop\.example\/p\/\d+/);
});

test("picked buyers who asked for it get one notification each, with or without email", async () => {
  const { p, shelf, server, rung, run } = await setUp({ status: "Asking", batches: 1, asked: [2, 3, 4], closes: BigInt(START + 9000) });
  server.send = null;
  for (const n of [1, 2, 3]) await shelf.saveBell(p, `BUYER${n}`, { endpoint: `phone ${n}` });
  await shelf.saveBell(p, SELLER, { endpoint: "the shop" });
  await run();
  await run();
  const to = (title: RegExp) => rung.filter((r) => title.test(r.title)).map((r) => r.at).sort();
  assert.deepEqual(to(/^Did your Rain jacket come/), ["phone 2", "phone 3"]);
  // Someone who wasn't picked can still say theirs is missing. The shop hears nothing about who was.
  assert.deepEqual(to(/^The shop says every Rain jacket has come/), ["phone 1"]);
  assert.match(rung.find((r) => r.at === "phone 1")!.body, /message the shop before/);
  assert.equal(rung.length, 3);
});

test("a notification that fails goes again, and one that's turned off is forgotten", async () => {
  const { p, shelf, server, run } = await setUp({ status: "Asking", batches: 1, asked: [2], closes: BigInt(START + 9000) });
  await shelf.saveBell(p, "BUYER2", { endpoint: "phone 2" });
  const answers = [new Error("busy"), "gone"] as const;
  let tries = 0;
  server.ring = async () => {
    const answer = answers[tries++];
    if (answer instanceof Error) throw answer;
    return answer;
  };
  await run();
  await run();
  await run();
  assert.equal(tries, 2);
  assert.equal((await shelf.bells(p.id)).size, 0);
});

test("the shop hears about each stage once, from the first order to the end", async () => {
  const { p, time, shelf, rung, run } = await setUp({ orders: 0 });
  await shelf.saveBell(p, SELLER, { endpoint: "the shop", zone: "Africa/Lagos" });
  const heard = async (change: Partial<Preorder>, now = START) => {
    rung.length = 0;
    time.now = now;
    Object.assign(p, change);
    await run();
    await run();
    return rung.map((r) => r.title);
  };
  p.terms.places = 40;
  assert.deepEqual(await heard({}), []);
  assert.deepEqual(await heard({ orders: 1 }), ["1 person has ordered your Rain jacket"]);
  assert.deepEqual(await heard({ orders: 5 }), ["5 people have ordered your Rain jacket"]);
  assert.equal(rung[0].body, "15 more by 09:16 and it goes ahead.");
  assert.deepEqual(await heard({ orders: 20 }), ["Your Rain jacket is going ahead"]);
  assert.match(rung[0].body, /\$300 to start/);
  assert.deepEqual(await heard({ orders: 21 }), []);
  p.terms.deliver_by = BigInt(START + 10 * 86_400);
  assert.deepEqual(await heard({}, START + 1001), ["Orders have closed: 21 to make"]);
  assert.deepEqual(await heard({}, START + 9 * 86_400), ["Your Rain jacket is due by Mon 25 Jan, 09:00"]);
  assert.deepEqual(await heard({}, START + 10 * 86_400 + 5), ["Has everyone got their Rain jacket?"]);
  assert.deepEqual(await heard({ status: "Asking", batches: 1, asked: [2], closes: BigInt(START + 12 * 86_400) }), []);
  assert.deepEqual(await heard({ batches: 2, split: true }), ["It’s close, so more buyers are being asked"]);
  assert.deepEqual(await heard({ status: "Paid", yes: 8, no: 1 }), ["You’ve been paid $735"]);
});

test("the shop isn't told to see where to send them until its list has opened", async () => {
  const { p, time, shelf, rung, run } = await setUp();
  p.terms.order_by = BigInt(START + 86_400);
  p.terms.deliver_by = BigInt(START + 10 * 86_400);
  const heard = async (now: number) => {
    rung.length = 0;
    time.now = now;
    await run();
    await run();
    return rung.map((r) => [r.title, r.body.split(".")[0]]);
  };
  // Every place has sold, and 17 of the 20 haven't given an address.
  await shelf.saveBell(p, SELLER, { endpoint: "the shop" });
  assert.deepEqual(await heard(START), [["Orders have closed: 20 to make", "You’ll get the addresses within the hour"]]);
  assert.deepEqual(await heard(START + 3599), []);
  const ready = ["Orders have closed: 20 to make", "See who to send your Rain jacket to"];
  assert.deepEqual(await heard(START + 3600), [ready]);

  // Turning notifications on while it's waiting doesn't miss that, and with every address in there's no wait.
  const other = await setUp();
  Object.assign(other.p.terms, { order_by: p.terms.order_by, deliver_by: p.terms.deliver_by });
  await alreadyKnows(other.shelf, other.p, SELLER, START);
  await other.shelf.saveBell(other.p, SELLER, { endpoint: "the shop" });
  await other.run();
  assert.equal(other.rung.length, 0);
  for (let n = 4; n <= 20; n++) await other.shelf.saveDelivery(other.p, `BUYER${n}`, { name: `Buyer ${n}`, address: "1 Sample Street" });
  await other.run();
  assert.deepEqual(other.rung.map((r) => [r.title, r.body.split(".")[0]]), [ready]);
});

test("the regular check counts the ones it couldn't move on, and not ones somebody else did", async (t) => {
  t.mock.method(console, "warn", () => {});
  t.mock.method(console, "error", () => {});
  const { p: one } = await setUp();
  const all = new Map<bigint, Preorder>();
  for (let id = 1n; id <= 4n; id++) all.set(id, { ...one, id, status: "Asking", batches: 1, asked: [1], closes: BigInt(START - 60) });
  const { server, now, wait } = crowd(all);
  const look = server.market.preorder;
  server.market.preorder = async (id) => (id === 4n ? Promise.reject(new Error("busy")) : look(id));
  server.market.moveOn = async (p) => {
    if (p.id === 1n) throw new Error("no money for fees");
    all.set(p.id, { ...p, status: "Paid" });
    // Somebody's browser counted this one a moment before.
    if (p.id === 2n) throw new Error("too late");
    return "counted";
  };
  assert.deepEqual(await followAll(server, [1n, 2n, 3n, 4n], START + 180, { now, wait }), { looked: 4, failed: 2 });
});

test("one that somebody else calls off first still gets its refunds sent", async () => {
  const { p, server, run } = await setUp({ orders: 5 });
  p.terms = { ...p.terms, order_by: BigInt(START - 10) };
  server.shelf.turn = (act) => act();
  let sent = 0;
  server.market.moveOn = async () => {
    p.status = "Refunded";
    throw new ContractError(5, "It’s already over.");
  };
  server.market.refundNext = async () => (sent++ ? 0 : 5);
  assert.equal(await run(), true);
  assert.equal(sent, 2);
});

test("a step that never got its turn counts as not taken", async () => {
  const { p, server, run } = await setUp({ orders: 5 });
  p.terms = { ...p.terms, order_by: BigInt(START - 10) };
  server.shelf.turn = async () => null;
  assert.equal(await run(), false);
});

test("an order that Stellar is slow to show is waited for, but not for long", async () => {
  const { p, time, shelf, server, rung, run } = await setUp({ orders: 0 });
  await shelf.saveBell(p, SELLER, { endpoint: "the shop" });
  const look = server.market.preorder;
  let looks = 0;
  server.market.preorder = async (id) => {
    if (++looks === 3) p.orders = 1;
    return look(id);
  };
  await run(1);
  assert.deepEqual(rung.map((r) => r.title), ["1 person has ordered your Rain jacket"]);
  const before = time.now;
  await run(1000);
  assert.ok(time.now - before < 10);
});

test("every buyer hears it's going ahead and how it ended, but not what they've just seen", async () => {
  const { p, shelf, rung, run } = await setUp();
  for (const n of [1, 2]) await shelf.saveBell(p, `BUYER${n}`, { endpoint: `phone ${n}` });
  await alreadyKnows(shelf, p, "BUYER2", START);
  await run();
  assert.deepEqual(rung.map((r) => [r.at, r.title]), [["phone 1", "Your Rain jacket is going ahead"]]);
  rung.length = 0;
  Object.assign(p, { status: "Refunded", asked: [1], batches: 1, yes: 0, no: 9, refund: 35n * DOLLAR });
  await run();
  assert.deepEqual(rung.map((r) => r.title), ["You’re getting $35 back", "You’re getting $35 back"]);
});

test("nothing the shop is sent says who was picked", async () => {
  for (const status of ["Drawing", "Asking", "Paid", "Refunded"] as const) {
    const { p, shelf, rung, run } = await setUp({ status, batches: 2, asked: [3, 4], yes: 3, no: 6, closes: BigInt(START + 9000), round: 99_999_999n });
    await shelf.saveBell(p, SELLER, { endpoint: "the shop" });
    await run();
    for (const { title, body, url } of rung) assert.ok(!/BUYER|Buyer \d|place|number/.test(title + body) && url === `/p/${p.id}`);
  }
});

test("when the shop said so early, the notification and the email both say it, in later groups too", async () => {
  const first = BigInt(roundAt(START + 60));
  const { p, shelf, server, rung, sent, run } = await setUp({ status: "Asking", batches: 2, asked: [2], closes: BigInt(START + 40 * 86_400), round: BigInt(roundAt(START + 5 * 86_400)) });
  p.terms.deliver_by = BigInt(START + 31 * 86_400);
  const batch = server.market.batch;
  server.market.batch = async (id, n) => ({ ...(await batch(id, n))!, round: n === 1 ? first : p.round });
  for (const n of [1, 2]) await shelf.saveBell(p, `BUYER${n}`, { endpoint: `phone ${n}` });
  await run();
  const words = "The shop says it’s delivered, 31 days early. If yours hasn’t come, say no.";
  assert.ok(rung.find((r) => r.at === "phone 2")!.body.includes(words));
  assert.match(rung.find((r) => r.at === "phone 1")!.body, /That’s 31 days early\./);
  assert.ok(sent.find((s) => s.to === "buyer2@mail.example")!.text.includes(words));
});

test("someone who has answered isn't asked again", async () => {
  const { server, run, to } = await setUp({ status: "Asking", batches: 1, asked: [1], closes: BigInt(START + 9000) });
  server.market.answer = async () => ({ commitment: new Uint8Array(), sealed: new Uint8Array(), came: null });
  await run();
  assert.deepEqual(to(), []);
});

test("buyers hear about refunds once they've all gone out, and then it's let go", async () => {
  const { p, shelf, server, run, sent, to } = await setUp({ status: "Refunded", batches: 1, yes: 2, no: 7, refund: 35n * DOLLAR });
  const left = [20, 5];
  server.market.refundNext = async () => {
    assert.equal(sent.length, 0);
    return left.shift() ?? 0;
  };
  await run();
  assert.deepEqual(to(), ["buyer1@mail.example", "buyer2@mail.example", "shop@mail.example"]);
  assert.match(sent.find((s) => s.to.startsWith("buyer"))!.text, /Only 2 of the 9 buyers .* \$35/);
  assert.equal(await shelf.following(p.id), false);
  assert.deepEqual(left, []);
});

test("a payout that didn't reach the shop is sent on before it's let go", async () => {
  const { server, run } = await setUp({ status: "Paid", batches: 1, yes: 9 });
  let owed = 700n;
  const to: string[][] = [];
  server.market.owed = async () => owed;
  server.market.sendOwed = async (_p, people) => (to.push(people), (owed = 0n), 1);
  await run();
  assert.deepEqual(to, [["SELLER"]]);
});

test("a refunded preorder nobody ordered from doesn't take a turn", async () => {
  const { shelf, server, run } = await setUp({ status: "Refunded", orders: 0 });
  shelf.turn = () => assert.fail("there was nobody to refund");
  server.market.refundNext = () => assert.fail("there was nobody to refund");
  await run();
});

test("when email fails it's tried again next time, and the preorder is kept", async () => {
  const { p, shelf, server, run, to } = await setUp({ status: "Paid", batches: 1, yes: 9, no: 0 });
  const send = server.send;
  server.send = async () => {
    throw new Error("The email service answered 500");
  };
  await run();
  assert.equal(await shelf.following(p.id), true);
  server.send = send;
  await run();
  assert.equal(to().length, 3);
  assert.equal(await shelf.following(p.id), false);
});

test("without email, preorders still move and finish", async () => {
  const { p, shelf, server, run } = await setUp({ status: "Paid", batches: 1, yes: 9, no: 0 });
  server.send = null;
  await run();
  assert.equal(await shelf.following(p.id), false);
});

test("it gives up for now if Stellar keeps refusing", async () => {
  const { server, time, run } = await setUp({ status: "Asking", batches: 1, closes: BigInt(START - 1) });
  let tries = 0;
  server.market.moveOn = async () => {
    tries += 1;
    throw new Error("no");
  };
  await run();
  assert.equal(tries, 5);
  assert.ok(time.now < START + 60);
});

test("emails never say where anyone lives, and a shop's name can't be a link", async () => {
  for (const change of [
    {},
    { status: "Asking", batches: 1, asked: [1, 2], closes: BigInt(START + 9000) },
    { status: "Paid", batches: 1, yes: 8, no: 1 },
    { status: "Refunded", orders: 3, refund: 50n * DOLLAR },
  ] as Partial<Preorder>[]) {
    const { run, sent } = await setUp(change);
    await run();
    assert.ok(sent.length);
    for (const { subject, text } of sent) {
      assert.ok(!/Sample Street|BUYER|number \d/.test(subject + text));
      assert.ok(!`${subject}${text}`.includes("bad.example"));
    }
  }
});

test("people's details go a month after it ends", async () => {
  const { p, time, shelf, run } = await setUp({ status: "Paid", batches: 1, yes: 9, no: 0 });
  await shelf.saveBell(p, "BUYER1", { endpoint: "phone 1" });
  await run();
  time.now += 29 * 86_400;
  assert.equal((await shelf.people(p.id)).buyers.size, 3);
  time.now += 2 * 86_400;
  assert.equal((await shelf.people(p.id)).buyers.size, 0);
  assert.equal((await shelf.bells(p.id)).size, 0);
  assert.equal((await shelf.listing(p.id))?.description, "Warm and dry");
});

test("every preorder is followed, not just ones with something saved here", async () => {
  const { p } = await setUp();
  const shelf = new Shelf(fileStore(mkdtempSync(join(folder, "new-"))), new Secrets("one"), "MARKET");
  const list: { there: boolean; preorder: Preorder | null }[] = Array.from({ length: 12 }, (_, i) => ({
    there: true,
    preorder: { ...p, id: BigInt(i + 1) },
  }));
  list[1].preorder = null; // in some other money
  list[2].preorder!.status = "Paid";
  list[3].preorder = { ...list[3].preorder!, terms: { ...p.terms, answer_secs: 60n } }; // practice
  const looked: bigint[] = [];
  const market = {
    look: async (id: bigint) => {
      looked.push(id);
      return list[Number(id) - 1] ?? { there: false, preorder: null };
    },
  };
  await findNew({ market, shelf }, Infinity);
  assert.deepEqual((await shelf.live()).sort((a, b) => Number(a - b)), [1n, 5n, 6n, 7n, 8n, 9n, 10n, 11n, 12n]);

  // Next time it starts where it stopped.
  looked.length = 0;
  list.push({ there: true, preorder: { ...p, id: 13n } });
  await findNew({ market, shelf }, Infinity);
  assert.equal(looked[0], 13n);
  assert.equal(await shelf.following(13n), true);
});

test("buyers hear when it's late, and a quiet shop is asked to say something", async () => {
  const { p } = await setUp();
  const { order_by, deliver_by, grace } = p.terms;
  const late = forBuyers(p, Number(deliver_by) + 1)!;
  assert.equal(late.once, "late");
  assert.match(late.write("UTC").body, /you get \$35 back\.$/);
  assert.equal(forBuyers(p, Number(deliver_by + grace)), null);

  p.terms.deliver_by = order_by + 40n * 86_400n;
  const at = (days: number) => Number(order_by) + days * 86_400;
  assert.equal(forShop(p, at(9))!.once, "shop:closed");
  assert.equal(forShop(p, at(11))!.once, "shop:quiet:0");
  assert.equal(forShop(p, at(11), at(5))!.once, "shop:closed");
  assert.equal(forShop(p, at(16), at(5))!.once, `shop:quiet:${at(5)}`);
  assert.equal(forShop(p, at(39))!.once, "shop:soon");
});

test("hundreds of idle preorders don't use up the one turn, and the one that's due gets it", async () => {
  const { p: one } = await setUp();
  const store = fileStore(mkdtempSync(join(folder, "many-")), () => START);
  let turns = 0;
  const counted = { ...store, claim: (key: string, value: string, secs?: number) => ((turns += +key.endsWith(":turn")), store.claim(key, value, secs)) };
  const shelf = new Shelf(counted, new Secrets("one"), "MARKET");
  const all = new Map<bigint, Preorder>();
  const add = (id: bigint, change: Partial<Preorder>) => all.set(id, { ...one, id, ...change });
  for (let id = 1n; id <= 300n; id++) add(id, { orders: 0 });
  for (let id = 301n; id <= 400n; id++) add(id, { orders: 5 });
  add(401n, { orders: 0, terms: { ...one.terms, order_by: BigInt(START - 1) } });
  add(402n, { orders: 20, terms: { ...one.terms, deliver_by: BigInt(START - 2000) } });
  add(403n, { status: "Asking", batches: 1, asked: [1], closes: BigInt(START - 1) });
  add(404n, { status: "Drawing", round: 1n });
  add(405n, { status: "Asking", batches: 1, asked: [1], closes: BigInt(START + 9000) });
  // Its refunds are still to send.
  add(406n, { status: "Refunded", orders: 20, refund: 35n * DOLLAR });

  const moved: bigint[] = [];
  const server: Server = {
    shelf,
    site: "https://shop.example",
    send: null,
    ring: async () => "rang",
    market: {
      preorder: async (id) => all.get(id) ?? null,
      batch: async () => null,
      place: async () => null,
      answer: async () => null,
      moveOn: async (p) => (moved.push(p.id), all.set(p.id, { ...p, status: "Paid" }), "counted"),
      refundNext: async () => 0,
      owed: async () => 0n,
      sendOwed: async () => 0,
    },
  };
  const ids = await worthALook(server, [...all.keys()], Infinity, () => START);
  // The empty ones still taking orders are left out. The ones with a step due come first, and an empty one last.
  assert.equal(ids.length, 106);
  assert.deepEqual(ids.slice(0, 4).sort(), [402n, 403n, 404n, 406n]);
  assert.equal(ids.at(-1), 401n);
  for (const id of ids) await follow(server, id, START + 180, { now: () => START, wait: async () => {} });
  assert.deepEqual([...moved].sort(), [401n, 402n, 403n, 404n]);
  assert.equal(turns, 5);

  // One that couldn't be read is still tried, and so are those there wasn't time to read, before ones with nothing due.
  server.market.preorder = async () => Promise.reject(new Error("busy"));
  assert.deepEqual(await worthALook(server, [1n], Infinity), [1n]);
  let clock = START;
  server.market.preorder = async (id) => ((clock += 6), all.get(id) ?? null);
  const some = [...Array.from({ length: 10 }, (_, i) => BigInt(i + 301)), 1n, 403n];
  assert.deepEqual(await worthALook(server, some, START + 60, () => clock), [1n, 403n, ...some.slice(0, 10)]);
});

test("someone idle is still told what they should hear, without a turn", async () => {
  const { p, shelf, rung, run, server } = await setUp({ orders: 5 });
  await shelf.saveBell(p, SELLER, { endpoint: "the shop" });
  shelf.turn = () => assert.fail("nothing was due");
  server.market.moveOn = () => assert.fail("nothing was due");
  await run();
  assert.deepEqual(rung.map((r) => r.title), ["5 people have ordered your Rain jacket"]);
});

/** A site with nothing saved, and these on Stellar. `wait` moves the clock on, once everyone else has stopped. */
function crowd(all: Map<bigint, Preorder>) {
  const time = { now: START };
  const market: Server["market"] = {
    preorder: async (id) => all.get(id) ?? null,
    batch: async () => null,
    place: async () => null,
    answer: async () => null,
    moveOn: async () => null,
    refundNext: async () => 0,
      owed: async () => 0n,
      sendOwed: async () => 0,
  };
  const shelf = new Shelf(fileStore(mkdtempSync(join(folder, "crowd-")), () => time.now), new Secrets("one"), "MARKET");
  shelf.turn = (act) => act();
  const server: Server = { shelf, site: "https://shop.example", send: null, ring: async () => "rang", market };
  const wait = async (secs: number) => {
    const end = time.now + secs;
    await new Promise((r) => setTimeout(r, 20 + secs));
    time.now = Math.max(time.now, end);
  };
  return { time, server, wait, now: () => time.now };
}

test("a hundred decoys can't crowd out a preorder whose real answers are about to be dropped", async () => {
  const { p: one } = await setUp();
  const all = new Map<bigint, Preorder>();
  const asking = (id: bigint, closes: number, change: Partial<Preorder> = {}, price = 50n * DOLLAR) =>
    all.set(id, { ...one, id, status: "Asking", batches: 1, asked: [1], sealed: 1, closes: BigInt(closes), terms: { ...one.terms, price, upfront: 0n }, ...change });
  const HOUR = 3600;
  // Still being asked, and closed with nothing left to open.
  for (let id = 1n; id <= 100n; id++) asking(id, START + 9000);
  for (let id = 101n; id <= 200n; id++) asking(id, START - 1, { sealed: 0 }, 900n * DOLLAR);
  // Sealed ones made to end a little sooner than the real one, for next to nothing.
  for (let id = 201n; id <= 300n; id++) asking(id, START - 23 * HOUR, {}, 1n);
  // More money, but there's another check before its answers are dropped.
  asking(301n, START - 60, {}, 900n * DOLLAR);
  asking(302n, START - 20 * HOUR);
  asking(303n, START - 20 * HOUR, { orders: 40 });

  const { server, now } = crowd(all);
  const ids = await worthALook(server, [...all.keys()], Infinity, now);
  assert.equal(ids.length, 303);
  // The most money and the next in the list, in turn.
  assert.deepEqual(ids.slice(0, 4), [303n, 201n, 302n, 202n]);
  assert.deepEqual(new Set(ids.slice(4, 102)), new Set(Array.from({ length: 98 }, (_, i) => BigInt(i + 203))));
  assert.equal(ids[102], 301n);
  assert.ok(ids.slice(103, 203).every((id) => id > 100n && id <= 200n));
  assert.ok(ids.slice(203).every((id) => id <= 100n));

  // Decoys that hold more money don't take every turn: this one came third in the shuffle.
  for (let id = 201n; id <= 300n; id++) asking(id, START - 23 * HOUR, {}, 1_000_000n * DOLLAR);
  const rich = await worthALook(server, [201n, 202n, 303n, ...Array.from({ length: 98 }, (_, i) => BigInt(i + 203))], Infinity, now);
  assert.ok(rich.indexOf(303n) < 6);
});

test("one miss doesn't send the most urgent one behind everything else", async () => {
  const { p: one } = await setUp();
  const all = new Map<bigint, Preorder>();
  for (let id = 1n; id <= 101n; id++) {
    all.set(id, { ...one, id, status: "Asking", batches: 1, asked: [1], closes: BigInt(START - 60) });
  }
  const { server, time, wait, now } = crowd(all);
  let missed = false;
  const done: bigint[] = [];
  server.market.moveOn = async (p) => {
    if (p.id === 1n && !missed) return (missed = true), null;
    // Each takes a while, so there isn't time for them all.
    await new Promise((r) => setTimeout(r, 5));
    time.now += 2;
    done.push(p.id);
    all.set(p.id, { ...p, status: "Paid" });
    return "counted";
  };
  await followAll(server, [...all.keys()], START + 60, { now, wait });
  assert.ok(done.length < 101);
  assert.ok(done.includes(1n));
});

test("the regular check doesn't sit waiting for draws while others are due, and comes back to them", async () => {
  const { p: one } = await setUp();
  // Round 1's time is fixed. Take the first that comes out at least 50 seconds from now.
  let round = 35_000_000;
  while (timeOf(round) < START + 50) round += Math.max(1, Math.floor((START + 50 - timeOf(round)) / 3));
  const all = new Map<bigint, Preorder>();
  for (let id = 1n; id <= 11n; id++) {
    all.set(id, { ...one, id, status: "Asking", batches: 1, asked: [1], closes: BigInt(START - 60) });
  }
  const { server, wait, now } = crowd(all);
  const moves: { id: bigint; at: number }[] = [];
  server.market.moveOn = async (p) => {
    moves.push({ id: p.id, at: now() });
    // Every one but the last asks a second group, which is drawn a minute later.
    const next = p.status === "Asking" && p.id !== 11n ? { status: "Drawing" as const, round: BigInt(round) } : { status: "Paid" as const };
    all.set(p.id, { ...p, ...next });
    return "counted";
  };
  assert.deepEqual(await followAll(server, [...all.keys()], START + 180, { now, wait }), { looked: 11, failed: 0 });
  assert.deepEqual(moves.slice(0, 11).map((m) => m.id), Array.from({ length: 11 }, (_, i) => BigInt(i + 1)));
  assert.ok(moves.slice(0, 11).every((m) => m.at === START));
  // All ten draws were still done, once they were due.
  assert.equal(moves.length, 21);
  assert.ok(moves.slice(11).every((m) => m.at > timeOf(round)));
  assert.ok([...all.values()].every((p) => p.status === "Paid"));
});
