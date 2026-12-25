// The site's own record of every payment in the preorders' money.
//
// The network only keeps about 7 days of payments, so a seller who funds fake buyers
// and waits a week gets past a check that reads the network. With a database we read
// the payments as they happen and keep them: every time someone checks a preorder,
// and morning and evening from the regular check. Then the seller's money can be followed back to
// the day the record started, three steps out.
//
// There's a record for each money. In our own practice dollar it's every payment. Circle's test USDC
// moves tens of thousands of times a day, nearly all of it nothing to do with us, so in that it's only
// the payments out of accounts the shop's money has reached.
import type { Market, Preorder } from "../market.ts";
import { follow, KEPT_DEPTH, paymentsFrom, type Payment, type Trail, window } from "../trail.ts";
import type { Store } from "./store.ts";

type Net = { url: string; token: string; /** Record only the accounts we're following, not every payment. */ followed?: boolean };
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

/** What following the money needs from a record: who these accounts paid, and what's missing from it, filled in as it goes. */
type Kept = { out: (accounts: string[]) => Promise<Payment[]>; about: Pick<Trail, "since" | "behind" | "partial" | "stopped"> };

async function everything(store: Store, net: Net, chunks: number): Promise<Kept> {
  const { since, ledger, latest } = await catchUp(store, net, chunks);
  const behind = latest !== undefined && ledger < latest;
  return { out: (accounts) => outOf(store, net, accounts), about: { since, ...(behind && { behind }) } };
}

/** In place of how far an account has been read, for one that's an exchange or something like it. */
const CROWD = "crowd";
/** Everyone's money mixes in an exchange, so what comes out isn't the shop's: following it would accuse strangers. */
const isCrowd = (paid: Payment[]) => paid.length > 1000 || new Set(paid.map((p) => p.to)).size > 100;
/** Accounts followed at each step. A shop could pay thousands, to keep us from ever finishing. */
const MOST_FOLLOWED = 500;
const TOGETHER = 25;

/**
 * Reads each account's payments the first time it's asked about, and only the new ones after that.
 * What it has read is saved every few accounts, so one that runs out of time carries on from there.
 */
async function onlyFollowed(store: Store, net: Net, seller: string, ms: number): Promise<Kept> {
  const inTime = fewAtOnce(1, ms);
  const { oldest, latest } = await window(net.url);
  const now = Math.floor(Date.now() / 1000);
  const marks = await store.all(readAt(net));
  const about: Kept["about"] = { since: now };

  async function read(accounts: string[], start: number) {
    const before = await outOf(store, net, accounts);
    const busy = (paid: Payment[]) =>
      new Set(accounts.filter((a) => a !== seller && isCrowd([...before, ...paid].filter((p) => p.from === a))));
    // The newest day first: that's enough to know an exchange by, and saves reading the rest of it.
    const day = Math.max(start, latest - MOST + 1);
    const newest = await paymentsFrom(net, accounts, day, latest);
    const known = busy(newest);
    const rest = accounts.filter((a) => !known.has(a));
    // Asked about nobody, it would read everybody.
    const older = rest.length && start < day ? await paymentsFrom(net, rest, start, day - 1) : [];
    const crowds = busy([...newest, ...older]);
    // What was on record before it got this busy stays, or a shop could wipe a warning by paying a crowd.
    await Promise.all(
      [...newest, ...older]
        .filter((p) => !crowds.has(p.from))
        .map((p) => store.setIn(`${at(net)}:${p.from}`, p.id ?? `${p.ledger}:${p.to}`, `${p.to} ${p.amount} ${p.ledger}`)),
    );
    for (const a of accounts) {
      const [ledger, first] = (marks[a] ?? "").split(" ").map(Number);
      marks[a] = crowds.has(a) ? CROWD : `${latest} ${ledger >= oldest ? first : now - (latest - oldest) * 5}`;
      await store.setIn(readAt(net), a, marks[a]);
    }
  }

  async function out(asked: string[]) {
    // Stellar can also pay into things that aren't accounts, such as the pools on its exchange.
    const all = asked.filter((a) => /^[CG]/.test(a));
    const accounts = all.slice(0, MOST_FOLLOWED);
    if (accounts.length < all.length) about.partial = true;
    const from = new Map<number, string[]>();
    for (const a of accounts) {
      if (marks[a] === CROWD && a !== seller) continue;
      const ledger = Number((marks[a] ?? "").split(" ")[0]);
      // A gap the network has forgotten can't be filled, so its record starts again after it.
      const start = ledger >= oldest ? ledger + 1 : oldest;
      if (start <= latest) from.set(start, [...(from.get(start) ?? []), a]);
    }
    for (const [start, some] of from) {
      for (let i = 0; i < some.length; i += TOGETHER) {
        await inTime(() => read(some.slice(i, i + TOGETHER), start)).catch(() => (about.partial = true));
      }
    }
    if (all.length < asked.length || accounts.some((a) => a !== seller && marks[a] === CROWD)) about.stopped = true;
    if (accounts.includes(seller)) about.since = Number(marks[seller]?.split(" ")[1]) || now;
    const kept = await outOf(store, net, accounts);
    // One that also sells was read in full for that, however many it paid.
    const mixed = new Set(accounts.filter((a) => a !== seller && isCrowd(kept.filter((p) => p.from === a))));
    return kept.filter((p) => !mixed.has(p.from));
  }
  return { out, about };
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
 *
 * With `token`, only preorders in that money count: the shop's USDC can't have paid for an order in practice dollars.
 */
export function paidThrough(
  market: Pick<Market, "orders" | "sales" | "preorder" | "place">,
  except: bigint,
  look: ReturnType<typeof fewAtOnce>,
  token?: string,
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
      return all.filter((p) => p !== null && (!token || p.terms.token === token)) as Preorder[];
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
  { chunks = 3, ms = 600_000 }: { /** Of the full record, how much to read now. */ chunks?: number; /** Of a followed one, how long to go on reading. */ ms?: number } = {},
): Promise<Trail> {
  const seller = p.terms.seller;
  const record = await (net.followed ? onlyFollowed(store, net, seller, ms) : everything(store, net, chunks));
  const payments: Payment[] = [];
  let partial = false as boolean;
  let edge = [seller];
  const seen = new Set(edge);
  for (let step = 0; step < KEPT_DEPTH && edge.length; step++) {
    const found = await record.out(edge);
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
    depth: KEPT_DEPTH,
    kept: true,
    ...record.about,
    ...(partial && { partial }),
  };
}

/**
 * Keeps the USDC record going for the shops with a preorder open in it, so money a shop sends out now
 * is still on record when its fakes order weeks later. Their other preorders don't need asking about twice.
 */
export async function keepFollowing(
  store: Store,
  net: Net,
  market: Pick<Market, "orders" | "sales" | "preorder" | "place">,
  ids: bigint[],
  skip: Set<string>,
  until: number,
) {
  const look = fewAtOnce(10, 20_000);
  const all = await Promise.all(ids.map((id) => look(() => market.preorder(id)).catch(() => null)));
  const shops = new Map(all.flatMap((p) => (p?.terms.token === net.token ? [[p.terms.seller, p] as const] : [])));
  for (const p of shops.values()) {
    const ms = Math.min(until * 1000 - Date.now(), 600_000);
    if (ms <= 0) return;
    const through = paidThrough(market, p.id, fewAtOnce(10, Math.min(ms, 20_000)), net.token);
    // Nobody to look for yet: this is only to have read it.
    await trailFor(store, net, p, new Map(), skip, through, { ms }).catch((e: Error) => console.error(`Reading what a shop paid stopped: ${e.name}`));
  }
}
