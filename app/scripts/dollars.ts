// Plays a whole preorder on testnet in a dollar we didn't make: Circle's test USDC.
//
//   npm run dollars        about 7 minutes
//
// The shop and all 20 buyers are throwaway accounts of ours, not real people. Each one
// gets free test XLM and buys its own USDC with it on Stellar's testnet exchange.
// The preorder contract is the one the live site uses, and nothing in it changes.
import { readFileSync } from "node:fs";
import { Asset, type FeeBumpTransaction, Keypair, nativeToScVal, Operation, rpc, TransactionBuilder } from "@stellar/stellar-sdk";
import { newBrowserKey } from "../lib/account.ts";
import { Chain, type Network, type Person, steady } from "../lib/chain.ts";
import { checkAll } from "../lib/check.ts";
import { EXAMPLE } from "../lib/example.ts";
import { DOLLAR, dollars, Market, type Preorder } from "../lib/market.ts";

/** From Circle's own list: https://developers.circle.com/stablecoins/usdc-contract-addresses */
const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
const HORIZON = "https://horizon-testnet.stellar.org";

const saved: Network = JSON.parse(readFileSync(new URL("../lib/network.json", import.meta.url), "utf8"));
// The app only signs payments in the token named here, so this run names USDC.
const network: Network = { ...saved, token: USDC.contractId(saved.passphrase) };
const now = () => Math.floor(Date.now() / 1000);
const start = now();
const say = (s: string) => console.log(`${String(now() - start).padStart(4)}s  ${s}`);
const tx = (hash: string) => `${network.txPage}${hash}`;
const must = (ok: boolean, what: string) => {
  if (!ok) throw new Error(`This isn't right: ${what}`);
  say(`ok: ${what}`);
};

const price = 50n * DOLLAR;
const upfront = 15n * DOLLAR;
const bond = 15n * DOLLAR;
const places = 20;

type Player = { at: Market; payer: Keypair; account: Person };

/** A new account with this much USDC. It buys it itself, from whoever is selling on the exchange. */
async function player(amount: bigint): Promise<Player> {
  // Lives in memory only, and is gone when this ends.
  const payer = Keypair.random();
  const at = new Market(new Chain(network, payer.secret()));
  // This also gets the payer its free test XLM.
  const account = await at.chain.openAccount(newBrowserKey());
  await buy(at.chain, payer, amount);
  // The payer is an ordinary account, so it needs a trustline. The one that orders is a contract, and doesn't.
  await at.chain.send(network.token, "transfer", [payer.publicKey(), account.address, amount].map(toScVal));
  return { at, payer, account };
}

const toScVal = (v: string | bigint) => nativeToScVal(v, { type: typeof v === "bigint" ? "i128" : "address" });

async function buy({ server }: Chain, payer: Keypair, amount: bigint) {
  const me = payer.publicKey();
  const destAmount = `${amount / DOLLAR}`;
  const order = new TransactionBuilder(await steady(() => server.getAccount(me)), {
    fee: "100000",
    networkPassphrase: network.passphrase,
  })
    .addOperation(Operation.changeTrust({ asset: USDC }))
    // Test XLM is free, so any price will do.
    .addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: "9000", destination: me, destAsset: USDC, destAmount }))
    .setTimeout(60)
    .build();
  order.sign(payer);
  const sent = await steady(() => server.sendTransaction(order));
  const done = await steady(() => server.pollTransaction(sent.hash, { attempts: 75, sleepStrategy: () => 1000 }));
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`Couldn't buy USDC: ${sent.status}, ${done.status}`);
}

/** Runs a job for each item, `many` at a time. */
async function each<T>(items: T[], many: number, job: (item: T) => Promise<void>) {
  const left = [...items];
  await Promise.all(Array.from({ length: many }, async () => {
    for (let item = left.shift(); item !== undefined; item = left.shift()) await job(item);
  }));
}

console.log("The shop and every buyer here are throwaway accounts of ours, on the test network.");
const shop = await player(bond * BigInt(places));
const market = shop.at;
must((await market.chain.read<string>(network.token, "name")) === `USDC:${USDC.getIssuer()}`, `${network.token} is Circle's USDC, from ${USDC.getIssuer()}`);
say(`the shop is ${shop.account.address}, with ${dollars(await market.balance(shop.account.address))}`);
const before = await market.balance(network.market);

