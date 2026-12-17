// Checks that a fingerprint really was given, on our site, for this message.
import { sha256 } from "@noble/hashes/sha2.js";
import { type Signed, signedBy } from "../account.ts";
import { text, toBase64url, toHex } from "../bytes.ts";

/** The person was there, and the phone checked who they are. */
const PRESENT_AND_VERIFIED = 0x01 | 0x04;
/** What a key kept by the browser gives as its site. No website can have this name. */
const BROWSER_KEY = "browser-key";

/**
 * Whether `publicKey` signed `payload` on one of `origins`. The account contract
 * doesn't look at the site, so a signature from a fake one has to be caught here.
 */
export function signedHere(publicKey: string, payload: Uint8Array, signed: Signed, origins: string[]) {
  const { authenticator_data, client_data } = signed;
  if (authenticator_data.length < 37) return false;
  if ((authenticator_data[32] & PRESENT_AND_VERIFIED) !== PRESENT_AND_VERIFIED) return false;

  try {
    const said = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(client_data));
    if (said.type !== "webauthn.get" || said.challenge !== toBase64url(payload) || said.crossOrigin) return false;
    if (said.origin !== BROWSER_KEY && !origins.includes(said.origin)) return false;
    const site = said.origin === BROWSER_KEY ? new Uint8Array(32) : sha256(text(new URL(said.origin).hostname));
    if (toHex(authenticator_data.subarray(0, 32)) !== toHex(site)) return false;
    return signedBy(publicKey, payload, signed);
  } catch {
    // Not a signature at all.
    return false;
  }
}
