// The key to someone's account: a passkey, opened with a fingerprint or face.
//
// A browser without passkeys can keep a key in its own storage instead. It
// signs in exactly the same format, so the contract treats both the same.
import { p256 } from "@noble/curves/nist.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { fromBase64url, fromHex, text, toBase64url, toHex } from "./bytes.ts";

export type SavedKey =
  | { kind: "passkey"; credential: string; publicKey: string }
  | { kind: "browser"; secret: string; publicKey: string };

export type Signed = {
  authenticator_data: Uint8Array;
  client_data: Uint8Array;
  signature: Uint8Array;
};

export async function passkeysWork() {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function newPasskey(name: string): Promise<SavedKey> {
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Ask Nine" },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name, displayName: name },
      // -7 is the one kind of key Stellar can check.
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
    },
  })) as PublicKeyCredential | null;
  const response = credential?.response as AuthenticatorAttestationResponse | undefined;
  const spki = response?.getPublicKey();
  if (!credential || !spki) throw new Error("This phone couldn’t make a key.");
  // The last 65 bytes of this format are the key itself.
  const publicKey = new Uint8Array(spki).slice(-65);
  return {
    kind: "passkey",
    credential: toBase64url(new Uint8Array(credential.rawId)),
    publicKey: toHex(publicKey),
  };
}

export function newBrowserKey(): SavedKey {
  const secret = p256.utils.randomSecretKey();
  return {
    kind: "browser",
    secret: toHex(secret),
    publicKey: toHex(p256.getPublicKey(secret, false)),
  };
}

/** Signs one action. With a passkey, this is when the phone asks for a finger. */
export async function sign(key: SavedKey, payload: Uint8Array): Promise<Signed> {
  if (key.kind === "browser") return signInBrowser(key.secret, payload);
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: Uint8Array.from(payload),
      allowCredentials: [{ type: "public-key", id: fromBase64url(key.credential) }],
      userVerification: "required",
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error("Nothing was signed.");
  const r = credential.response as AuthenticatorAssertionResponse;
  return {
    authenticator_data: new Uint8Array(r.authenticatorData),
    client_data: new Uint8Array(r.clientDataJSON),
    signature: compact(new Uint8Array(r.signature)),
  };
}

/** Passkeys use a longer signature format, and allow two forms. Stellar takes one. */
export function compact(der: Uint8Array) {
  const s = p256.Signature.fromBytes(der, "der");
  const low = s.hasHighS() ? new p256.Signature(s.r, p256.Point.Fn.neg(s.s)) : s;
  return low.toBytes("compact");
}

function signInBrowser(secret: string, payload: Uint8Array): Signed {
  const client_data = text(
    JSON.stringify({
      type: "webauthn.get",
      challenge: toBase64url(payload),
      origin: "browser-key",
    }),
  );
  const authenticator_data = new Uint8Array(37);
  authenticator_data[32] = 0x05;
  const digest = sha256(new Uint8Array([...authenticator_data, ...sha256(client_data)]));
  return {
    authenticator_data,
    client_data,
    signature: p256.sign(digest, fromHex(secret), { prehash: false, lowS: true }),
  };
}
