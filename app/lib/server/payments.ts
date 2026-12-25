// The site's own record of every payment in the preorders' money.
//
// The network only keeps about 7 days of payments, so a seller who funds fake buyers
// and waits a week gets past a check that reads the network. With a database we read
// the payments as they happen and keep them: every time someone checks a preorder,
// and morning and evening from the regular check. Then the seller's money can be followed back to
// the day the record started, three steps out.
import type { Market, Preorder } from "../market.ts";
import { follow, KEPT_DEPTH, paymentsFrom, type Payment, type Trail, window } from "../trail.ts";
import type { Store } from "./store.ts";

type Net = { url: string; token: string };
const at = (net: Net) => `ask-nine:${net.token}:paid`;
const readAt = (net: Net) => `${at(net)}:read`; // last ledger read, and when the record started
/** Ledgers read in one go, about 14 hours. A check reads at most a few of these, the regular check all it needs. */
const MOST = 10_000;

type Read = { ledger: number; since: number; latest?: number };

/** Reads payments made since last time into the record. Says how far back the record goes. */
export async function catchUp(store: Store, net: Net, chunks = Infinity): Promise<Read> {
  const before: Read | null = JSON.parse((await store.get(readAt(net))) ?? "null");
  const { oldest, latest } = await window(net.url);
  // A gap the network has forgotten can't be filled, so the record starts again after it.
  const fresh = !before || before.ledger < oldest;
  const start = fresh ? oldest : before.ledger + 1;
  const end = Math.min(latest, start + MOST - 1);
  if (start > end) {
    if (before) return { ...before, latest };
    const read = { ledger: latest, since: Math.floor(Date.now() / 1000) };
    await store.set(readAt(net), JSON.stringify(read));
    return read;
  }
  const found = await paymentsFrom(net, [], start, end);
  await Promise.all(
    found.map((p) => store.setIn(`${at(net)}:${p.from}`, p.id ?? `${p.ledger}:${p.to}`, `${p.to} ${p.amount} ${p.ledger}`)),
  );
  const since = fresh ? Math.floor(Date.now() / 1000) - (latest - oldest) * 5 : before!.since;
  const read = { ledger: end, since };
  await store.set(readAt(net), JSON.stringify(read));
  return end < latest && chunks > 1 ? catchUp(store, net, chunks - 1) : { ...read, latest };
}

/** Every recorded payment out of these accounts. */
async function outOf(store: Store, net: Net, accounts: string[]): Promise<Payment[]> {
  const all = await Promise.all(accounts.map(async (from) => ({ from, kept: await store.all(`${at(net)}:${from}`) })));
  return all.flatMap(({ from, kept }) =>
    Object.values(kept).map((line) => {
      const [to, amount, ledger] = line.split(" ");
      return { from, to, amount: BigInt(amount), ledger: Number(ledger) };
    }),
  );
}

/** Runs a few lookups at once, and gives up on whatever's left when the time's gone. */
export function fewAtOnce(most: number, ms: number) {
  const until = Date.now() + ms;
  const waiting: (() => void)[] = [];
  let busy = 0;
  return async <T>(look: () => Promise<T>): Promise<T> => {
    if (busy < most) busy += 1;
    else await new Promise<void>((go) => waiting.push(go));
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const left = until - Date.now();
      if (left <= 0) throw new Error("Out of time");
      const late = new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error("Out of time")), left)));
      return await Promise.race([look(), late]);
    } finally {
      clearTimeout(timer);
      const next = waiting.shift();
      if (next) next();
      else busy -= 1;
    }
  };
}

/** Who an account's orders paid. `missed` if Stellar didn't answer about some, which isn't the same as there being none. */
export type Sellers = { sellers: string[]; missed: boolean };

/** An account with more orders than this is followed through its newest ones only. */
const MOST_ORDERS = 400;

/**
 * Finds the sellers of the preorders an account ordered from, where the market paid the seller
 * (the preorder went ahead), so the shop's money can reach them that way. Leaves out `except`.
 */
export function sellersFrom(market: Pick<Market, "orders" | "preorder">, except: bigint, look: ReturnType<typeof fewAtOnce>) {
  return async (account: string): Promise<Sellers> => {
    // Only accounts can order. Stellar can also pay into things that aren't one.
    if (!/^[CG]/.test(account)) return { sellers: [], missed: false };
    let missed = false;
    const miss = () => ((missed = true), null);
    const ids: bigint[] = [];
    for (let skip = 0; skip < MOST_ORDERS; skip += 20) {
      const page = await look(() => market.orders(account, skip)).catch(miss);
      ids.push(...(page ?? []));
      if (!page || page.length < 20) break;
    }
    const sold = await Promise.all(ids.filter((id) => id !== except).map((id) => look(() => market.preorder(id)).catch(miss)));
    return { sellers: sold.flatMap((s) => (s && s.orders >= s.terms.minimum ? [s.terms.seller] : [])), missed };
  };
}

/**
 * Follows the seller's money through the record, three steps out. Money paid into the market
 * isn't followed out of it (every refund would look like a fake), so an order is followed
 * instead: an account the seller's money reached that ordered from another preorder counts as
 * paying that preorder's seller, if that preorder went ahead (the market paid its seller then).
 */
export async function trailFor(
  store: Store,
  net: Net,
  p: Preorder,
  buyers: Map<string, number>,
  skip: Set<string>,
  soldTo: (account: string) => Promise<Sellers> = async () => ({ sellers: [], missed: false }),
  chunks = 3,
): Promise<Trail> {
  const { since, ledger, latest } = await catchUp(store, net, chunks);
  const seller = p.terms.seller;
  const payments: Payment[] = [];
  let partial = false as boolean;
  let edge = [seller];
  const seen = new Set(edge);
  for (let step = 0; step < KEPT_DEPTH && edge.length; step++) {
    const found = await outOf(store, net, edge);
    const ordered = await Promise.all(
      edge.map(async (from) => {
        const { sellers, missed } = await soldTo(from);
        partial ||= missed;
        return sellers.map((to) => ({ from, to, amount: 0n, ledger: 0, order: true }));
      }),
    );
    found.push(...ordered.flat());
    payments.push(...found);
    edge = [...new Set(found.map((x) => x.to))].filter((a) => !seen.has(a) && !skip.has(a));
    for (const a of edge) seen.add(a);
  }
  return {
    flagged: follow(seller, buyers, payments, skip, KEPT_DEPTH),
    buyers: buyers.size,
    since,
    depth: KEPT_DEPTH,
    kept: true,
    ...(latest !== undefined && ledger < latest && { behind: true }),
    ...(partial && { partial }),
  };
}
