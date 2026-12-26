// Plays a whole preorder on testnet with separate accounts. Each buyer has
// its own key, places its own order and seals its own answer.
//
//   npm run crowd          20 buyers. Eight of the nine asked say it came, so the shop is paid
//   npm run crowd none     20 buyers. Nobody's came, so they're all refunded
//   npm run crowd quiet    40 buyers, the size we'd tell a shop to start with. It delivered to
//                          everyone, but only 3 in 10 ever reply, and one of those lies
//   npm run crowd nobond   40 buyers, and the shop put up no bond. Nobody's came, so they all get
//                          back the $35 that was held. The shop keeps the $15 it got from each to start
import { readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { newBrowserKey } from "../lib/account.ts";
import { Chain, type Network } from "../lib/chain.ts";
import { EXAMPLE } from "../lib/example.ts";
import { DOLLAR, dollars, Market, type Preorder } from "../lib/market.ts";

const quiet = process.argv[2] === "quiet";
const noBond = process.argv[2] === "nobond";
const none = process.argv[2] === "none" || noBond;
const size = quiet || noBond ? 40 : 20;
const network: Network = JSON.parse(readFileSync(new URL("../lib/network.json", import.meta.url), "utf8"));
const connect = () => new Market(new Chain(network, Keypair.random().secret()));
const now = () => Math.floor(Date.now() / 1000);
const start = now();
const say = (s: string) => console.log(`${String(now() - start).padStart(4)}s  ${s}`);
const tx = (hash: string) => `${network.txPage}${hash}`;

/** Runs a job for each item, a few at a time. */
async function each<T>(items: T[], job: (item: T) => Promise<void>) {
  const left = [...items];
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let item = left.shift(); item !== undefined; item = left.shift()) await job(item);
  }));
}

const market = connect();
const seller = await market.chain.openAccount(newBrowserKey());
const bond = noBond ? 0n : 15n * DOLLAR;
if (bond) await market.money(seller.address, bond * BigInt(size));

const { id, hash } = await market.create(seller, {
  ...EXAMPLE,
  price: 50n * DOLLAR,
  upfront: 15n * DOLLAR,
  bond,
  places: size,
  minimum: 20,
  order_by: BigInt(now() + 3600),
  deliver_by: BigInt(now() + 7200),
  grace: 3600n,
  answer_secs: 180n,
});
say(`preorder ${id} is open  ${tx(hash)}`);

const buyers = new Map<number, { at: Market; account: typeof seller }>();
await each(Array.from({ length: size }, (_, i) => i), async () => {
  const at = connect();
  const account = await at.chain.openAccount(newBrowserKey());
  await at.money(account.address, 50n * DOLLAR);
  const { place, hash } = await at.order(id, account, 50n * DOLLAR);
  buyers.set(place, { at, account });
  say(`buyer ${place} is ${account.address}  ${tx(hash)}`);
});

// Who'd answer if they were asked. It's settled before anyone is picked, so the script can't help the shop.
const shuffled = [...buyers.keys()].map((n) => ({ n, at: Math.random() })).sort((a, b) => a.at - b.at).map(({ n }) => n);
const replies = new Set(quiet ? shuffled.slice(0, (size * 3) / 10) : shuffled);
const liar = quiet ? shuffled[0] : 0;
if (quiet) say(`${replies.size} of the ${size} will reply if asked: ${[...replies].sort((a, b) => a - b).join(", ")}. Buyer ${liar} will lie`);

const look = async () => (await market.preorder(id)) as Preorder;
say(`delivered  ${tx((await market.delivered(id, seller)).hash)}`);

let p = await look();
for (; p.status !== "Paid" && p.status !== "Refunded"; p = await look()) {
  const did = await market.moveOn(p, now());
  if (did) say(did);
  if (did === "drew") {
    p = await look();
    const asked = (await market.batch(id, p.batches))!.places;
    say(`asked ${asked.join(", ")}`);
    await each(asked.filter((n) => replies.has(n)), async (place) => {
      const { at, account } = buyers.get(place)!;
      const { hash } = await at.reply(p, account, place, !none && place !== (quiet ? liar : asked[0]));
      say(`buyer ${place} sealed an answer  ${tx(hash)}`);
    });
  }
  await new Promise((r) => setTimeout(r, 3000));
}
say(`${p.yes} yes, ${p.no} no: ${p.status}`);
if (p.status === "Refunded") while (await market.refundNext(p)) say("sent refunds");

const has: string[] = [];
await each([...buyers.values()], async ({ at, account }) => void has.push(dollars(await at.balance(account.address))));
say(`the shop has ${dollars(await market.balance(seller.address))}. The buyers have ${has.join(" ")}`);
