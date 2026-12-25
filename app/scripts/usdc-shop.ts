// Opens a preorder on testnet that people can order from in the app with Circle's test USDC.
//
//   npm run usdc-shop        under a minute
//
// The shop is made up, and its account is ours. Its key is kept in ~/.ask-nine-shop/usdc-shop.json,
// outside the repo, because saying it's delivered or calling it off needs it. Running this again uses
// the same shop, and only opens another once the last one has stopped taking orders.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { newBrowserKey } from "../lib/account.ts";
import { Chain, type Network, type Person } from "../lib/chain.ts";
import { dates } from "../lib/dates.ts";
import { EXAMPLE } from "../lib/example.ts";
import { DOLLAR, dollars, Market, taking } from "../lib/market.ts";
import { getUsdc } from "../lib/usdc.ts";

const at = new URL("../lib/network.json", import.meta.url);
const network: Network & { usdcPreorder?: string } = JSON.parse(readFileSync(at, "utf8"));
const DAY = 86_400;
const places = 40;
const bond = 15n * DOLLAR;

type Kept = { /** Pays the fees. */ payer: string; shop?: Person };
const file = join(homedir(), ".ask-nine-shop", "usdc-shop.json");
const kept: Kept = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { payer: Keypair.random().secret() };
// Saved before there's any money in it, so a run that stops halfway can be carried on.
const keep = () => writeFileSync(file, `${JSON.stringify(kept, null, 2)}\n`, { mode: 0o600 });
keep();

const market = new Market(new Chain(network, kept.payer));
if (!kept.shop) {
  kept.shop = await market.chain.openAccount(newBrowserKey());
  keep();
}
const { shop } = kept;
console.log(`the shop is ${shop.address}`);

const all = await Promise.all((await market.sales(shop.address)).map((id) => market.preorder(id)));
let id = all.find((p) => p && p.terms.token === network.usdc && taking(p, Date.now() / 1000))?.id;
if (id) {
  console.log(`preorder ${id} is still taking orders, so there's no need for another`);
} else {
  const needed = bond * BigInt(places);
  await getUsdc(market.chain, shop, needed, (step) => console.log(step === "buying" ? `buying ${dollars(needed)} of test USDC for the bond` : "moving it to the shop"));
  const terms = { ...EXAMPLE, price: 50n * DOLLAR, upfront: 15n * DOLLAR, bond, places, minimum: 20, ...dates(14, 42, 3 * DAY) };
  const opened = await market.create(shop, terms, network.usdc);
  id = opened.id;
  console.log(`preorder ${id} is open  ${network.txPage}${opened.hash}`);
}

// The app links to this one.
if (network.usdcPreorder !== String(id)) {
  writeFileSync(at, `${JSON.stringify({ ...network, usdcPreorder: String(id) }, null, 2)}\n`);
  console.log("wrote its number in lib/network.json");
}
