// Checks what the README says against what's on Stellar: that the live contract's hash is
// the one saved in this repo, that every transaction the docs link went through, and how
// the examples ended. It doesn't build the contract: AGENTS.md has the command that
// builds it and gives the same hash. It only reads, so it needs no account and pays nothing.
//
//   npm run check               all of it, on testnet
//   npm run check testnet 5     any preorder on the live site
//   npm run check testnet 215   one paid in Circle's test USDC, from `npm run dollars`
//   npm run check futurenet 5   one on our spare network
import { readdirSync, readFileSync } from "node:fs";
import { Contract, Keypair } from "@stellar/stellar-sdk";
import { toHex } from "../lib/bytes.ts";
import { Chain, type Network } from "../lib/chain.ts";
import { checkAll } from "../lib/check.ts";
import { Market } from "../lib/market.ts";

const HORIZON = "https://horizon-testnet.stellar.org/transactions/";

const [where = "testnet", ...asked] = process.argv.slice(2);
const file = { testnet: "../lib/network.json", futurenet: "../lib/network.futurenet.json" }[where];
if (!file) throw new Error(`Say testnet or futurenet, not ${where}.`);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const network: Network = JSON.parse(read(file));
const market = new Market(new Chain(network, Keypair.random().secret()));
console.log(`Contract ${network.contractPage}${network.market}`);

/** Whether a transaction worked, or null if Stellar's record wouldn't say after a few tries. */
async function wentThrough(hash: string): Promise<boolean | null> {
  for (let wait = 1; wait <= 16; wait *= 2) {
    try {
      const res = await fetch(HORIZON + hash, { signal: AbortSignal.timeout(15_000) });
      if (res.ok) return (await res.json()).successful;
      if (res.status === 404) return false;
    } catch {
      // The connection dropped. Ask again.
    }
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  return null;
}

let wrong = 0;
const tell = (ok: boolean, what: string) => {
  if (!ok) wrong++;
  console.log(`  ${ok ? "ok " : "NO "} ${what}`);
};

const { entries } = await market.chain.server.getLedgerEntries(new Contract(network.market).getFootprint());
const code = entries[0]?.val.contractData().val().instance().executable().wasmHash();
tell(!!code && toHex(new Uint8Array(code)) === network.marketCode, `the live contract's hash is the one saved in this repo: ${network.marketCode}`);

if (!asked.length && where === "testnet") {
  const docs = ["../../README.md", "../../evidence/README.md", ...readdirSync(new URL("../../docs/", import.meta.url)).filter((f) => f.endsWith(".md")).map((f) => `../../docs/${f}`)];
  const linked = [...new Set(docs.flatMap((d) => [...read(d).matchAll(/testnet\/tx\/([0-9a-f]{64})/g)].map((m) => m[1])))];
  const [failed, unread]: string[][] = [[], []];
  const left = [...linked];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let hash = left.pop(); hash; hash = left.pop()) {
        const went = await wentThrough(hash);
        if (went === null) unread.push(hash);
        else if (!went) failed.push(hash);
      }
    }),
  );
  tell(!failed.length && !unread.length, `${linked.length - failed.length - unread.length} of the ${linked.length} transactions linked in the docs went through${failed.map((h) => `\n      not ${h}`).join("")}${unread.length ? `\n      Stellar's record didn't answer about ${unread.length}. Try again in a minute` : ""}`);
}

const examples: { id: string }[] = JSON.parse(read("../lib/examples.json"));
for (const id of (asked.length ? asked : [...examples.map((e) => e.id), ...(where === "testnet" ? ["215"] : [])]).map(BigInt)) {
  const p = await market.preorder(id);
  if (!p) throw new Error(`There's no preorder ${id}.`);
  console.log(`Preorder ${id}: ${p.terms.item}, ${p.orders} orders, ${p.yes} yes, ${p.no} no: ${p.status}${p.terms.token === network.usdc ? ", in Circle's test USDC" : ""}`);
  const groups = await checkAll(market, p);
  for (const g of groups) {
    tell(g.randomReal, `group ${g.group} used drand's own number for round ${g.round}`);
    tell(g.pickSame, `that number picks the same buyers: ${g.places.join(", ")}`);
    if (g.answersSame !== null) tell(g.answersSame, `their sealed answers open to ${g.yes} yes, ${g.no} no, ${g.silent} silent`);
  }
  if (p.status !== "Paid" && p.status !== "Refunded") continue;
  const [yes, no] = [groups.reduce((n, g) => n + g.yes, 0), groups.reduce((n, g) => n + g.no, 0)];
  tell(yes === p.yes && no === p.no, "the answers add up to the count on record");
}
if (wrong) throw new Error(`${wrong} didn't match!`);
console.log("Everything matches.");
