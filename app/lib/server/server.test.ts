import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { p256 } from "@noble/curves/nist.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { newBrowserKey, sign } from "../account.ts";
import { text, toBase64url, toHex } from "../bytes.ts";
import type { Preorder } from "../market.ts";
import { checkDelivery, checkListing, checkNews, checkSent, Refused } from "./forms.ts";
import { plainJpeg, plainPhoto } from "./jpeg.ts";
import { PROOF_SECS, proofOf } from "./proof.ts";
import { Secrets } from "./secrets.ts";
import { Shelf } from "./shelf.ts";
import { fileStore, postgresStore, redisStore } from "./store.ts";
import { signedHere } from "./webauthn.ts";

const ME = `C${"A".repeat(55)}`;
const folder = mkdtempSync(join(tmpdir(), "ask-nine-"));
after(() => rmSync(folder, { recursive: true }));

test("a session token works for a month, and can't be changed", () => {
  const secrets = new Secrets("one");
  const { token, until } = secrets.session(ME, 1000);
  assert.equal(secrets.whose(token, 1001), ME);
  assert.equal(secrets.whose(token, until), null);
  assert.equal(secrets.whose(token.replace("CA", "CB"), 1001), null);
  assert.equal(secrets.whose(token.replace(`${until}`, `${until + 1}`), 1001), null);
  assert.equal(new Secrets("two").whose(token, 1001), null);
  assert.equal(secrets.whose("", 1001), null);
});

test("signing out ends every token given before it, and none given after", async () => {
  let now = 5000;
  const own = mkdtempSync(join(tmpdir(), "ask-nine-"));
  after(() => rmSync(own, { recursive: true }));
  const shelf = new Shelf(fileStore(own, () => now), new Secrets("one"), "MARKET");
  const before = [1000, 5000].map((at) => shelf.secrets.session(ME, at).token);
  const other = `C${"B".repeat(55)}`;
  const theirs = shelf.secrets.session(other, 1000).token;
  // Tokens from before this was here still work.
  for (const token of before) assert.equal(await shelf.whose(token, now), ME);
  await shelf.signOut(ME, now);
  for (const token of before) assert.equal(await shelf.whose(token, now), null);
  assert.equal(await shelf.whose(theirs, now), other);
  assert.equal(await shelf.whose(shelf.secrets.session(ME, now + 1).token, now + 1), ME);
  // It's kept until the last token it ended would have run out anyway.
  now += 30 * 86_400 - 1;
  assert.equal(await shelf.whose(before[1], now), null);
  now += 1;
  assert.equal(await shelf.whose(before[1], now), null);
  await shelf.store.sweep();
  assert.deepEqual(readdirSync(own), []);
});

test("a sign-in proof works once, and not at all if they've signed out since", async () => {
  let now = 5000;
  const own = mkdtempSync(join(tmpdir(), "ask-nine-"));
  after(() => rmSync(own, { recursive: true }));
  const shelf = new Shelf(fileStore(own, () => now), new Secrets("one"), "MARKET");
  const other = `C${"B".repeat(55)}`;
  // From a phone whose clock is as fast as we allow, so it's good for the longest there is.
  const at = now + PROOF_SECS;
  assert.equal(await shelf.useProof(ME, at), "ok");
  assert.equal(await shelf.useProof(ME, at), "used");
  assert.equal(await shelf.useProof(other, at), "ok");
  assert.equal(await shelf.useProof(ME, at + 1), "ok");
  now = at + PROOF_SECS;
  assert.equal(await shelf.useProof(ME, at), "used");

  await shelf.signOut(ME, now);
  assert.equal(await shelf.useProof(ME, now - 1), "signed out");
  assert.equal(await shelf.useProof(ME, now), "signed out");
  assert.equal(await shelf.useProof(ME, now + 1), "ok");
  assert.equal(await shelf.useProof(other, now), "ok");
  // Nothing's kept about them for long.
  now += 30 * 86_400;
  await shelf.store.sweep();
  assert.deepEqual(readdirSync(own), []);
});

test("what's locked away opens only with the secret, in its own place", () => {
  const secrets = new Secrets("one");
  const value = { address: "1 Sample Street" };
  const locked = secrets.lock(value, "here");
  assert.deepEqual(secrets.unlock(locked, "here"), value);
  assert.notEqual(secrets.lock(value, "here"), locked);
  assert.ok(!Buffer.from(locked, "base64").includes("Sample"));
  assert.throws(() => secrets.unlock(locked, "there"));
  assert.throws(() => new Secrets("two").unlock(locked, "here"));
});

