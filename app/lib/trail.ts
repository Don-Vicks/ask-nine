// Follows the shop's money to see whether it paid for any of its own orders.
//
// A seller can order from themselves with other accounts (README, "Fake buyers").
// Those accounts need money, and the easy place to get it is the seller. So we
// read every payment the seller made in the money the preorder uses, then every
// payment those people made, and so on, and flag any buyer the seller's money reached
// in time to pay for the order.
//
// Money only counts if it left each account after the seller's money got there, and got
// to the buyer before they ordered. All of it is added up, however it was split, and it
// has to come to a tenth of the price. When we can't tell, it counts.
//
// In the browser it only sees what the network still keeps: about the last 7 days
// of payments, two steps out. A site with a database keeps every payment itself
// from the day it started (lib/server/payments.ts), and follows three steps.
// Money passed through an exchange isn't seen either way. So a clean result
// means "nothing found", never "no fakes".
import { nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";

/** `order` marks money that went through the market: to the seller of a preorder that went ahead, or to buyers refunded more than they paid. */
export type Payment = {
  from: string;
  to: string;
  amount: bigint;
  /** When it left. */
  ledger: number;
  /** When it arrived, if that was later. Money that goes through the market can wait there. */
  landed?: number;
  id?: string;
  order?: boolean;
};

/** Buyers the seller's money reached, and how. */
export type Trail = {
  /** Places whose buyer got money from the seller, with the account most of it last came through. */
  flagged: {
    place: number;
    buyer: string;
    via: string | null;
    steps: number;
    byOrder?: boolean;
    /** We couldn't tell when they ordered, or when the money got to them, so it may have come after. */
    unsure?: boolean;
  }[];
  /** How many more it reached some other way, such as after they'd ordered. It didn't pay for their orders, but it could have paid them back. */
  later?: number;
  /** How many buyers were checked. */
  buyers: number;
  /** Oldest payment looked at, as a unix time. */
  since: number;
  /** Steps followed from the seller. */
  depth: number;
  /** Whether this came from the site's own record of payments, not the network's last 7 days. */
  kept?: boolean;
  /** The record hadn't caught up with the newest payments when this was worked out. */
  behind?: boolean;
  /** Some of it couldn't be read, or there was too much, so there may be more to find. Only good until it's asked again. */
  partial?: boolean;
  /** Some of it reached an exchange, or an account just as busy, and wasn't followed past there. */
  stopped?: boolean;
};

/**
 * A warning stays until a check that's at least as good clears it. One that couldn't look at
 * everything, or only looked from the browser, hasn't shown the earlier one was wrong.
 */
export function keepWarnings(before: Trail | undefined, now: Trail): Trail {
  if (!before?.flagged.length || (!now.partial && (now.kept || !before.kept))) return now;
  const again = new Set(now.flagged.map((f) => f.place));
  const kept = before.flagged.filter((f) => !again.has(f.place));
  if (!kept.length) return now;
  return { ...now, flagged: [...now.flagged, ...kept].sort((a, b) => a.place - b.place), partial: true };
}

/** How far the browser follows on its own. The site's record goes further, see lib/server/payments.ts. */
export const BROWSER_DEPTH = 2;
export const KEPT_DEPTH = 3;

/**
 * The seller's money has to come to at least the price divided by this. Less doesn't pay for an order:
 * the rest came from somewhere else, and whoever paid nine tenths could have paid it all.
 */
export const SHARE = 10n;

/** What a buyer's order cost, and the ledger each buyer paid for theirs in. One we don't know is left out. */
export type Bought = { price?: bigint; ordered?: Map<string, number> };

/** Some of the seller's money, arriving at an account. */
type Got = { ledger: number; amount: bigint; from: string; byOrder: boolean };

/** Adds to a list that may not have been started. */
const add = <T>(lists: Map<string, T[]>, key: string, one: T) => {
  const list = lists.get(key);
  if (list) list.push(one);
  else lists.set(key, [one]);
};

/**
 * Whose orders the seller's money could have paid for, within `depth` payments. `via` is the account
 * most of it came from, or null when that was the seller. Anything in `skip` (the market itself,
 * the practice bank) is never followed, or every refunded buyer would look funded.
 *
 * An account can have other money too, and nobody can say which of it was spent. So whatever it pays
 * someone counts as the seller's, up to all it had been given of that by then, and each person it
 * paid is looked at as if they got it first. That way spending some elsewhere doesn't hide a fake.
 */
export function follow(
  seller: string,
  buyers: Map<string, number>,
  payments: Payment[],
  skip: Set<string>,
  depth = BROWSER_DEPTH,
  { price = 0n, ordered = new Map() }: Bought = {},
): Trail["flagged"] {
  const out = new Map<string, Payment[]>();
  for (const p of payments) if (p.to !== seller && p.to !== p.from && !skip.has(p.to)) add(out, p.from, p);
  for (const paid of out.values()) paid.sort((a, b) => (a.ledger === b.ledger ? 0 : a.ledger - b.ledger));

  /** Passes the seller's money on one more step from everyone who's had some. */
  const pass = (got: Map<string, Got[]>) => {
    const next = new Map<string, Got[]>();
    for (const from of [seller, ...got.keys()]) {
      const had = got.get(from) ?? [];
      const sent = new Map<string, bigint>();
      let [i, held, byOrder] = [0, 0n, from !== seller];
      for (const p of out.get(from) ?? []) {
        for (; i < had.length && had[i].ledger <= p.ledger; i++) {
          held += had[i].amount;
          byOrder &&= had[i].byOrder;
        }
        const before = sent.get(p.to) ?? 0n;
        const left = held - before;
        const amount = from === seller || p.amount < left ? p.amount : left;
        if (amount <= 0n) continue;
        sent.set(p.to, before + amount);
        add(next, p.to, { ledger: p.landed ?? p.ledger, amount, from, byOrder: byOrder || !!p.order });
      }
    }
    for (const all of next.values()) all.sort((a, b) => a.ledger - b.ledger);
    return next;
  };

  const flagged = new Map<string, Trail["flagged"][number]>();
  let got = new Map<string, Got[]>();
  for (let steps = 1; steps <= depth; steps++) {
    got = pass(got);
    for (const [buyer, place] of buyers) {
      const inTime = (got.get(buyer) ?? []).filter((g) => g.ledger <= (ordered.get(buyer) ?? Infinity));
      if (flagged.has(buyer) || !inTime.length || total(inTime) * SHARE < price) continue;
      const most = mostFrom(inTime);
      const found = { place, buyer, via: most.from === seller ? null : most.from, steps };
      flagged.set(buyer, most.byOrder ? { ...found, byOrder: true } : found);
    }
  }
  return [...flagged.values()].sort((a, b) => a.place - b.place);
}

/** How many others the seller's money reached at any time, in any order. A refund looks the same as paying someone back. */
export function reachedLater(
  seller: string,
  buyers: Map<string, number>,
  payments: Payment[],
  skip: Set<string>,
  depth: number,
  price: bigint,
  flagged: Trail["flagged"],
) {
  const already = new Set(flagged.map((f) => f.buyer));
  const anytime = payments.map((p) => ({ ...p, ledger: 0, landed: undefined }));
  return follow(seller, buyers, anytime, skip, depth, { price }).filter((f) => !already.has(f.buyer)).length;
}

const total = (got: Got[]) => got.reduce((sum, g) => sum + g.amount, 0n);

/** Something from whoever sent the most of it. */
function mostFrom(got: Got[]): Got {
  const sums = new Map<string, bigint>();
  for (const g of got) sums.set(g.from, (sums.get(g.from) ?? 0n) + g.amount);
  return got.reduce((most, g) => (sums.get(g.from)! > sums.get(most.from)! ? g : most));
}

// Reading payments from the network

const STEP = 10_000; // ledgers per request; the server won't scan more at once
const PAGE = 1000;
const MAX_SENDERS = 25; // 5 filters of 5 topic patterns each
const MARGIN = 200; // about 15 minutes of ledgers

type Rpc = { url: string; token: string };

/** The public server turns away bursts, and sometimes never answers, so wait and try again a few times. */
async function rpc<T>(url: string, method: string, params: unknown, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await rpcOnce<T>(url, method, params);
    } catch (e) {
      if (i >= tries || !/processing limit|429|rate|timeout/i.test(String(e))) throw e;
      await new Promise((r) => setTimeout(r, 600 * i));
    }
  }
}

