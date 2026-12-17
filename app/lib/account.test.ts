import assert from "node:assert/strict";
import { test } from "node:test";
import { p256 } from "@noble/curves/nist.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { compact, newBrowserKey, sign, signedBy } from "./account.ts";
import { fromHex, toBase64url } from "./bytes.ts";
import { accountId, addressOf } from "./chain.ts";

test("a browser key signs the way a passkey does", async () => {
  const key = newBrowserKey();
  const payload = new Uint8Array(32).fill(0xfb);
  const s = await sign(key, payload);
  const start = `{"type":"webauthn.get","challenge":"${toBase64url(payload)}"`;
  assert.ok(new TextDecoder().decode(s.client_data).startsWith(start));
  const digest = sha256(new Uint8Array([...s.authenticator_data, ...sha256(s.client_data)]));
  assert.ok(p256.verify(s.signature, digest, fromHex(key.publicKey), { prehash: false }));
});

test("long signatures become the one short form Stellar takes", () => {
  const secret = p256.utils.randomSecretKey();
  const digest = sha256(new Uint8Array([1]));
  const low = p256.Signature.fromBytes(p256.sign(digest, secret, { prehash: false, lowS: true }));
  const high = new p256.Signature(low.r, p256.Point.Fn.neg(low.s));
  for (const s of [low, high]) assert.deepEqual(compact(s.toBytes("der")), low.toBytes("compact"));
});

test("signing in takes the right key and the right challenge", async () => {
  const [mine, other] = [newBrowserKey(), newBrowserKey()];
  const payload = new Uint8Array(32).fill(7);
  const s = await sign(mine, payload);
  assert.ok(signedBy(mine.publicKey, payload, s));
  assert.ok(!signedBy(other.publicKey, payload, s));
  assert.ok(!signedBy(mine.publicKey, new Uint8Array(32).fill(8), s));
});

test("an account's address is known before it's opened", () => {
  // Opened on the test network with this salt, by this fee account.
  const payer = "GDH4P5OFDJBXHRZHUE6YRQ5QWUKRVSWVRBLP26CERX5TOQLMTYCGN34C";
  const id = accountId("Test SDF Network ; September 2015", payer, new Uint8Array(32).fill(9));
  assert.equal(addressOf(id), "CAZYAZYEZT6QG2OUTY5FA247RA2GGYOY2ZIOCAQAGHW5LYFWZWCPZQDD");
});

test("a passkey with something else inside has no address", () => {
  assert.equal(addressOf(new Uint8Array(16)), null);
  assert.equal(addressOf(new Uint8Array()), null);
});
