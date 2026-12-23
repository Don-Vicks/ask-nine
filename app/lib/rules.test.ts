import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { toHex } from "./bytes.ts";
import beacons from "./beacons.json" with { type: "json" };
import { fetchSignature, randomness, roundAt, seal, timeOf, uncompressed, unseal, verify } from "./drand.ts";
import { pick, readAnswer, writeAnswer } from "./rules.ts";

const CONTRACT = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const [now, later] = beacons;

test("real random numbers pass, and match drand's site and the contract's form", () => {
  for (const b of beacons) {
    assert.ok(verify(b.round, b.signature));
    assert.equal(toHex(randomness(b.signature)), b.randomness);
    assert.equal(toHex(uncompressed(b.signature)), b.uncompressed);
  }
  assert.ok(!verify(now.round + 1, now.signature));
  assert.ok(!verify(now.round, later.signature));
});

test("a random number site that never answers, or lies, doesn't hold up the others", async (t) => {
  let answers: ((signal: AbortSignal) => Promise<Response>)[] = [];
  t.mock.method(globalThis, "fetch", (_: string, { signal }: RequestInit) => answers.shift()!(signal!));
  const never = (signal: AbortSignal) =>
    new Promise<Response>((_, stop) => signal.addEventListener("abort", () => stop(signal.reason)));
  const says = (signature: string) => async () => Response.json({ signature });
  const notYet = async () => new Response(null, { status: 404 });

  answers = [never, says(later.signature), says(now.signature)];
  const before = Date.now();
  assert.equal(await fetchSignature(now.round), now.signature);
  assert.ok(Date.now() - before < 3000);

  answers = [notYet, notYet, says(later.signature)];
  assert.equal(await fetchSignature(now.round), null);
});

const python = spawnSync("python3", ["--version"]).status === 0;

test("the pick matches tools/pick.py, a separate Python copy, for any seed", { skip: !python }, () => {
  const script = new URL("../../tools/pick.py", import.meta.url).pathname;
  for (const [orders, count] of [[20, 9], [200, 9], [37, 12], [9, 9]]) {
    const seed = randomBytes(32);
    const asked = pick(seed, orders, [], 3);
    const theirs = execFileSync("python3", [script, toHex(seed), String(orders), String(count), asked.join(",")], {
      encoding: "utf8",
    });
    assert.deepEqual(theirs.trim().split(",").map(Number), pick(seed, orders, asked, count));
  }
});

test("rounds match the contract's clock", () => {
  assert.equal(roundAt(timeOf(500)), 500);
  assert.equal(roundAt(timeOf(500) + 1), 501);
});

test("the pick matches the contract and the Python version", () => {
  const seed = new Uint8Array(32).fill(42);
  const first = pick(seed, 200, [], 9);
  assert.deepEqual(first, [156, 158, 10, 6, 151, 25, 180, 101, 39]);
  assert.deepEqual(pick(seed, 200, first, 12), [199, 118, 162, 117, 160, 123, 11, 161, 116, 163, 146, 136]);
});

test("a sealed message opens with its own round and no other", () => {
  const message = new Uint8Array(33).fill(7);
  const sealed = seal(now.round, message);
  assert.deepEqual(unseal(now.signature, sealed), message);
  assert.notDeepEqual(unseal(later.signature, sealed), message);
  assert.equal(unseal(now.signature, new Uint8Array(129)), null);
});

test("answers open after closing, and tampering makes them silence", () => {
  const closes = timeOf(now.round);
  for (const came of [true, false]) {
    const letter = writeAnswer(CONTRACT, 1n, 47, came, closes);
    assert.ok(letter.sealed.length <= 1024);
    assert.equal(readAnswer(CONTRACT, 1n, 47, now.signature, letter)?.came, came);
    assert.equal(readAnswer(CONTRACT, 1n, 47, later.signature, letter), null);
    assert.equal(readAnswer(CONTRACT, 1n, 48, now.signature, letter), null);
    assert.equal(readAnswer(CONTRACT, 2n, 47, now.signature, letter), null);
    letter.sealed[96] ^= 1;
    assert.equal(readAnswer(CONTRACT, 1n, 47, now.signature, letter), null);
  }
});