async function rpcOnce<T>(url: string, method: string, params: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error || !body.result) throw new Error(body.error?.message ?? `${method} failed`);
  return body.result;
}

const topic = (v: xdr.ScVal) => v.toXDR("base64");
const TRANSFER = topic(nativeToScVal("transfer", { type: "symbol" }));

type Events = {
  events: { id: string; ledger: number; topic: string[]; value: string }[];
  cursor: string;
  oldestLedger: number;
  latestLedger: number;
};

/** The range of ledgers the network still has events for. */
export async function window(url: string) {
  const probe = await rpc<Events>(url, "getEvents", {
    startLedger: 1,
    filters: [],
    pagination: { limit: 1 },
  }).catch((e: Error) => e);
  // The server answers an out-of-range start with the range it has.
  const m = probe instanceof Error ? /(\d+)\s*-\s*(\d+)/.exec(probe.message) : null;
  // The oldest ledger moves on while we read, so start a little later than it.
  if (m) return { oldest: Number(m[1]) + MARGIN, latest: Number(m[2]) };
  if (probe instanceof Error) throw probe;
  return { oldest: probe.oldestLedger + MARGIN, latest: probe.latestLedger };
}

/** About when a ledger closed, as a unix time. Never later than it was, so long as ledgers take under 6 seconds. */
export async function timeAt(url: string, ledger: number) {
  const { latestLedger, latestLedgerCloseTime } = await rpc<{ latestLedger: number; latestLedgerCloseTime: string }>(url, "getHealth", undefined);
  return Number(latestLedgerCloseTime) - Math.max(0, latestLedger - ledger) * 6;
}

