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

/**
 * Makes a passkey the phone can find again by itself. `inside` is kept with it,
 * and comes back when it's used, even on another of the person's devices.
 */
export async function newPasskey(name: string, inside: Uint8Array): Promise<SavedKey> {
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Ask Nine" },
      user: { id: Uint8Array.from(inside), name, displayName: name },
      // -7 is the one kind of key Stellar can check.
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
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

/** Asks for any of this site's passkeys, and says which one the person used. */
export async function findPasskey(challenge: Uint8Array) {
  const { credential, response } = await ask(challenge);
  return {
    credential: toBase64url(new Uint8Array(credential.rawId)),
    inside: new Uint8Array(response.userHandle ?? []),
    signed: read(response),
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
  return read((await ask(payload, key.credential)).response);
}

async function ask(challenge: Uint8Array, only?: string) {
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: Uint8Array.from(challenge),
      allowCredentials: only ? [{ type: "public-key", id: fromBase64url(only) }] : [],
      userVerification: "required",
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error("Nothing was signed.");
  return { credential, response: credential.response as AuthenticatorAssertionResponse };
}

const read = (r: AuthenticatorAssertionResponse): Signed => ({
  authenticator_data: new Uint8Array(r.authenticatorData),
  client_data: new Uint8Array(r.clientDataJSON),
  signature: compact(new Uint8Array(r.signature)),
});

/** Whether this key signed exactly this payload. The account contract checks the same. */
export function signedBy(publicKey: string, payload: Uint8Array, s: Signed) {
  const start = `{"type":"webauthn.get","challenge":"${toBase64url(payload)}"`;
  return (
    new TextDecoder().decode(s.client_data).startsWith(start) &&
    p256.verify(s.signature, digest(s), fromHex(publicKey), { prehash: false })
  );
}

const digest = (s: Pick<Signed, "authenticator_data" | "client_data">) =>
  sha256(new Uint8Array([...s.authenticator_data, ...sha256(s.client_data)]));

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
  return {
    authenticator_data,
    client_data,
    signature: p256.sign(digest({ authenticator_data, client_data }), fromHex(secret), { prehash: false, lowS: true }),
  };
}
