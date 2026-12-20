// Follows the shop's money to see whether it paid for any of its own orders.
//
// A seller can order from themselves with other accounts (README, "Fake buyers").
// Those accounts need money, and the easy place to get it is the seller. So we
// read every payment the seller made in the money the preorder uses, then every
// payment those people made, and flag any buyer the seller's money reached in one
// or two steps.
//
// It only sees what the network still keeps: about the last 7 days of payments.
// Money sent earlier, or passed through an exchange, isn't seen. So a clean
// result means "nothing found", never "no fakes".
import { nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";

export type Payment = { from: string; to: string; amount: bigint; ledger: number };

/** Buyers the seller's money reached, and how. */
export type Trail = {
  /** Places whose buyer got money from the seller, with the step that led there. */
  flagged: { place: number; buyer: string; via: string | null }[];
  /** How many buyers were checked. */
  buyers: number;
  /** Oldest payment the network still had, as a unix time. */
  since: number;
};

/**
 * Who the seller's money reached. `via` is null when the seller paid the buyer
 * directly, or the account in between. Anything in `skip` (the market itself,
 * the practice bank) is never followed, or every refunded buyer would look funded.
 */
export function follow(
  seller: string,
  buyers: Map<string, number>,
  payments: Payment[],
  skip: Set<string>,
): Trail["flagged"] {
  const first = new Set<string>();
  for (const p of payments) if (p.from === seller && !skip.has(p.to) && p.to !== seller) first.add(p.to);
  const reached = new Map<string, string | null>();
  for (const a of first) reached.set(a, null);
  for (const p of payments) {
    if (!first.has(p.from) || skip.has(p.to) || p.to === seller || reached.has(p.to)) continue;
    reached.set(p.to, p.from);
  }
  const flagged: Trail["flagged"] = [];
  for (const [buyer, place] of buyers) {
    if (reached.has(buyer)) flagged.push({ place, buyer, via: reached.get(buyer) ?? null });
  }
  return flagged.sort((a, b) => a.place - b.place);
}

// Reading payments from the network

const STEP = 10_000; // ledgers per request; the server won't scan more at once
const PAGE = 1000;
const MAX_SENDERS = 25; // 5 filters of 5 topic patterns each
const MARGIN = 200; // about 15 minutes of ledgers

type Rpc = { url: string; token: string };

/** The public server turns away bursts, so wait and try again a few times. */
async function rpc<T>(url: string, method: string, params: unknown, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await rpcOnce<T>(url, method, params);
    } catch (e) {
      if (i >= tries || !/processing limit|429|rate/i.test(String(e))) throw e;
      await new Promise((r) => setTimeout(r, 600 * i));
    }
  }
}

async function rpcOnce<T>(url: string, method: string, params: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error || !body.result) throw new Error(body.error?.message ?? `${method} failed`);
  return body.result;
}

const topic = (v: xdr.ScVal) => v.toXDR("base64");
const TRANSFER = topic(nativeToScVal("transfer", { type: "symbol" }));

type Events = {
  events: { ledger: number; topic: string[]; value: string }[];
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
  const groups: string[][] = [];
  for (let i = 0; i < senders.length; i += MAX_SENDERS) groups.push(senders.slice(i, i + MAX_SENDERS));
  const ranges: [number, number][] = [];
  for (let s = oldest; s <= latest; s += STEP) ranges.push([s, Math.min(s + STEP - 1, latest)]);

  const one = async (group: string[], [start, end]: [number, number]) => {
    const patterns = group.map((a) => [TRANSFER, topic(nativeToScVal(a, { type: "address" })), "**"]);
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
        out.push({ from: String(from), to: String(to), amount, ledger: e.ledger });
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
  return { flagged: follow(seller, buyers, [...out, ...next], skip), buyers: buyers.size, since };
}