/** Every payment out of `senders` in the money at `token`, between two ledgers. */
export async function paymentsFrom(
  { url, token }: Rpc,
  senders: string[],
  oldest: number,
  latest: number,
): Promise<Payment[]> {
  // No senders means every payment in that money.
  const groups: string[][] = senders.length ? [] : [[]];
  for (let i = 0; i < senders.length; i += MAX_SENDERS) groups.push(senders.slice(i, i + MAX_SENDERS));
  const ranges: [number, number][] = [];
  for (let s = oldest; s <= latest; s += STEP) ranges.push([s, Math.min(s + STEP - 1, latest)]);

  const one = async (group: string[], [start, end]: [number, number]) => {
    const patterns = group.length
      ? group.map((a) => [TRANSFER, topic(nativeToScVal(a, { type: "address" })), "**"])
      : [[TRANSFER, "*", "**"]];
    const filters = [];
    for (let i = 0; i < patterns.length; i += 5) {
      filters.push({ type: "contract", contractIds: [token], topics: patterns.slice(i, i + 5) });
    }
    const out: Payment[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page: Events = await rpc(
        url,
        "getEvents",
        cursor
          ? { filters, pagination: { limit: PAGE, cursor } }
          : { startLedger: start, endLedger: end + 1, filters, pagination: { limit: PAGE } },
      );
      for (const e of page.events) {
        const [, from, to] = e.topic.map((t) => scValToNative(xdr.ScVal.fromXDR(t, "base64")));
        const value = scValToNative(xdr.ScVal.fromXDR(e.value, "base64"));
        const amount = typeof value === "bigint" ? value : BigInt(value?.amount ?? 0);
        out.push({ from: String(from), to: String(to), amount, ledger: e.ledger, id: e.id });
      }
      if (page.events.length < PAGE) return out;
      cursor = page.cursor;
    }
  };

  // Three at a time: faster than one by one, and gentle enough for the public server.
  const jobs = groups.flatMap((g) => ranges.map((r) => () => one(g, r)));
  const out: Payment[] = [];
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) out.push(...(await job()));
  };
  await Promise.all([worker(), worker(), worker()]);
  return out;
}

/** Ledgers close about every 5 seconds. */
const SECONDS_PER_LEDGER = 5;

/**
 * Follows the seller's money for one preorder. `buyers` maps each buyer to their
 * place. Reads the seller's payments, then the payments of everyone they paid.
 * Anyone that finds is only flagged if the money came before they paid the market.
 */
export async function traceSeller(
  net: Rpc,
  seller: string,
  buyers: Map<string, number>,
  skip: Set<string>,
  { market, price }: { market: string; price: bigint },
): Promise<Trail> {
  const { oldest, latest } = await window(net.url);
  const out = await paymentsFrom(net, [seller], oldest, latest);
  const first = [...new Set(out.map((p) => p.to))].filter((a) => !skip.has(a) && a !== seller);
  const next = first.length ? await paymentsFrom(net, first, oldest, latest) : [];
  const since = Math.floor(Date.now() / 1000) - (latest - oldest) * SECONDS_PER_LEDGER;
  const check = (ordered?: Map<string, number>) =>
    follow(seller, buyers, [...out, ...next], skip, BROWSER_DEPTH, { price, ordered });
  const maybe = check().map((f) => f.buyer);
  // The newest payment of that size. If they've bought something else since at the same price it's
  // too late a time, which can only flag more. The site's own check can tell those apart.
  const ordered = new Map<string, number>();
  for (const p of maybe.length ? await paymentsFrom(net, maybe, oldest, latest) : []) {
    if (p.to === market && p.amount === price) ordered.set(p.from, Math.max(p.ledger, ordered.get(p.from) ?? 0));
  }
  const flagged = check(ordered).map((f) => (ordered.has(f.buyer) ? f : { ...f, unsure: true }));
  const later = reachedLater(seller, buyers, [...out, ...next], skip, BROWSER_DEPTH, price, flagged);
  return { flagged, ...(later && { later }), buyers: buyers.size, since, depth: BROWSER_DEPTH };
}