/** Signs the way a phone does, on a site. */
function phone(origin: string, host: string, payload: Uint8Array, flags = 5, type = "webauthn.get") {
  const secret = p256.utils.randomSecretKey();
  const client_data = text(JSON.stringify({ type, challenge: toBase64url(payload), origin, crossOrigin: false }));
  const authenticator_data = new Uint8Array([...sha256(text(host)), flags, 0, 0, 0, 1]);
  const digest = sha256(new Uint8Array([...authenticator_data, ...sha256(client_data)]));
  const signature = p256.sign(digest, secret, { prehash: false, lowS: true });
  return { key: toHex(p256.getPublicKey(secret, false)), signed: { authenticator_data, client_data, signature } };
}

test("a fingerprint counts only on this site, for this message", () => {
  const payload = proofOf(ME, 1000);
  const sites = ["https://shop.example"];
  const check = ({ key, signed }: ReturnType<typeof phone>, message = payload) => signedHere(key, message, signed, sites);
  const good = phone("https://shop.example", "shop.example", payload);
  assert.ok(check(good));
  assert.ok(!check(good, proofOf(ME, 1001)));
  assert.ok(!check({ ...good, key: phone("", "", payload).key }));
  assert.ok(!check({ ...good, signed: { ...good.signed, signature: new Uint8Array(64) } }));
  assert.ok(!check(phone("https://fake.example", "fake.example", payload)));
  assert.ok(!check(phone("https://shop.example", "fake.example", payload)));
  assert.ok(!check(phone("browser-key", "shop.example", payload)));
  assert.ok(!check(phone("https://shop.example", "shop.example", payload, 1)));
  assert.ok(!check(phone("https://shop.example", "shop.example", payload, 5, "webauthn.create")));
});

test("a key kept by the browser signs in too", async () => {
  const key = newBrowserKey();
  const payload = proofOf(ME, 1000);
  assert.ok(signedHere(key.publicKey, payload, await sign(key, payload), []));
});

