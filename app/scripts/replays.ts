// Reads finished preorders back from Stellar and writes lib/replays.json, for the
// "watch one" page: the money, who was picked, what they said, and the transaction for each step.
//
//   npm run replays 231
//
// It adds to the ones already there. The network only keeps these records for about 7 days,
// so run it soon after playing one.
import { readFileSync, writeFileSync } from "node:fs";
import { Address, Keypair, scValToNative, xdr } from "@stellar/stellar-sdk";
import { Chain, type Network } from "../lib/chain.ts";
import { DOLLAR, Market } from "../lib/market.ts";

const network: Network = JSON.parse(readFileSync(new URL("../lib/network.json", import.meta.url), "utf8"));
type Page = { events: { topic: string[]; value: string; txHash: string }[]; cursor: string; latestLedger: number };

async function ask<T>(method: string, params?: object): Promise<T> {
  const res = await fetch(network.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const { result, error } = await res.json();
  if (error) throw new Error(error.message);
  return result;
}
const native = (x: string) => scValToNative(xdr.ScVal.fromXDR(x, "base64"));

const ids = process.argv.slice(2);
const { oldestLedger } = await ask<{ oldestLedger: number }>("getHealth");
const coded = (v: xdr.ScVal) => v.toXDR("base64");
const filters = [
  ...ids.map((id) => ({
    type: "contract",
    contractIds: [network.market],
    topics: [["*", coded(xdr.ScVal.scvU64(xdr.Uint64.fromString(id)))]],
  })),
  // Money leaving the contract, to find the refunds.
  {
    type: "contract",
    contractIds: [network.token],
    topics: [[coded(xdr.ScVal.scvSymbol("transfer")), coded(new Address(network.market).toScVal()), "**"]],
  },
];

type Group = { places: number[]; set: string; draw: string; sealed: string; opened: string; yes: number[]; /** Who never answered. */ silent: number[] };
/** `price`, `upfront` and `bond` are in dollars, for one order. */
type Replay = { id: string; price: number; upfront: number; bond: number; created: string; orders: number; paid: boolean; goesAhead: string; delivered: string; groups: Group[]; settled: string; refunded?: string };
const buyers = new Map<string, string>();
const market = new Market(new Chain(network, Keypair.random().secret()));
const inDollars = (amount: bigint) => Number(amount) / Number(DOLLAR);
const found = new Map<string, Replay>();
for (const id of ids) {
  const p = await market.preorder(BigInt(id));
  if (!p) throw new Error(`There's no preorder ${id}.`);
  const { price, upfront, bond } = p.terms;
  found.set(id, { id, price: inDollars(price), upfront: inDollars(upfront), bond: inDollars(bond), created: "", orders: 0, paid: false, goesAhead: "", delivered: "", groups: [], settled: "" });
}

let cursor = "";
const sets = new Map<string, string>();
/** A cursor starts with the ledger it's at, in its top 32 bits. */
const ledgerOf = (at: string) => Number(BigInt(at.split("-")[0]) >> 32n);
for (let latest = Infinity; !cursor || ledgerOf(cursor) < latest; ) {
  const page = await ask<Page>("getEvents", {
    ...(cursor ? {} : { startLedger: oldestLedger + 50 }),
    filters,
    pagination: { limit: 1000, ...(cursor && { cursor }) },
  });
  for (const { topic, value, txHash } of page.events) {
    const [name, id, to] = topic.map(native);
    if (name === "transfer") {
      const r = found.get(buyers.get(to) ?? "");
      if (r?.settled && !r.paid) r.refunded ??= txHash;
      continue;
    }
    const r = found.get(String(id))!;
    const v = native(value);
    const group = r.groups.at(-1)!;
    if (name === "ordered") {
      r.orders++;
      buyers.set(v.buyer, r.id);
    }
    if (name === "created") r.created = txHash;
    if (name === "going_ahead") r.goesAhead = txHash;
    if (name === "draw_set") {
      // The first one is the shop saying "delivered". Later ones ask more buyers.
      r.delivered ||= txHash;
      sets.set(r.id, txHash);
    }
    if (name === "drawn") r.groups.push({ places: v.places.map(Number), set: sets.get(r.id)!, draw: txHash, sealed: "", opened: "", yes: [], silent: v.places.map(Number) });
    if (name === "answered") group.sealed ||= txHash;
    if (name === "answer_opened") group.silent = group.silent.filter((place) => place !== Number(v.place));
    if (name === "answer_opened") {
      group.opened ||= txHash;
      if (v.came) group.yes.push(Number(v.place));
    }
    if (name === "seller_paid") Object.assign(r, { paid: true, settled: txHash });
    if (name === "buyers_refunded") r.settled = txHash;
  }
  latest = page.latestLedger - 1;
  cursor = page.cursor;
}
for (const r of found.values()) {
  if (!r.settled || !r.groups.length || (!r.paid && !r.refunded)) throw new Error(`Preorder ${r.id} isn't finished, or the network has forgotten it.`);
  console.log(`${r.id}: ${r.orders} orders at $${r.price}, $${r.upfront} up front, ${r.bond ? `$${r.bond} bond` : "no bond"}, ${r.groups.map((g) => `${g.yes.length} of ${g.places.length} yes${g.silent.length ? `, ${g.silent.length} silent` : ""}`).join(", then ")}, ${r.paid ? "paid" : "refunded"}`);
}
const at = new URL("../lib/replays.json", import.meta.url);
const before: Replay[] = JSON.parse(readFileSync(at, "utf8"));
const all = [...before.filter(({ id }) => !found.has(id)), ...found.values()];
writeFileSync(at, `${JSON.stringify(all, null, 1)}\n`);
