import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import { test } from "node:test";
import { Bell, checkBell, seal } from "./push.ts";
import { Secrets } from "./secrets.ts";

const FCM = "https://fcm.googleapis.com/fcm/send/abc:def";

/** The example in RFC 8291, appendix A. */
const RFC = {
  p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  ours: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  sealed:
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};
const KEYS = { p256dh: RFC.p256dh, auth: RFC.auth };

test("messages are sealed exactly as the standard's own example is", () => {
  const from = (text: string) => Buffer.from(text, "base64url");
  const made = seal("When I grow up, I want to be a watermelon", RFC, from(RFC.ours), from(RFC.salt));
  assert.equal(made.toString("base64url"), RFC.sealed);
});

test("only the browser it's for can open one", () => {
  const theirs = createECDH("prime256v1");
  const auth = randomBytes(16);
  const open = theirs.generateKeys();
  const sealed = seal("Your two-piece is on its way 🧵", { p256dh: open.toString("base64url"), auth: auth.toString("base64url") });
  assert.ok(!sealed.includes("two-piece"));
  const read = (phone: ReturnType<typeof createECDH>) => {
    const [salt, sender, body] = [sealed.subarray(0, 16), sealed.subarray(21, 86), sealed.subarray(86)];
    const key = (from: Buffer, by: Buffer, info: Buffer, size: number) => Buffer.from(hkdfSync("sha256", from, by, info, size));
    const shared = key(phone.computeSecret(sender), auth, Buffer.concat([Buffer.from("WebPush: info\0"), phone.getPublicKey(), sender]), 32);
    const box = createDecipheriv("aes-128-gcm", key(shared, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16), key(shared, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
    box.setAuthTag(body.subarray(-16));
    return Buffer.concat([box.update(body.subarray(0, -16)), box.final()]).toString();
  };
  assert.equal(read(theirs), "Your two-piece is on its way 🧵\x02");
  const other = createECDH("prime256v1");
  other.generateKeys();
  assert.throws(() => read(other));
});

test("only the browsers' own notification services can be called", () => {
  for (const ok of [FCM, "https://web.push.apple.com/Qx", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-am3p.notify.windows.com/w/?token=x"]) {
    assert.deepEqual(checkBell({ endpoint: ok, ...KEYS, zone: "Africa/Lagos" }), { endpoint: ok, ...KEYS, zone: "Africa/Lagos" });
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
    assert.throws(() => checkBell({ endpoint: bad, ...KEYS }), /don’t work here/, String(bad));
  }
  assert.throws(() => checkBell(null), /don’t work here/);
  for (const bad of [{}, { ...KEYS, auth: "short" }, { ...KEYS, p256dh: RFC.auth }, { ...KEYS, p256dh: 7 }]) {
    assert.throws(() => checkBell({ endpoint: FCM, ...bad }), /don’t work here/);
  }
  // A made-up time zone is left out, not refused.
  assert.deepEqual(checkBell({ endpoint: FCM, ...KEYS, zone: "Mars/Base" }), { endpoint: FCM, ...KEYS });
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
