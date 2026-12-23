// Notifications, sent the way browsers do it themselves (Web Push), so there's no other company
// to sign up with. The message is empty on purpose: the phone's maker carries it and learns
// nothing about the order. What it says is in public/sw.js.
import { createECDH, createPrivateKey, type KeyObject, sign } from "node:crypto";
import { Refused } from "./forms.ts";

/** The only places browsers take notifications. This server won't call anywhere else. */
const CARRIERS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/;

/** Where one browser can be reached. Only its own browser can make this. */
export function checkBell(body: unknown): string {
  const at = (body as { endpoint?: unknown } | null)?.endpoint;
  const wrong = new Refused(400, "This browser’s notifications don’t work here.");
  if (typeof at !== "string" || at.length > 1000 || !URL.canParse(at)) throw wrong;
  const { protocol, hostname, port, username } = new URL(at);
  if (protocol !== "https:" || port || username || !CARRIERS.test(hostname)) throw wrong;
  return at;
}

export type Ring = (endpoint: string, now: number) => Promise<"rang" | "gone">;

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
    const coded = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const claim = { aud: new URL(endpoint).origin, exp: Math.floor(now) + 6 * 3600, sub: this.#site };
    const body = `${coded({ typ: "JWT", alg: "ES256" })}.${coded(claim)}`;
    return `${body}.${sign("sha256", Buffer.from(body), { key: this.#key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  }

  /** `gone` means the person turned notifications off, so there's no use trying again. */
  ring: Ring = async (endpoint, now) => {
    const answer = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `vapid t=${this.pass(endpoint, now)}, k=${this.publicKey}`,
        // Kept for a day if the phone's off.
        ttl: "86400",
        urgency: "high",
      },
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (answer.status === 404 || answer.status === 410) return "gone";
    if (!answer.ok) throw new Error(`The notification service answered ${answer.status}`);
    return "rang";
  };
}
