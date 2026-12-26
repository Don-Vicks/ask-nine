// Opens a preorder on testnet that people can order from in the app with Circle's test USDC.
//
//   npm run usdc-shop                                 a minute or two
//   npm run usdc-shop -- new                          opens another, even if the last still takes orders
//   npm run usdc-shop -- new http://localhost:3000    saves what it's selling through another site
//
// The shop is made up, and its account is ours. Its key is kept in ~/.ask-nine-shop/usdc-shop.json,
// outside the repo, because saying it's delivered or calling it off needs it. Running this again uses
// the same shop, and only opens another once the last one has stopped taking orders. If it stops after
// opening one, run it again without "new": it finds that one, and saves what's missing.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { newBrowserKey } from "../lib/account.ts";
import { Chain, type Network, type Person } from "../lib/chain.ts";
import { dates } from "../lib/dates.ts";
import { EXAMPLE } from "../lib/example.ts";
import { DOLLAR, dollars, Market, taking } from "../lib/market.ts";
import * as site from "../lib/shop.ts";
import { getUsdc } from "../lib/usdc.ts";

const at = new URL("../lib/network.json", import.meta.url);
const network: Network & { usdcPreorder?: string } = JSON.parse(readFileSync(at, "utf8"));
const DAY = 86_400;
/** The contract takes orders for 90 days at most. */
const ORDER_DAYS = 75;
const DELIVER_DAYS = 105;
/** What buyers see about it. It has no photo of its own, so the app shows the example's. */
const LISTING: site.NewListing = {
  description: "This is a test. The shop is made up, and nothing will be sewn or sent. It’s here so you can try ordering with Circle’s test USDC, which is free and worth nothing.",
  sizes: ["S", "M", "L", "XL"],
  guide: "",
  delivery: { included: true, note: "Nothing is sent. This is a test" },
};

const asked = process.argv.slice(2);
const another = asked.includes("new");
const SITE = new URL(asked.find((a) => a !== "new") ?? "https://asknine.vercel.app").origin;
if (!/^https?:/.test(SITE)) throw new Error("Give the site's whole address, starting with https://");
const places = 40;
const bond = 15n * DOLLAR;

type Kept = { /** Pays the fees. */ payer: string; shop?: Person };
const file = join(homedir(), ".ask-nine-shop", "usdc-shop.json");
const kept: Kept = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { payer: Keypair.random().secret() };
// Saved before there's any money in it, so a run that stops halfway can be carried on.
const keep = () => {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify(kept, null, 2)}\n`, { mode: 0o600 });
};
keep();

const market = new Market(new Chain(network, kept.payer));
if (!kept.shop) {
  kept.shop = await market.chain.openAccount(newBrowserKey());
  keep();
}
const { shop } = kept;
console.log(`the shop is ${shop.address}`);

const all = await Promise.all((await market.sales(shop.address)).map((id) => market.preorder(id)));
let id = another ? undefined : all.find((p) => p && p.terms.token === network.usdc && taking(p, Date.now() / 1000))?.id;
if (id) {
  console.log(`preorder ${id} is still taking orders, so there's no need for another`);
} else {
  const needed = bond * BigInt(places);
  await getUsdc(market.chain, shop, needed, (step) => console.log(step === "buying" ? `buying ${dollars(needed)} of test USDC for the bond` : "moving it to the shop"));
  const terms = { ...EXAMPLE, price: 50n * DOLLAR, upfront: 15n * DOLLAR, bond, places, minimum: 20, ...dates(ORDER_DAYS, DELIVER_DAYS, 3 * DAY) };
  const opened = await market.create(shop, terms, network.usdc);
  id = opened.id;
  console.log(`preorder ${id} is open  ${network.txPage}${opened.hash}`);
}

// The app links to this one.
if (network.usdcPreorder !== String(id)) {
  writeFileSync(at, `${JSON.stringify({ ...network, usdcPreorder: String(id) }, null, 2)}\n`);
  console.log("wrote its number in lib/network.json");
}

// Just enough of a browser for the app's own client to run here, as in lib/server/try.ts.
const remembered = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => remembered.get(k) ?? null,
    setItem: (k: string, v: string) => remembered.set(k, v),
    removeItem: (k: string) => remembered.delete(k),
  },
});
const realFetch = globalThis.fetch;
globalThis.fetch = (to, init) => realFetch(typeof to === "string" && to.startsWith("/") ? SITE + to : to, init);

if (await site.getListing(id)) {
  console.log("what it’s selling is saved already");
} else {
  await site.saveListing(shop, id, LISTING);
  console.log("saved its sizes, description and delivery");
}
console.log(`${SITE}/p/${id}`);
