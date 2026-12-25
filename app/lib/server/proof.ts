// What someone signs to show the server who they are. The browser makes it and
// the server checks it, so it lives in one place.
import { sha256 } from "@noble/hashes/sha2.js";
import { text } from "../bytes.ts";

/** How long a proof is good for, in seconds. */
export const PROOF_SECS = 300;
/** How long one that's been used is remembered. A phone's clock can be PROOF_SECS fast, so one can be good for twice that. */
export const USED_SECS = 3 * PROOF_SECS;

export const proofOf = (address: string, at: number) => sha256(text(`ask-nine:server|${address}|${at}`));
