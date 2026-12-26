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
import { follow, KEPT_DEPTH, paymentsFrom, type Payment, reachedLater, type Trail, window } from "../trail.ts";
import type { Store } from "./store.ts";

type Net = {
  url: string;
  token: string;
  /** Record only the accounts we're following, not every payment. */
  followed?: boolean;
  /** The preorder contract. Payments to it are how we know when someone ordered. */
  market?: string;
};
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

/** Which of an account's payments into the market it was: this much, the `nth` newest of the `of` it has made of that size. */
type Into = { amount: bigint; nth: number; of: number };
/** Money of an account's that reached someone through the market, and the payment into the market it came out of. */
type Through = { to: string; amount: bigint; into?: Into };

/**
 * Who an account paid through the market, and its own order from the preorder being checked, if it has one.
 * `missed` if some of it couldn't be read, which isn't the same as there being none.
 */
export type Paid = { paid: Through[]; ordered?: Into; missed: boolean };

/**
 * The ledger an account paid that into the market, from its recorded payments. The market's lists have no
 * times in them, so we count: its third newest order at $50 is its third newest payment of $50. If there
 * aren't as many payments as there should be, it could be any of them, so we don't know.
 */
function paidIn(payments: Payment[], market: string | undefined, into?: Into): number | undefined {
  const same = payments.filter((p) => p.to === market && p.amount === into?.amount).map((p) => p.ledger);
  return into && same.length === into.of ? same.sort((a, b) => b - a)[into.nth] : undefined;
}

/** An account with this many orders, or sales, is followed through its newest ones only, and the result says it's partial. */
const MOST_LISTED = 400;

/**
 * Finds who an account's money reached through the market, in two ways. Leaves out `except`, the
 * preorder being checked, but says which of the account's payments was for that one.
 *
 * - It ordered from a preorder that went ahead, so the market paid that preorder's seller: the
 *   upfront part, and the rest if the buyers said it came.
 * - It sold a preorder whose buyers were refunded more than they'd paid. That takes a bond bigger
 *   than the upfront part, and the extra is the seller's own money. The app never makes one like
 *   that: a bond in it is the same as the upfront part, so an ordinary refund, bond and all, only
 *   gives buyers back what they paid, and doesn't count. The seller's part of it is the bond.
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
  const paid = async (account: string): Promise<Paid> => {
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
      const all = await Promise.all(ids.map((id) => preorder(id).catch(miss)));
      return all.filter((p) => p !== null && (!token || p.terms.token === token)) as Preorder[];
    };
    const [orders, sales] = await Promise.all([listed("orders"), listed("sales")]);
    const into = (all: Preorder[], p: Preorder, cost: (p: Preorder) => bigint): Into => {
      const same = all.filter((q) => cost(q) === cost(p));
      return { amount: cost(p), nth: same.indexOf(p), of: same.length };
    };
    const price = (p: Preorder) => p.terms.price;
    const bonds = (p: Preorder) => p.terms.bond * BigInt(p.terms.places);

    const ahead = sales.filter((p) => p.id !== except && p.status === "Refunded" && p.refund > p.terms.price);
    const refunds = await Promise.all(
      ahead.flatMap((p) =>
        Array.from({ length: p.orders }, async (_, i): Promise<Through[]> => {
          // Every place up to the last has a buyer, so a missing one is Stellar being behind.
          const place = (await look(() => market.place(p.id, i + 1)).catch(miss)) ?? miss();
          // Refunds go out a few at a time, so theirs may not have yet.
          return place?.refunded ? [{ to: place.buyer, amount: p.terms.bond, into: into(sales, p, bonds) }] : [];
        }),
      ),
    );
    const sellers = orders
      .filter((p) => p.id !== except && p.orders >= p.terms.minimum)
      .map((p) => ({ to: p.terms.seller, amount: p.status === "Paid" ? p.terms.price : p.terms.upfront, into: into(orders, p, price) }));
    const here = orders.find((p) => p.id === except);
    return { paid: [...sellers, ...refunds.flat()], ...(here && { ordered: into(orders, here, price) }), missed };
  };
  // Someone the money reached can be a buyer here too, and is asked about again for that.
  const asked = new Map<string, Promise<Paid>>();
  return (account: string) => {
    const found = asked.get(account) ?? paid(account);
    asked.set(account, found);
    return found;
  };
}

/**
 * Follows the seller's money through the record, three steps out. Money paid into the market
 * isn't followed out of it (every refund would look like a fake), so an order is followed
 * instead: an account the seller's money reached that ordered from another preorder counts as
 * paying that preorder's seller, if that preorder went ahead (the market paid its seller then).
 * One that sold a preorder whose buyers were refunded more than they'd paid counts as paying them.
 *
 * Anyone that finds is only flagged if the money got to them before they paid for their order here.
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
  const lookUp = async (account: string) => {
    const found = await through(account);
    partial ||= found.missed;
    return found;
  };
  // What the market has paid out, which only the full record has, and only if it's needed.
  let out: Promise<Payment[]> | undefined;
  const paidOut = () => (out ??= net.market && !net.followed ? outOf(store, net, [net.market]) : Promise.resolve([]));
  /** An account's money going through the market. What we can't find the time of could have been any time. */
  async function throughMarket(from: string, theirs: Payment[]): Promise<Payment[]> {
    const { paid } = await lookUp(from);
    return Promise.all(
      paid.map(async ({ to, amount, into }) => {
        const ledger = paidIn(theirs, net.market, into);
        if (ledger === undefined) return { from, to, amount, ledger: Infinity, landed: 0, order: true };
        // The market's next payment to them is the soonest it can have got there.
        const next = (await paidOut()).reduce((soonest, p) => (p.to === to && p.ledger >= ledger ? Math.min(soonest, p.ledger) : soonest), Infinity);
        return { from, to, amount, ledger, landed: next === Infinity ? ledger : next, order: true };
      }),
    );
  }
  let edge = [seller];
  const seen = new Set(edge);
  for (let step = 0; step < KEPT_DEPTH && edge.length; step++) {
    const found = await record.out(edge);
    const market = await Promise.all(edge.map((from) => throughMarket(from, found.filter((x) => x.from === from))));
    found.push(...market.flat());
    payments.push(...found);
    edge = [...new Set(found.map((x) => x.to))].filter((a) => !seen.has(a) && !skip.has(a));
    for (const a of edge) seen.add(a);
  }
  const check = (ordered?: Map<string, number>) =>
    follow(seller, buyers, payments, skip, KEPT_DEPTH, { price: p.terms.price, ordered });
  // Only the ones it might flag need their orders' times looked up.
  const maybe = check().map((f) => f.buyer);
  const theirs = maybe.length ? await record.out(maybe) : [];
  const ordered = new Map<string, number>();
  await Promise.all(
    maybe.map(async (buyer) => {
      const ledger = paidIn(theirs.filter((x) => x.from === buyer), net.market, (await lookUp(buyer)).ordered);
      if (ledger !== undefined) ordered.set(buyer, ledger);
    }),
  );
  const timeless = payments.some((x) => x.ledger === Infinity);
  const flagged = check(ordered).map((f) => (ordered.has(f.buyer) && !(f.byOrder && timeless) ? f : { ...f, unsure: true }));
  const later = reachedLater(seller, buyers, payments, skip, KEPT_DEPTH, p.terms.price, flagged);
  return {
    flagged,
    ...(later && { later }),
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
