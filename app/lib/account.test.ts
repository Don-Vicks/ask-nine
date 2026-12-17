import assert from "node:assert/strict";
import { test } from "node:test";
import { p256 } from "@noble/curves/nist.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { compact, newBrowserKey, sign } from "./account.ts";
import { fromHex, toBase64url } from "./bytes.ts";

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
