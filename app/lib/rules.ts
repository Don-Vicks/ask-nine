// The contract's rules, worked out again here so anyone can check them.
import { sha256 } from "@noble/hashes/sha2.js";
import { Address } from "@stellar/stellar-sdk";
import { text, toHex, uint } from "./bytes.ts";
import { roundAt, seal, unseal } from "./drand.ts";

/** The shop is never paid on fewer answers than this. */
export const FEWEST_ANSWERS = 7;

/**
 * The app won't let anyone buy where buyers get less time than this to answer. An answer left
 * shut is dropped after the same time again, so this is also how long there is to open them all.
 */
export const SAFE_SECS = 86_400n;

const address = (contract: string) =>
  new Uint8Array(new Address(contract).toScVal().toXDR());

const join = (...parts: ArrayLike<number>[]) =>
  Uint8Array.from(parts.flatMap((p) => Array.from(p)));

export const drawSeed = (contract: string, id: bigint, group: number, random: Uint8Array) =>
  sha256(join(text("ask-nine:draw"), address(contract), uint(id, 8), uint(group, 4), random));

/** Picks `count` places out of those not asked yet. */
export function pick(seed: Uint8Array, orders: number, asked: number[], count: number) {
  const line = Array.from({ length: orders }, (_, i) => i + 1).filter((p) => !asked.includes(p));
  const n = Math.min(count, line.length);
  for (let i = 0; i < n; i++) {
    const hash = sha256(join(seed, uint(i, 4)));
    const first = new DataView(hash.buffer, hash.byteOffset).getBigUint64(0);
    const j = i + Number(first % BigInt(line.length - i));
    [line[i], line[j]] = [line[j], line[i]];
  }
  return line.slice(0, n);
}

export const commitment = (
  contract: string,
  id: bigint,
  place: number,
  came: boolean,
  salt: Uint8Array,
) =>
  sha256(
    join(text("ask-nine:answer"), address(contract), uint(id, 8), uint(place, 4), [+came], salt),
  );

export type Letter = { commitment: Uint8Array; sealed: Uint8Array };

/** An answer nobody can read until `closes`, and anyone can after. */
export function writeAnswer(
  contract: string,
  id: bigint,
  place: number,
  came: boolean,
  closes: number,
): Letter {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  return {
    commitment: commitment(contract, id, place, came, salt),
    sealed: seal(roundAt(closes), join([+came], salt)),
  };
}

/** Opens an answer. Null if it wasn't sealed properly: it counts as silence. */
export function readAnswer(
  contract: string,
  id: bigint,
  place: number,
  signature: string,
  letter: Letter,
) {
  const inside = unseal(signature, letter.sealed);
  if (inside?.length !== 33 || inside[0] > 1) return null;
  const came = inside[0] === 1;
  const salt = inside.slice(1);
  const right = commitment(contract, id, place, came, salt);
  return toHex(right) === toHex(letter.commitment) ? { place, came, salt } : null;
}
