import assert from "node:assert/strict";
import { createPublicKey, verify } from "node:crypto";
import { test } from "node:test";
import { Bell, checkBell } from "./push.ts";
import { Secrets } from "./secrets.ts";

const FCM = "https://fcm.googleapis.com/fcm/send/abc:def";

test("only the browsers' own notification services can be called", () => {
  for (const ok of [FCM, "https://web.push.apple.com/Qx", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-am3p.notify.windows.com/w/?token=x"]) {
    assert.equal(checkBell({ endpoint: ok }), ok);
  }
  for (const bad of [
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com.bad.example/x",
    "https://badpush.apple.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://me@fcm.googleapis.com/x",
    "https://169.254.169.254/latest",
    "https://localhost/x",
    `${FCM}${"x".repeat(1000)}`,
    7,
    undefined,
  ]) {
    assert.throws(() => checkBell({ endpoint: bad }), /don’t work here/, String(bad));
  }
  assert.throws(() => checkBell(null), /don’t work here/);
});

test("each pass is signed by the key browsers were given, for that service only", () => {
  const bell = new Bell(new Secrets("one").bell(), "https://shop.example");
  const [head, claim, mark] = bell.pass(FCM, 1_800_000_000).split(".");
  const open = Buffer.from(bell.publicKey, "base64url");
  assert.equal(open.length, 65);
  const key = createPublicKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", x: open.subarray(1, 33).toString("base64url"), y: open.subarray(33).toString("base64url") },
  });
  const signed = (body: string) =>
    verify("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(mark, "base64url"));
  assert.ok(signed(`${head}.${claim}`));
  assert.ok(!signed(`${head}.${claim}x`));
  assert.deepEqual(JSON.parse(Buffer.from(claim, "base64url").toString()), {
    aud: "https://fcm.googleapis.com",
    exp: 1_800_021_600,
    sub: "https://shop.example",
  });
  // The same after a restart, or every browser would have to ask again.
  assert.equal(new Bell(new Secrets("one").bell(), "x").publicKey, bell.publicKey);
});
