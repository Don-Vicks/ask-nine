// Opening a real preorder once. However the last try ended, and whatever another tab is doing, trying
// again never makes a second preorder, and never gets money for a second bond.
import type { Person } from "../../lib/chain.ts";
import { beforeOpening, inDoubt, type LastTry, openedSince, tookNothing, unnoticed } from "../../lib/landed.ts";
import type { Market, Preorder, Terms } from "../../lib/market.ts";
import type { Remembered } from "./draft.ts";
import { sameDeal } from "./form.ts";

/** What it's doing now, in the order it happens. The middle three are only for a bond. */
export const STEPS = {
  looking: "Checking your last try…",
  getting: "Getting your bond ready…",
  buying: "Buying test USDC for your bond…",
  moving: "Moving it to your account…",
  opening: "Opening…",
};
export type Step = keyof typeof STEPS;

/** `at` is when it may last have been sent, as a unix time. */
export type Try = LastTry & { at: number };

type With = {
  market: Pick<Market, "sales" | "preorder" | "create">;
  last: Remembered<Try>;
  /** Makes sure this much is in the shop's account, in the money it's opening in. */
  bond: (amount: bigint) => Promise<void>;
  reached: (step: Step) => void;
  /** What this tab remembers itself, in case another tab clears what they share. Empty to begin with. */
  tab?: { after?: string };
  /** Runs one at a time, across every tab. */
  alone?: <T>(job: () => Promise<T>) => Promise<T>;
  wait?: () => Promise<unknown>;
};

const oneTab = async <T>(job: () => Promise<T>): Promise<T> =>
  globalThis.navigator?.locks ? navigator.locks.request("ask-nine:opening", job) : job();

/**
 * `before` is one that had opened already: by a try that never said whether it worked, even if they've
 * changed something since, or by another tab while this one waited for it. One that's been ordered from
 * or called off is one they already know about.
 */
export async function openOnce(
  me: Person,
  terms: Terms,
  { market, last, bond, reached, tab = {}, alone = oneTab, wait = () => new Promise((r) => setTimeout(r, 3000)) }: With,
): Promise<{ id: bigint; before: Preorder | null }> {
  // Any that aren't here once it's our turn were opened by another tab, or by a try we lost track of.
  const going = last.read();
  const tries = [going.me === me.address ? going.after : undefined, tab.after].flatMap((n) => (n === undefined ? [] : [BigInt(n)]));
  const seen = (await market.sales(me.address)).filter((id) => tries.every((after) => id <= after));
  return alone(async () => {
    const { me: by = "", after = "0", at } = last.read();
    // A clock that was fast then and has been put right since would leave it waiting for hours.
    const sent = at && Math.min(at, Date.now() / 1000);
    let recent: bigint[];
    // This comes before the bond. If the last try did open, its bond has gone, and another isn't needed.
    for (;;) {
      const looked = Date.now();
      recent = await market.sales(me.address);
      const lost = openedSince({ me: by, after }, me.address, recent);
      for (const id of recent.filter((id) => lost.includes(id) || !seen.includes(id))) {
        const p = await market.preorder(id);
        if (!unnoticed(p) || !(lost.includes(id) || sameDeal(p.terms, terms))) continue;
        last.clear();
        delete tab.after;
        return { id, before: p };
      }
      if (by !== me.address || !inDoubt(sent, looked)) break;
      // It could still land, so making another now could make two.
      reached("looking");
      await wait();
    }

    // It never landed, and it's too late to now.
    if (by === me.address) last.clear();
    delete tab.after;

    if (terms.bond > 0n) {
      reached("getting");
      await bond(terms.bond * BigInt(terms.places));
    }
    reached("opening");
    const sending = () => last.write({ ...beforeOpening(me.address, recent), at: Date.now() / 1000 });
    sending();
    // When Stellar is busy it can be sent again and again for minutes.
    const timer = setInterval(sending, 10_000);
    try {
      const { id } = await market.create(me, terms, terms.token);
      last.clear();
      return { id, before: null };
    } catch (e) {
      if (tookNothing(e)) last.clear();
      else {
        sending();
        tab.after = beforeOpening(me.address, recent).after;
      }
      throw e;
    } finally {
      clearInterval(timer);
    }
  });
}