const part = (kind: number, ...body: number[]) => [0xff, kind, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
const FRAME = part(0xc0, 8, 0, 1, 0, 1, 1, 1, 0x11, 0);
const PICTURE = [...part(0xda, 1, 1, 0, 0, 63, 0), 7, 7, 0xff, 0xd9];
const jpeg = (...middle: number[]) => Uint8Array.from([0xff, 0xd8, ...middle, ...PICTURE]);

test("photos have to be real, and lose where they were taken", () => {
  const plain = jpeg(...FRAME);
  assert.deepEqual(new Uint8Array(plainJpeg(plain)!), plain);
  assert.deepEqual(new Uint8Array(plainJpeg(jpeg(...part(0xe1, ...text("Exif place")), ...FRAME))!), plain);
  assert.deepEqual(new Uint8Array(plainJpeg(Uint8Array.from([...plain, ...text("<script>")]))!), plain);
  assert.equal(plainJpeg(jpeg()), null);
  assert.equal(plainJpeg(plain.subarray(0, 12)), null);
  assert.equal(plainJpeg(text("<svg onload=alert(1)>")), null);
  assert.equal(plainJpeg(new Uint8Array()), null);

  const photo = (b: Uint8Array, kind = "jpeg") => ({ description: "", photo: `data:image/${kind};base64,${Buffer.from(b).toString("base64")}` });
  assert.ok(checkListing(photo(plain)).photo);
  for (const bad of [photo(plain, "svg+xml"), photo(text("hello")), photo(new Uint8Array(400_000)), { photo: 5 }]) {
    assert.throws(() => checkListing(bad), Refused);
  }
});

test("a second picture in a photo goes, wherever it's hidden, on the server and in the browser", () => {
  const words = (s: string) => [...text(s)];
  const place = part(0xe1, ...words("Exif\0\0GPS 6.5N 3.3E"));
  const scan = PICTURE.slice(0, -2);
  const second = [0xff, 0xd8, ...place, ...FRAME, ...PICTURE];
  const colours = part(0xe0, ...words("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0);
  const small = part(0xe0, ...words("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 3, 1, ...words("GPS 6.5N!"));
  const adobe = part(0xee, ...words("Adobe"), 0, 100, 0, 0, 0, 0, 1);
  const plain = jpeg(...FRAME);
  const hidden: Record<string, [found: number[], left: Uint8Array]> = {
    "after the end": [[...plain, ...second], plain],
    "after the end, with a gap": [[...plain, 0, 0, 0, ...second, ...second], plain],
    "listed at the front, as phones do": [[0xff, 0xd8, ...part(0xe2, ...words("MPF\0II*")), ...FRAME, ...PICTURE, ...second], plain],
    "in a part of its own": [[...jpeg(...part(0xe0, ...words("JFXX\0"), 0x10, ...second), ...FRAME)], plain],
    "beside how to read the colours": [[...jpeg(...small, ...FRAME)], jpeg(...colours, ...FRAME)],
    "beside how to read the colours, and big": [[...jpeg(...part(0xe0, ...small.slice(4), ...new Array(700).fill(7)), ...FRAME)], jpeg(...colours, ...FRAME)],
    "after Adobe's note about colours": [[...jpeg(...part(0xee, ...adobe.slice(4), ...words("GPS 6.5N")), ...FRAME)], jpeg(...adobe, ...FRAME)],
    "in a kind of part nobody uses": [[...jpeg(...part(0xf0, ...words("GPS 6.5N")), ...FRAME)], plain],
    "between two scans": [[0xff, 0xd8, ...FRAME, ...scan, ...place, ...PICTURE], Uint8Array.from([0xff, 0xd8, ...FRAME, ...scan, ...PICTURE])],
  };
  const url = (b: Uint8Array | number[]) => `data:image/jpeg;base64,${Buffer.from(b).toString("base64")}`;
  for (const [where, [found, left]] of Object.entries(hidden)) {
    assert.ok(Buffer.from(found).includes(where.startsWith("listed") ? "MPF" : "GPS"), where);
    assert.deepEqual(new Uint8Array(checkListing({ description: "", photo: url(found) }).photo!), left, where);
    assert.deepEqual(new Uint8Array(checkNews({ words: "Look", photo: url(found) }).photo!), left, where);
    assert.equal(plainPhoto(url(found)), url(left), where);
    // Cleaned twice, it's the same, so a photo that's saved can always be shown.
    assert.deepEqual(plainJpeg(left), new Uint8Array(left), where);
  }

  // A picture's own bytes can look like marks, and those stay.
  const lookalike = [...scan, 0xff, 0, 0xff, 0xd0, 5, 0xff, 0, 0xd9, 0xff, 0xd9];
  const whole = [0xff, 0xd8, ...FRAME, ...lookalike];
  assert.deepEqual([...plainJpeg(Uint8Array.from(whole))!], whole);
  // One that never ends isn't a whole picture, whatever comes after it.
  for (const bad of [whole.slice(0, -2), [0xff, 0xd8, ...FRAME, ...scan, ...second], [0xff, 0xd8, ...FRAME, 0xff, 0xd9]]) {
    assert.equal(plainJpeg(Uint8Array.from(bad)), null);
  }
  assert.equal(plainPhoto("data:image/png;base64,AAAA"), null);
});

test("addresses are checked and tidied", () => {
  const good = { name: " Ada  ", address: "1 Sample Street\r\nSampleton", phone: "+1 (555) 010-0000", email: "ada@mail.example" };
  assert.deepEqual(checkDelivery({ ...good, admin: true }), { ...good, name: "Ada", address: "1 Sample Street\nSampleton", phone: "+15550100000" });
  assert.equal(checkDelivery({ ...good, phone: "0803 123 4567" }).phone, "+2348031234567");
  assert.throws(() => checkDelivery({ ...good, phone: "" }, [], true), /phone number/);
  assert.equal(checkDelivery({ ...good, name: "A‮da\nB" }).name, "Ada B");
  assert.equal(checkDelivery({ ...good, email: "", phone: "" }).email, undefined);
  for (const bad of [
    null,
    [],
    { ...good, name: "‎" },
    { ...good, address: undefined },
    { ...good, address: { toString: "x" } },
    { ...good, address: "x".repeat(401) },
    { ...good, phone: "call me" },
    { ...good, email: "a@b" },
    { ...good, email: "a@mail.example\nbcc: b@mail.example" },
  ]) {
    assert.throws(() => checkDelivery(bad), Refused);
  }
});

test("sizes are the shop's to set, and a buyer picks one of them", () => {
  const sizes = (given: unknown) => checkListing({ description: "", sizes: given }).sizes;
  assert.deepEqual(sizes([" S", "M", "m", ""]), ["S", "M"]);
  assert.deepEqual(sizes([]), []);
  assert.equal(sizes(undefined), undefined);
  for (const bad of ["S,M", [5, "M"], ["S"], ["S", "x".repeat(13)], Array(51).fill("S")]) assert.throws(() => sizes(bad), Refused);

  const to = { name: "Ada", address: "1 Sample Street" };
  assert.equal(checkDelivery({ ...to, size: "M" }, ["S", "M"]).size, "M");
  assert.equal(checkDelivery({ ...to, size: "M" }).size, undefined);
  for (const size of [undefined, "", "XL", ["M"]]) assert.throws(() => checkDelivery({ ...to, size }, ["S", "M"]), Refused);
});

test("a shop says who pays for delivery, and roughly how much", () => {
  const said = (delivery: unknown) => checkListing({ description: "", delivery }).delivery;
  assert.deepEqual(said({ included: true, note: "" }), { included: true, note: "" });
  assert.deepEqual(said({ included: false, note: " about ₦3,000 in Lagos " }), { included: false, note: "about ₦3,000 in Lagos" });
  assert.equal(said(undefined), undefined);
  for (const bad of [null, [], {}, { included: "yes", note: "x" }, { included: false, note: " " }, { included: true, note: "x".repeat(81) }]) {
    assert.throws(() => said(bad), Refused);
  }
});

test("the shop ticks parcels off without learning whose account is whose", async () => {
  const own = mkdtempSync(join(tmpdir(), "ask-nine-"));
  after(() => rmSync(own, { recursive: true }));
  const shelf = new Shelf(fileStore(own), new Secrets("one"), "MARKET");
  const p = { id: 1n, terms: { deliver_by: 9_000_000_000n, grace: 0n } } as Preorder;
  // Bob ordered first, but the list goes by name.
  await shelf.saveDelivery(p, "BUYER1", { name: "Bob", address: "2 Sample Street", size: "L" });
  await shelf.saveDelivery(p, "BUYER2", { name: "Ada", address: "1 Sample Street", size: "S", email: "ada@mail.example" });
  const [ada, bob] = (await shelf.parcels(1n)).parcels;
  assert.ok(!("email" in ada));
  assert.deepEqual([ada.name, ada.size, ada.sent, bob.name], ["Ada", "S", null, "Bob"]);
  assert.ok(!JSON.stringify([ada, bob]).includes("BUYER"));

  await shelf.markSent(p, [ada.ref, "0".repeat(24)], true, 1000);
  assert.deepEqual((await shelf.parcels(1n)).parcels.map((d) => d.sent), [1000, null]);
  assert.equal(await shelf.sentAt(1n, "BUYER2"), 1000);
  assert.equal(await shelf.sentAt(1n, "BUYER1"), null);
  assert.equal(await shelf.sentCount(1n), 1);

  // Whoever's still waiting is named. Whoever has theirs is only counted.
  await shelf.saveArrived(p, "BUYER2", false);
  assert.deepEqual([(await shelf.parcels(1n)).here, (await shelf.parcels(1n)).parcels.map((d) => d.late)], [0, [true, false]]);
  await shelf.saveArrived(p, "BUYER2", true);
  const { here, parcels } = await shelf.parcels(1n);
  assert.deepEqual([here, parcels.map((d) => d.late)], [1, [false, false]]);
  // Taking a tick away mustn't move the total, or a shop could find out whose it was.
  await shelf.markSent(p, [ada.ref], false, 1500);
  assert.equal((await shelf.parcels(1n)).here, 1);
  await shelf.markSent(p, [ada.ref], true, 1600);
  assert.deepEqual(Object.keys(parcels[0]).sort(), ["address", "late", "name", "ref", "sent", "size"]);

  await shelf.markSent(p, [ada.ref], false, 2000);
  assert.equal(await shelf.sentAt(1n, "BUYER2"), null);
  // The same buyer in another preorder can't be matched up.
  await shelf.saveDelivery({ ...p, id: 2n }, "BUYER2", { name: "Ada", address: "1 Sample Street" });
  assert.notEqual((await shelf.parcels(2n)).parcels[0].ref, ada.ref);

  assert.deepEqual(checkSent({ refs: [ada.ref], sent: true }), { refs: [ada.ref], sent: true });
  for (const bad of [{}, { refs: [], sent: true }, { refs: ["BUYER1"], sent: true }, { refs: [ada.ref], sent: 1 }, { refs: [5], sent: true }]) {
    assert.throws(() => checkSent(bad), Refused);
  }
});

test("a shop's updates are plain words, newest first, and there's an end to them", async () => {
  const own = mkdtempSync(join(tmpdir(), "ask-nine-"));
  after(() => rmSync(own, { recursive: true }));
  const shelf = new Shelf(fileStore(own), new Secrets("one"), "MARKET");
  const p = { id: 1n } as Preorder;
  for (let i = 1; i <= 20; i++) assert.equal(await shelf.addNews(p, `Update ${i}`, i), "added");
  assert.equal(await shelf.addNews(p, "One too many", 21), "full");
  const news = await shelf.news(1n);
  assert.deepEqual([news.length, news[0], news[19].words], [20, { at: 20_000, words: "Update 20" }, "Update 1"]);
  assert.deepEqual(await shelf.news(2n), []);

  const other = { id: 3n } as Preorder;
  for (let i = 1; i <= 5; i++) assert.equal(await shelf.addNews(other, "Cloth", i, Uint8Array.of(i)), "added");
  assert.equal(await shelf.addNews(other, "Cloth", 6, Uint8Array.of(6)), "photos full");
  assert.equal(await shelf.addNews(other, "No photo", 7), "added");
  assert.deepEqual((await shelf.news(3n)).map((n) => !!n.photo), [false, true, true, true, true, true]);
  assert.deepEqual([...(await shelf.newsPhoto(3n, "2000"))!], [2]);
  assert.equal(await shelf.newsPhoto(3n, "7000"), null);

  assert.equal(checkNews({ words: " Cutting \u202etoday\n" }).words, "Cutting today");
  assert.throws(() => checkNews({ words: "Look", photo: "data:image/svg+xml;base64,AAAA" }), Refused);
  for (const words of [undefined, "", " \n ", 5, "x".repeat(281)]) assert.throws(() => checkNews({ words }), Refused);
});

test("files keep things until they're due to go", async () => {
  let now = 100;
  const store = fileStore(folder, () => now);
  await store.set("a:b/../c", "1");
  assert.equal(await store.get("a:b/../c"), "1");
  assert.deepEqual(readdirSync(folder), ["a%3Ab%2F..%2Fc.json"]);
  await store.remove("a:b/../c");
  assert.equal(await store.get("a:b/../c"), null);

  assert.equal(await store.claim("turn", "me", 10), true);
  assert.equal(await store.claim("turn", "you", 10), false);
  assert.equal(await store.count("visits", 10), 1);
  assert.equal(await store.count("visits", 10), 2);

  await store.setIn("people", "ada", "1", 150);
  assert.equal(await store.claimIn("people", "ada", "2"), false);
  assert.equal(await store.claimIn("people", "bob", "2"), true);
  assert.deepEqual(await store.all("people"), { ada: "1", bob: "2" });
  await store.removeIn("people", "ada");
  assert.equal(await store.getIn("people", "ada"), null);

  now = 110;
  assert.equal(await store.claim("turn", "you", 10), true);
  assert.equal(await store.count("visits", 10), 1);
  assert.equal(await store.getIn("people", "bob"), "2");
  await store.forgetAt("people", 115);
  await store.set("kept", "1");
  now = 115;
  assert.deepEqual(await store.all("people"), {});
  await store.sweep();
  assert.deepEqual(readdirSync(folder).sort(), ["kept.json", "turn.json", "visits.json"]);
});

test("Redis is asked for the same things, and its errors don't repeat what was sent", async (t) => {
  const asked: unknown[] = [];
  let reply: { status: number; body: unknown } = { status: 200, body: [] };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    asked.push(url, (init.headers as Record<string, string>).authorization, JSON.parse(init.body as string));
    return Response.json(reply.body, { status: reply.status });
  });
  const store = redisStore("https://redis.example/", "token");
  reply.body = [{ result: 1 }, { result: 1 }];
  await store.setIn("people", "ada", "secret", 150);
  assert.deepEqual(asked, [
    "https://redis.example/multi-exec",
    "Bearer token",
    [["HSET", "people", "ada", "secret"], ["EXPIREAT", "people", 150]],
  ]);
  reply.body = [{ result: ["ada", "1", "bob", "2"] }];
  assert.deepEqual(await store.all("people"), { ada: "1", bob: "2" });
  reply.body = [{ result: null }];
  assert.equal(await store.claim("turn", "me", 10), false);
  reply.body = [{ result: null }, { result: 7 }];
  assert.equal(await store.count("visits", 10), 7);
  for (reply of [{ status: 400, body: { error: "HSET secret" } }, { status: 200, body: [{ error: "HSET secret" }] }]) {
    await assert.rejects(store.get("a"), (e: Error) => !e.message.includes("secret"));
  }
});

test("Postgres is sent one transaction, with values as parameters, and its errors don't repeat what was sent", async (t) => {
  const asked: { url: string; headers: Record<string, string>; body: { queries: { query: string; params: unknown[] }[] } }[] = [];
  let reply: { status: number; body: unknown } = { status: 200, body: { results: [] } };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    asked.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) });
    return Response.json(reply.body, { status: reply.status });
  });
  const store = postgresStore("postgresql://user:pw@db.example.neon.tech/main?sslmode=require");
  const rows = (...found: string[][][]) => ({ status: 200, body: { results: found.map((r) => ({ rows: r })) } });

  reply = rows([], [], []);
  await store.claim("turn", "me'); DROP TABLE ask_values; --", 10); // makes the tables first
  reply = rows([], [], [], [["turn"]]);
  assert.equal(await store.claim("turn", "me", 10), true);
  const sent = asked.at(-1)!;
  assert.equal(sent.url, "https://db.example.neon.tech/sql");
  assert.equal(sent.headers["neon-connection-string"], "postgresql://user:pw@db.example.neon.tech/main?sslmode=require");
  assert.equal(sent.body.queries.length, 4); // three to clear the key if it's due, then the claim
  assert.deepEqual(sent.body.queries[3].params, ["turn", "me", 10]);
  assert.ok(asked.every((a) => a.body.queries.every((q) => !q.query.includes("DROP"))));

  reply = rows([], [], [], []);
  assert.equal(await store.claim("turn", "you", 10), false);
  reply = rows([], [], [], [], [["7"]]);
  assert.equal(await store.count("visits", 10), 7);
  reply = rows([], [], [], [], []);
  assert.equal(await store.claimIn("people", "ada", "1", 150), false);
  reply = rows([], [], [], [["ada", "1"], ["bob", "2"]]);
  assert.deepEqual(await store.all("people"), { ada: "1", bob: "2" });
  reply = rows([]);
  await store.sweep();
  assert.match(asked.at(-1)!.body.queries[0].query, /^WITH due AS \(DELETE FROM ask_forget WHERE until <= /);
  for (reply of [{ status: 400, body: { message: "secret" } }, { status: 200, body: { message: "secret" } }]) {
    await assert.rejects(store.get("a"), (e: Error) => !e.message.includes("secret"));
  }
});

