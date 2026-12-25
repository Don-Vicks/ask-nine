// Follows the shop's money to see whether it paid for any of its own orders.
//
// A seller can order from themselves with other accounts (README, "Fake buyers").
// Those accounts need money, and the easy place to get it is the seller. So we
// read every payment the seller made in the money the preorder uses, then every
// payment those people made, and so on, and flag any buyer the seller's money reached.
//
// In the browser it only sees what the network still keeps: about the last 7 days
// of payments, two steps out. A site with a database keeps every payment itself
// from the day it started (lib/server/payments.ts), and follows three steps.
// Money passed through an exchange isn't seen either way. So a clean result
// means "nothing found", never "no fakes".
import { nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";

/** `order` marks money that went through the market: to the seller of a preorder that went ahead, or to buyers refunded more than they paid. */
export type Payment = { from: string; to: string; amount: bigint; ledger: number; id?: string; order?: boolean };

/** Buyers the seller's money reached, and how. */
export type Trail = {
  /** Places whose buyer got money from the seller, with the account it last came through. */
  flagged: { place: number; buyer: string; via: string | null; steps: number; byOrder?: boolean }[];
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
 * Who the seller's money reached within `depth` payments. `via` is the account the buyer
 * got it from, or null when that was the seller. Anything in `skip` (the market itself,
 * the practice bank) is never followed, or every refunded buyer would look funded.
 */
export function follow(
  seller: string,
  buyers: Map<string, number>,
  payments: Payment[],
  skip: Set<string>,
  depth = BROWSER_DEPTH,
): Trail["flagged"] {
  const out = new Map<string, Payment[]>();
  for (const p of payments) out.set(p.from, [...(out.get(p.from) ?? []), p]);
  // First time each account is reached, and who it came from.
  const reached = new Map<string, { from: string; steps: number; byOrder: boolean }>();
  let edge = [seller];
  for (let steps = 1; steps <= depth && edge.length; steps++) {
    const next: string[] = [];
    for (const from of edge) {
      for (const p of out.get(from) ?? []) {
        if (skip.has(p.to) || p.to === seller || reached.has(p.to)) continue;
        reached.set(p.to, { from, steps, byOrder: !!p.order || !!reached.get(from)?.byOrder });
        next.push(p.to);
      }
    }
    edge = next;
  }
  const flagged: Trail["flagged"] = [];
  for (const [buyer, place] of buyers) {
    const r = reached.get(buyer);
    if (r) {
      const found = { place, buyer, via: r.from === seller ? null : r.from, steps: r.steps };
      flagged.push(r.byOrder ? { ...found, byOrder: true } : found);
    }
  }
  return flagged.sort((a, b) => a.place - b.place);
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
 */
export async function traceSeller(
  net: Rpc,
  seller: string,
  buyers: Map<string, number>,
  skip: Set<string>,
): Promise<Trail> {
  const { oldest, latest } = await window(net.url);
  const out = await paymentsFrom(net, [seller], oldest, latest);
  const first = [...new Set(out.map((p) => p.to))].filter((a) => !skip.has(a) && a !== seller);
  const next = first.length ? await paymentsFrom(net, first, oldest, latest) : [];
  const since = Math.floor(Date.now() / 1000) - (latest - oldest) * SECONDS_PER_LEDGER;
  return { flagged: follow(seller, buyers, [...out, ...next], skip), buyers: buyers.size, since, depth: BROWSER_DEPTH };
}