const { id, hash } = await market.create(shop.account, {
  ...EXAMPLE,
  price,
  upfront,
  bond,
  places,
  minimum: places,
  order_by: BigInt(now() + 3600),
  deliver_by: BigInt(now() + 7200),
  grace: 3600n,
  answer_secs: 120n,
});
say(`preorder ${id} is open: ${dollars(price)} each, ${dollars(upfront)} of it up front, and a ${dollars(bond)} bond for each place  ${tx(hash)}`);

const buyers = new Map<number, Player>();
await each(Array.from({ length: places }, (_, i) => i), 5, async () => {
  const buyer = await player(price);
  const { place, hash } = await buyer.at.order(id, buyer.account, price);
  buyers.set(place, buyer);
  say(`buyer ${place} is ${buyer.account.address}  ${tx(hash)}`);
});

const look = async () => (await market.preorder(id)) as Preorder;
const holds = async () => (await market.balance(network.market)) - before;
must((await holds()) === (price - upfront + bond) * BigInt(places), `the contract holds ${dollars(await holds())} for it: what's locked, and the bond`);
say(`delivered  ${tx((await market.delivered(id, shop.account)).hash)}`);

let p = await look();
for (; p.status !== "Paid" && p.status !== "Refunded"; p = await look()) {
  const did = await market.moveOn(p, now());
  if (did) say(did);
  if (did === "drew") {
    p = await look();
    const asked = (await market.batch(id, p.batches))!.places;
    say(`asked ${asked.join(", ")}`);
    // The first one asked says it never came. Everyone else says it did.
    await each([...asked], asked.length, async (place) => {
      const { at, account } = buyers.get(place)!;
      await at.reply(p, account, place, place !== p.asked[0]);
      say(`buyer ${place} sealed an answer`);
    });
  }
  await new Promise((r) => setTimeout(r, 3000));
}
say(`${p.yes} yes, ${p.no} no: ${p.status}`);

must(p.status === "Paid" && p.yes >= 7, "at least 7 said yes, and the shop is paid");
const has = await market.balance(shop.account.address);
must(has === (price + bond) * BigInt(places), `the shop has ${dollars(has)}: ${places} orders of ${dollars(price)}, and its bond back`);
const spent = await Promise.all([...buyers.values()].map(({ at, account }) => at.balance(account.address)));
must(spent.every((left) => left === 0n), "every buyer paid the full price, and no more");
must((await holds()) === 0n, `the contract holds none of it any more: ${dollars(await market.balance(network.market))} now, ${dollars(before)} before`);
for (const g of await checkAll(market, p)) {
  must(g.randomReal && g.pickSame && !!g.answersSame, `group ${g.group} worked out again: the same buyers, ${g.yes} yes, ${g.no} no`);
}
const took = now() - start;

// Everything these accounts sent, from Stellar's own record. The last few can take a moment to be listed.
await new Promise((r) => setTimeout(r, 6000));
type Row = { hash: string; source_account: string; successful: boolean; fee_charged: string; envelope_xdr: string };
let [count, failed, fees] = [0, 0, 0n];
for (const [name, { payer }] of [["shop", shop] as const, ...[...buyers].sort(([a], [b]) => a - b).map(([n, b]) => [`buyer ${n}`, b] as const)]) {
  const me = payer.publicKey();
  const res = await fetch(`${HORIZON}/accounts/${me}/transactions?limit=200&include_failed=true`);
  if (!res.ok) throw new Error(`Stellar's record didn't answer: ${res.status}`);
  const rows: Row[] = (await res.json())._embedded.records;
  for (const row of rows.filter((r) => r.source_account === me)) {
    count++;
    if (!row.successful) failed++;
    fees += BigInt(row.fee_charged);
    console.log(`${name.padEnd(9)} ${what(row.envelope_xdr).padEnd(16)} ${row.hash}${row.successful ? "" : "  missed"}`);
  }
}
// Two buyers can go for the same place number at once. One misses, pays only the fee, and goes again.
console.log(`${count} transactions, ${failed} of them tries that missed and went again. Fees: ${Number(fees) / 1e7} XLM. It took ${took} seconds.`);

/** What a transaction did, in a word or two. */
function what(envelope: string) {
  const sent = TransactionBuilder.fromXDR(envelope, network.passphrase) as Exclude<ReturnType<typeof TransactionBuilder.fromXDR>, FeeBumpTransaction>;
  const [op] = sent.operations;
  if (op.type === "changeTrust") return "buy USDC";
  if (op.type !== "invokeHostFunction") return op.type;
  if (op.func.switch().name !== "hostFunctionTypeInvokeContract") return "open account";
  return `${op.func.invokeContract().functionName()}`;
}
