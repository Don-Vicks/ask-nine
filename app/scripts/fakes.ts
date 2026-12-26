// Plays a seller ordering from themselves, then follows the money to catch it.
//
//   npm run fakes
//
// The seller pays two new accounts directly and a third through an account in
// between. All three order. The same check the app shows buyers (lib/trail.ts)
// then reads the network's payments and flags those three places, and only those.
import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { newBrowserKey } from "../lib/account.ts";
import { Chain, type Network } from "../lib/chain.ts";
import { EXAMPLE } from "../lib/example.ts";
import { DOLLAR, dollars, Market, type Preorder } from "../lib/market.ts";
import { traceSeller } from "../lib/trail.ts";

const network: Network = JSON.parse(readFileSync(new URL("../lib/network.json", import.meta.url), "utf8"));
const market = new Market(new Chain(network, Keypair.random().secret()));
const now = () => Math.floor(Date.now() / 1000);
const start = now();
const say = (s: string) => console.log(`${String(now() - start).padStart(4)}s  ${s}`);
const tx = (hash: string) => `${network.txPage}${hash}`;
const price = 50n * DOLLAR;

const seller = await market.chain.openAccount(newBrowserKey());
await market.money(seller.address, 200n * DOLLAR);
const { id, hash } = await market.create(seller, {
  ...EXAMPLE,
  price,
  upfront: 15n * DOLLAR,
  bond: 0n,
  places: 20,
  minimum: 20,
  // Long enough that the warning is still up when someone follows a link to it weeks later.
  order_by: BigInt(now() + 60 * 86400),
  deliver_by: BigInt(now() + 75 * 86400),
  grace: 86400n,
  answer_secs: 86400n,
});
say(`preorder ${id} is open  ${tx(hash)}`);

const look = async () => (await market.preorder(id)) as Preorder;
await market.fill(await look(), 3);
say("3 test buyers ordered with money the shop never sent");

const open = () => market.chain.openAccount(newBrowserKey());
const [fake1, fake2, middle, fake3] = [await open(), await open(), await open(), await open()];
say(`the seller pays two new accounts ${dollars(price)} each  ${tx((await market.pay(seller, fake1.address, price)).hash)}`);
await market.pay(seller, fake2.address, price);
await market.pay(seller, middle.address, price);
say(`and a third through an account in between  ${tx((await market.pay(middle, fake3.address, price)).hash)}`);
const places: number[] = [];
for (const fake of [fake1, fake2, fake3]) places.push((await market.order(id, fake, price)).place);
say(`the three fakes ordered: places ${places.join(", ")}`);
await market.fill(await look(), 9);
say("3 more test buyers ordered with money of their own");

const p = await look();
const buyers = new Map<string, number>();
for (let n = 1; n <= p.orders; n++) {
  const place = await market.place(id, n);
  if (place) buyers.set(place.buyer, n);
}
const trail = await traceSeller(
  { url: network.rpc, token: network.token },
  seller.address,
  buyers,
  new Set([network.market, network.practice]),
  { market: network.market, price },
);
say(`the check flags ${trail.flagged.length} of ${trail.buyers} orders:`);
for (const f of trail.flagged) say(`  place ${f.place}${f.via ? `, through ${f.via.slice(0, 6)}…` : ", paid directly"}`);
const caught = trail.flagged.map((f) => f.place).sort((a, b) => a - b);
if (caught.join() !== [...places].sort((a, b) => a - b).join()) throw new Error("The check didn't flag exactly the fakes!");
say(`it caught exactly the fakes. See it as a buyer: https://asknine.vercel.app/p/${id}`);
