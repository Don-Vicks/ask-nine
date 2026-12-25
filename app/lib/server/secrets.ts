// What the server keeps secret: who's signed in, and what's locked away. It all
// comes from one secret, with a separate key made from it for each use.
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

/** How long a sign-in lasts. When one was given is worked out from this, so changing it needs care. */
export const SESSION_SECS = 30 * 86_400;

/** Compares without giving away, by how long it takes, how close a guess was. */
export function same(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export class Secrets {
  #secret: string;
  constructor(secret: string) {
    this.#secret = secret;
  }
  #key(use: string) {
    return Buffer.from(hkdfSync("sha256", this.#secret, "ask-nine", use, 32));
  }

  /** A stand-in for something that shouldn't be written down, like an IP address. */
  alias(value: string) {
    return createHmac("sha256", this.#key("alias")).update(value).digest("hex").slice(0, 24);
  }

  /** The key our notifications are signed with. */
  bell() {
    return this.#key("bell");
  }

  // Signing in

  session(address: string, now: number) {
    const until = now + SESSION_SECS;
    const body = `${address}.${until}`;
    return { token: `${body}.${this.#mark(body)}`, until };
  }
  /** Whose token this is, or null if it's made up or out of date. */
  whose(token: string, now: number) {
    const [, body, address, until, mark] = /^((C[A-Z2-7]{55})\.(\d{1,12}))\.([\w-]{43})$/.exec(token) ?? [];
    if (!body || !same(mark, this.#mark(body)) || Number(until) <= now) return null;
    return address;
  }
  /** When a token that `whose` has checked was given. */
  given(token: string) {
    return Number(token.split(".")[1]) - SESSION_SECS;
  }
  #mark(body: string) {
    return createHmac("sha256", this.#key("session")).update(body).digest("base64url");
  }

  // Locking things away

  /** `place` is where it's kept. It can't be opened as if it came from anywhere else. */
  lock(value: unknown, place: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.#key("store"), iv).setAAD(Buffer.from(place));
    const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
  }
  unlock<T>(locked: string, place: string): T {
    const all = Buffer.from(locked, "base64");
    const open = createDecipheriv("aes-256-gcm", this.#key("store"), all.subarray(0, 12), { authTagLength: 16 })
      .setAAD(Buffer.from(place))
      .setAuthTag(all.subarray(12, 28));
    return JSON.parse(Buffer.concat([open.update(all.subarray(28)), open.final()]).toString("utf8"));
  }
}
