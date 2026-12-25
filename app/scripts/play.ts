// Plays a whole preorder on the test network, start to finish.
//
//   npm run play          everyone's came, so the seller is paid
//   npm run play none     nobody's came, so buyers are refunded
//   npm run play split    the first nine are split, so 12 more are asked
//
// On testnet, where the live site is. Add futurenet at the end to play it there.
import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { newBrowserKey } from "../lib/account.ts";
import { Chain, type Network } from "../lib/chain.ts";
import { EXAMPLE } from "../lib/example.ts";
import { DOLLAR, dollars, Market, type Preorder } from "../lib/market.ts";
import { drawSeed, pick } from "../lib/rules.ts";

const story = process.argv[2] ?? "all";
const file = process.argv[3] === "futurenet" ? "../lib/network.futurenet.json" : "../lib/network.json";
const network: Network = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const market = new Market(new Chain(network, Keypair.random().secret()));
const now = () => Math.floor(Date.now() / 1000);
const start = now();
const say = (s: string) => console.log(`${String(now() - start).padStart(4)}s  ${s}`);
const tx = (hash: string) => `${network.txPage}${hash}`;

const seller = await market.chain.openAccount(newBrowserKey());
const buyer = await market.chain.openAccount(newBrowserKey());
await market.money(buyer.address);
say(`seller and buyer have accounts. The buyer has ${dollars(await market.balance(buyer.address))}`);

const places = story === "split" ? 40 : 20;
const bond = 15n * DOLLAR;
await market.money(seller.address, bond * BigInt(places));
const { id, hash } = await market.create(seller, {
  ...EXAMPLE,
  price: 50n * DOLLAR,
  upfront: 15n * DOLLAR,
  bond,
  places,
  minimum: 20,
  order_by: BigInt(now() + 3600),
  deliver_by: BigInt(now() + 7200),
  grace: 3600n,
  answer_secs: 60n,
});
say(`preorder ${id} is open, with a ${dollars(bond)} bond for each place  ${tx(hash)}`);
const paid = await market.order(id, buyer, 50n * DOLLAR);
say(`the buyer is number ${paid.place}  ${tx(paid.hash)}`);
const [bought] = await market.orders(buyer.address);
const [selling] = await market.sales(seller.address);
if (bought !== id || selling !== id) throw new Error("It isn't in their lists!");

const look = async () => (await market.preorder(id)) as Preorder;
let p = await look();
while (p.orders < places) {
  await market.fill(p);
  p = await look();
}
say(`all ${places} sold. The seller has ${dollars(await market.balance(seller.address))}`);
say(`delivered  ${tx((await market.delivered(id, seller)).hash)}`);

let before: number[] = [];
for (p = await look(); p.status !== "Paid" && p.status !== "Refunded"; p = await look()) {
  const did = await market.moveOn(p, now());
  if (did) say(did);
  if (did === "drew") {
    p = await look();
    const batch = (await market.batch(id, p.batches))!;
    const seed = drawSeed(network.market, id, p.batches - 1, batch.randomness);
    const mine = pick(seed, p.orders, before, batch.places.length);
    if (`${mine}` !== `${batch.places}`) throw new Error("The draw doesn't match!");
    before = p.asked;
    say(`asked ${batch.places.join(", ")}. Worked out again here: the same`);
    const share = { all: 1, none: 0 }[story] ?? (p.split ? 0.8 : 0.55);
    const came = share > 0;
    const mineAsked = batch.places.includes(paid.place);
    if (mineAsked) await market.reply(p, buyer, paid.place, came);
    await market.practiceReplies(p, share, [buyer.address]);
    say("everyone answered, sealed");
  }
  await new Promise((r) => setTimeout(r, 3000));
}
say(`${p.yes} yes, ${p.no} no: ${p.status}`);
if (p.status === "Refunded") while (await market.refundNext(p)) say("sent refunds");
say(`seller ${dollars(await market.balance(seller.address))}, buyer ${dollars(await market.balance(buyer.address))}, still locked ${dollars(await market.balance(network.market))}`);
