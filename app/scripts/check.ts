// Works the README's three testnet examples out again from what's on Stellar.
// It only reads, so it needs no account and pays nothing.
//
//   npm run check             the README's examples, on testnet
//   npm run check live 5      preorder 5 on the live site's network
import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { Chain, type Network } from "../lib/chain.ts";
import { checkAll } from "../lib/check.ts";
import { Market } from "../lib/market.ts";

const [where = "testnet", ...asked] = process.argv.slice(2);
const file = { testnet: "../lib/network.testnet.json", live: "../lib/network.json" }[where];
if (!file) throw new Error(`Say testnet or live, not ${where}.`);
const network: Network = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const market = new Market(new Chain(network, Keypair.random().secret()));
console.log(`Contract ${network.explorer}/contract/${network.market}`);

let wrong = 0;
const tell = (ok: boolean, what: string) => {
  if (!ok) wrong++;
  console.log(`  ${ok ? "ok " : "NO "} ${what}`);
};

for (const id of (asked.length ? asked : ["1", "2", "3"]).map(BigInt)) {
  const p = await market.preorder(id);
  if (!p) throw new Error(`There's no preorder ${id}.`);
  console.log(`Preorder ${id}: ${p.terms.item}, ${p.orders} orders, ${p.yes} yes, ${p.no} no: ${p.status}`);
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
