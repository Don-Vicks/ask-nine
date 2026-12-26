// Whether something sent earlier went through, so nobody pays twice or opens a second preorder.
import { ContractError } from "./chain.ts";
import { forReal } from "./dates.ts";
import type { Preorder } from "./market.ts";

/** Stellar won't take a payment after a minute, so by now one either landed or never will. */
const LANDS_WITHIN = 90;
/** How long to go on telling someone that a payment was lost. */
const STILL_NEWS = 3600;

/** Whether a payment sent then could still land. `looked` is when we last looked for their place, in milliseconds. */
export const inDoubt = (sent: number | undefined, looked: number) => !!sent && looked / 1000 < sent + LANDS_WITHIN;

/** What became of a payment we lost sight of: still looking for it, or it never went through. */
export function paymentIs(sent: number | undefined, place: number | null | undefined, looked: number, now: number) {
  if (!sent || place) return null;
  if (inDoubt(sent, looked)) return "looking";
  return now / 1000 - sent < STILL_NEWS ? "lost" : null;
}

/** Whether it's certain no money moved. Error 7 means they already have a place. */
export const tookNothing = (e: unknown) =>
  e instanceof ContractError ? e.code !== 7 : e instanceof DOMException || (e instanceof Error && /^(HostError|Stellar didn’t take it|Stellar’s server asked for more|The test network isn’t handing out)/.test(e.message));

/** Kept while a preorder is being opened: who by, and the newest they had before it. */
export type LastTry = { me: string; after: string };

export const beforeOpening = (me: string, recent: bigint[]): LastTry => ({
  me,
  after: String(recent.reduce((a, b) => (a > b ? a : b), 0n)),
});

/** Preorders to look at before opening another: any that turned up since a try that never said how it went. */
export const openedSince = (last: LastTry | null, me: string, recent: bigint[]) =>
  last?.me === me ? recent.filter((id) => id > BigInt(last.after)) : [];

/** Whether that's what the last try made. One that's been ordered from or called off is one they already know about. */
export const unnoticed = (p: Preorder | null): p is Preorder => p?.status === "Open" && !p.orders && forReal(p.terms);
