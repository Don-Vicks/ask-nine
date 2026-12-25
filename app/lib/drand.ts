// The public random number, from drand's quicknet. https://docs.drand.love
import { bls12_381 as bls } from "@noble/curves/bls12-381.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { fromHex, text, toHex, uint } from "./bytes.ts";

const CHAIN = "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971";
const HOSTS = ["https://api.drand.sh", "https://api3.drand.sh", "https://drand.cloudflare.com"];
const GENESIS = 1692803367;
const PERIOD = 3;
const DST = "BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_";
const PUBLIC_KEY =
  "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a";

/** The first round that comes out at or after `time`. Same rule as the contract. */
export const roundAt = (time: number) =>
  Math.ceil(Math.max(0, time - GENESIS) / PERIOD) + 1;

export const timeOf = (round: number) => GENESIS + (round - 1) * PERIOD;

const point = (round: number) =>
  bls.G1.hashToCurve(sha256(uint(round, 8)), { DST });

/**
 * The round's signature (compressed hex), or null if it isn't out yet. Asks every
 * host at once, so one that never answers doesn't hold the others up. It's checked
 * against drand's key, so it doesn't matter which one answers.
 */
export async function fetchSignature(round: number): Promise<string | null> {
  const done = new AbortController();
  const timer = setTimeout(() => done.abort(), 6000);
  const ask = async (host: string): Promise<string> => {
    const r = await fetch(`${host}/${CHAIN}/public/${round}`, { signal: done.signal });
    if (!r.ok) throw new Error(`${host} answered ${r.status}`);
    const { signature } = await r.json();
    if (!verify(round, signature)) throw new Error(`${host} sent a wrong signature`);
    return signature;
  };
  try {
    return await Promise.any(HOSTS.map(ask));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    done.abort();
  }
}

export function verify(round: number, signature: string) {
  try {
    const sig = bls.G1.Point.fromHex(signature);
    sig.assertValidity();
    const left = bls.pairing(sig, bls.G2.Point.BASE);
    const right = bls.pairing(point(round), bls.G2.Point.fromHex(PUBLIC_KEY));
    return bls.fields.Fp12.eql(left, right);
  } catch {
    return false;
  }
}

export const randomness = (signature: string) => sha256(fromHex(signature));

/** The form the contract takes: both coordinates in full. */
export const uncompressed = (signature: string) =>
  bls.G1.Point.fromHex(signature).toBytes(false);

// --- Sealing until a round comes out ---
//
// Anyone can seal. Nobody can open until drand publishes the round, because the
// round's signature is the missing half of the key (Boneh-Franklin encryption,
// with the round as the identity). The contract holds a hash of what's inside,
// so a tampered seal is caught there.

const HEADER = 96;

function stream(secret: Uint8Array, length: number) {
  const out = new Uint8Array(length);
  for (let i = 0, at = 0; at < length; i++) {
    const block = sha256(new Uint8Array([...text("ask-nine:seal"), ...uint(i, 4), ...secret]));
    out.set(block.subarray(0, length - at), at);
    at += block.length;
  }
  return out;
}

const mix = (a: Uint8Array, b: Uint8Array) => a.map((x, i) => x ^ b[i]);

export function seal(round: number, message: Uint8Array) {
  const r = bls.G2.Point.Fn.fromBytes(bls.utils.randomSecretKey());
  const header = bls.G2.Point.BASE.multiply(r).toBytes();
  const shared = bls.pairing(point(round).multiply(r), bls.G2.Point.fromHex(PUBLIC_KEY));
  const body = mix(message, stream(bls.fields.Fp12.toBytes(shared), message.length));
  return new Uint8Array([...header, ...body]);
}

/** What was sealed, or null if this isn't a proper seal. */
export function unseal(signature: string, sealed: Uint8Array) {
  try {
    const header = bls.G2.Point.fromHex(toHex(sealed.subarray(0, HEADER)));
    header.assertValidity();
    const body = sealed.subarray(HEADER);
    const shared = bls.pairing(bls.G1.Point.fromHex(signature), header);
    return mix(body, stream(bls.fields.Fp12.toBytes(shared), body.length));
  } catch {
    return null;
  }
}
