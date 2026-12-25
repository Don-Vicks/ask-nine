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

/** Who an account paid through the market. `missed` if some of it couldn't be read, which isn't the same as there being none. */
export type Paid = { paid: string[]; missed: boolean };

/** An account with this many orders, or sales, is followed through its newest ones only, and the result says it's partial. */
const MOST_LISTED = 400;

/**
 * Finds who an account's money reached through the market, in two ways. Leaves out `except`, the
 * preorder being checked.
 *
 * - It ordered from a preorder that went ahead, so the market paid that preorder's seller.
 * - It sold a preorder whose buyers were refunded more than they'd paid. That takes a bond bigger
 *   than the upfront part, and the extra is the seller's own money. The app never makes one like
 *   that: a bond in it is the same as the upfront part, so an ordinary refund, bond and all, only
 *   gives buyers back what they paid, and doesn't count.
 */
export function paidThrough(
  market: Pick<Market, "orders" | "sales" | "preorder" | "place">,
  except: bigint,
  look: ReturnType<typeof fewAtOnce>,
) {
  // Fakes often share a preorder, so each is only read once.
  const read = new Map<bigint, Promise<Preorder | null>>();
  const preorder = (id: bigint) => {
    const found = read.get(id) ?? look(() => market.preorder(id));
    read.set(id, found);
    return found;
  };
  return async (account: string): Promise<Paid> => {
    // Only accounts can order or sell. Stellar can also pay into things that aren't one.
    if (!/^[CG]/.test(account)) return { paid: [], missed: false };
    let missed = false;
    const miss = () => ((missed = true), null);
    const listed = async (list: "orders" | "sales") => {
      const ids: bigint[] = [];
      for (let skip = 0; ; skip += 20) {
        if (skip === MOST_LISTED) miss();
        const page = skip < MOST_LISTED ? await look(() => market[list](account, skip)).catch(miss) : null;
        ids.push(...(page ?? []));
        if (!page || page.length < 20) break;
      }
      const all = await Promise.all(ids.filter((id) => id !== except).map((id) => preorder(id).catch(miss)));
      return all.filter((p) => p !== null);
    };
    const [ordered, sold] = await Promise.all([listed("orders"), listed("sales")]);
    const ahead = sold.filter((p) => p.status === "Refunded" && p.refund > p.terms.price);
    const buyers = await Promise.all(
      ahead.flatMap((p) =>
        Array.from({ length: p.orders }, async (_, i) => {
          // Every place up to the last has a buyer, so a missing one is Stellar being behind.
          const place = (await look(() => market.place(p.id, i + 1)).catch(miss)) ?? miss();
          return place?.buyer;
        }),
      ),
    );
    const sellers = ordered.filter((p) => p.orders >= p.terms.minimum).map((p) => p.terms.seller);
    return { paid: [...new Set([...sellers, ...buyers.filter((b) => b !== undefined)])], missed };
  };
}

/**
 * Follows the seller's money through the record, three steps out. Money paid into the market
 * isn't followed out of it (every refund would look like a fake), so an order is followed
 * instead: an account the seller's money reached that ordered from another preorder counts as
 * paying that preorder's seller, if that preorder went ahead (the market paid its seller then).
 * One that sold a preorder whose buyers were refunded more than they'd paid counts as paying them.
 */
export async function trailFor(
  store: Store,
  net: Net,
  p: Preorder,
  buyers: Map<string, number>,
  skip: Set<string>,
  through: (account: string) => Promise<Paid> = async () => ({ paid: [], missed: false }),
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
    const market = await Promise.all(
      edge.map(async (from) => {
        const { paid, missed } = await through(from);
        partial ||= missed;
        return paid.map((to) => ({ from, to, amount: 0n, ledger: 0, order: true }));
      }),
    );
    found.push(...market.flat());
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