// Runs against a real database only when one is given: DATABASE_URL=... npm test
test("a real Postgres keeps things until they're due to go", { skip: !process.env.DATABASE_URL }, async () => {
  const store = postgresStore(process.env.DATABASE_URL!);
  const k = `test:${Date.now()}:`;
  const wait = (secs: number) => new Promise((done) => setTimeout(done, secs * 1000));
  assert.equal(await store.claim(k + "turn", "me", 2), true);
  assert.equal(await store.claim(k + "turn", "you", 2), false);
  const counts = await Promise.all(Array.from({ length: 10 }, () => store.count(k + "race", 30)));
  assert.deepEqual(counts.sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const wins = await Promise.all(Array.from({ length: 8 }, (_, i) => store.claimIn(k + "one", "x", String(i))));
  assert.equal(wins.filter(Boolean).length, 1);
  await store.setIn(k + "gone", "ada", "1", Math.floor(Date.now() / 1000) + 1);
  await wait(3);
  await store.sweep();
  assert.deepEqual(await store.all(k + "gone"), {});
  assert.equal(await store.claim(k + "turn", "you", 2), true);
  for (const key of ["turn", "race", "one"]) await store.remove(k + key);
});

test("addresses on disk can't be read", async () => {
  const secrets = new Secrets("one");
  await fileStore(folder).setIn("locked", "ada", secrets.lock({ address: "1 Sample Street" }, "locked:ada"));
  assert.ok(!readFileSync(join(folder, "locked.json"), "utf8").includes("Sample"));
});
