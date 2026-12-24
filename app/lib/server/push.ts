// Notifications, sent the way browsers do it themselves (Web Push), so there's no other company
// to sign up with. Each one is sealed for the browser it's going to (RFC 8291), so whoever
// carries it can't read it. public/sw.js opens it and shows it.
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, type KeyObject, randomBytes, sign } from "node:crypto";
import { Refused } from "./forms.ts";
import type { Notice } from "../notices.ts";

/** The only places browsers take notifications. This server won't call anywhere else. */
const CARRIERS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/;

/** Where one browser can be reached, and what to seal its messages with. */
export type Reach = {
  endpoint: string;
  /** Ones saved before 24 Dec 2026 have no keys, so they can only be told to look. */
  p256dh?: string;
  auth?: string;
  /** The reader's time zone, so "by 18:40" is their 18:40. */
  zone?: string;
};

const coded = (text: unknown, bytes: number) => {
  if (typeof text !== "string" || text.length > 200) return null;
  const read = Buffer.from(text, "base64url");
  return read.length === bytes ? read : null;
};

/** Checks what a browser says about itself. */
export function checkBell(body: unknown): Reach {
  const { endpoint, p256dh, auth, zone } = (body ?? {}) as Record<string, unknown>;
  const wrong = new Refused(400, "This browser’s notifications don’t work here.");
  if (typeof endpoint !== "string" || endpoint.length > 1000 || !URL.canParse(endpoint)) throw wrong;
  const { protocol, hostname, port, username } = new URL(endpoint);
  if (protocol !== "https:" || port || username || !CARRIERS.test(hostname)) throw wrong;
  if (coded(p256dh, 65)?.[0] !== 4 || !coded(auth, 16)) throw wrong;
  return { endpoint, p256dh: p256dh as string, auth: auth as string, ...(realZone(zone) && { zone: zone as string }) };
}

function realZone(zone: unknown) {
  if (typeof zone !== "string" || zone.length > 60) return false;
  try {
    return !!new Intl.DateTimeFormat("en-GB", { timeZone: zone });
  } catch {
    return false;
  }
}

/** Seals a message so only that browser can open it: RFC 8291, with one record of RFC 8188. */
export function seal(message: string, { p256dh, auth }: Required<Pick<Reach, "p256dh" | "auth">>, secret?: Buffer, salt = randomBytes(16)) {
  const mine = createECDH("prime256v1");
  if (secret) mine.setPrivateKey(secret);
  else mine.generateKeys();
  const [theirs, ours] = [Buffer.from(p256dh, "base64url"), mine.getPublicKey()];
  const derive = (key: Buffer, by: Buffer, info: (string | Buffer)[], size: number) =>
    Buffer.from(hkdfSync("sha256", key, by, Buffer.concat(info.map((i) => Buffer.from(i))), size));
  const shared = derive(mine.computeSecret(theirs), Buffer.from(auth, "base64url"), ["WebPush: info\0", theirs, ours], 32);
  const cipher = createCipheriv(
    "aes-128-gcm",
    derive(shared, salt, ["Content-Encoding: aes128gcm\0"], 16),
    derive(shared, salt, ["Content-Encoding: nonce\0"], 12),
  );
  const size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  // The 2 says there's nothing after this record.
  const inside = Buffer.concat([cipher.update(message, "utf8"), cipher.update(Buffer.from([2])), cipher.final()]);
  return Buffer.concat([salt, size, Buffer.from([ours.length]), ours, inside, cipher.getAuthTag()]);
}

export type Ring = (to: Reach, notice: Notice, now: number) => Promise<"rang" | "gone">;

export class Bell {
  /** Browsers are given this first, so they only take notifications from us. */
  readonly publicKey: string;
  #key: KeyObject;
  #site: string;
  constructor(secret: Buffer, site: string) {
    const pair = createECDH("prime256v1");
    pair.setPrivateKey(secret);
    const open = pair.getPublicKey();
    const part = (b: Buffer) => b.toString("base64url");
    this.publicKey = part(open);
    this.#key = createPrivateKey({
      format: "jwk",
      key: { kty: "EC", crv: "P-256", d: part(secret), x: part(open.subarray(1, 33)), y: part(open.subarray(33)) },
    });
    this.#site = site;
  }

  /** Says who's sending it, to one carrier, for the next few hours. */
  pass(endpoint: string, now: number) {
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const claim = { aud: new URL(endpoint).origin, exp: Math.floor(now) + 6 * 3600, sub: this.#site };
    const body = `${part({ typ: "JWT", alg: "ES256" })}.${part(claim)}`;
    return `${body}.${sign("sha256", Buffer.from(body), { key: this.#key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  }

  /** `gone` means the person turned notifications off, so there's no use trying again. */
  ring: Ring = async ({ endpoint, p256dh, auth }, notice, now) => {
    const sealed = p256dh && auth ? seal(JSON.stringify(notice), { p256dh, auth }) : null;
    const answer = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `vapid t=${this.pass(endpoint, now)}, k=${this.publicKey}`,
        // Kept for a day if the phone's off.
        ttl: "86400",
        urgency: "high",
        ...(sealed && { "content-encoding": "aes128gcm", "content-type": "application/octet-stream" }),
      },
      body: sealed ? new Uint8Array(sealed) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (answer.status === 404 || answer.status === 410) return "gone";
    if (!answer.ok) throw new Error(`The notification service answered ${answer.status}`);
    return "rang";
  };
}
