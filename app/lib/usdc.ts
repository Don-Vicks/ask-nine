// Getting Circle's test USDC into someone's account, for a preorder priced in it.
//
// The account that pays this browser's fees is an ordinary Stellar one, and Stellar gives it
// free test XLM. So it can buy USDC on the test network's own exchange, and send it on to the
// person's account, which is a contract. Test XLM and test USDC are both free and worth nothing.
import { Asset, nativeToScVal, Operation } from "@stellar/stellar-sdk";
import { type Chain, ContractError, type Person } from "./chain.ts";
import { DOLLAR, Market } from "./market.ts";

/** From Circle's own list: https://developers.circle.com/stablecoins/usdc-contract-addresses */
export const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
/** Knows what's on sale on the exchange. The rest of the app only talks to `network.rpc`. */
const HORIZON = "https://horizon-testnet.stellar.org";

/** Left behind for the fees of ordering and answering, and what Stellar makes every account keep. */
export const KEEP = 25n * DOLLAR;

/** "50.0000000" and back. Every money on Stellar has 7 decimals. */
export const written = (n: bigint) => `${n / DOLLAR}.${String(n % DOLLAR).padStart(7, "0")}`;
export const unwritten = (s: string) => {
  const [whole, part = ""] = s.split(".");
  return BigInt(whole) * DOLLAR + BigInt(part.padEnd(7, "0"));
};

/** What to get when an account has `has` and needs `price`: whole dollars, never short. */
export const short = (price: bigint, has: bigint) => (has >= price ? 0n : ((price - has + DOLLAR - 1n) / DOLLAR) * DOLLAR);

type Hop = { asset_type: string; asset_code?: string; asset_issuer?: string };
export type Quote = { cost: bigint; path: Asset[] };

/** The cheapest way to buy this much USDC with XLM now. Null if there isn't that much on sale. */
export async function quote(amount: bigint): Promise<Quote | null> {
  const ask = new URLSearchParams({
    source_assets: "native",
    destination_asset_type: "credit_alphanum4",
    destination_asset_code: USDC.getCode(),
    destination_asset_issuer: USDC.getIssuer()!,
    destination_amount: written(amount),
  });
  const res = await fetch(`${HORIZON}/paths/strict-receive?${ask}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const said = res?.ok ? await res.json().catch(() => null) : null;
  if (!said) throw new Error("Stellar’s test exchange didn’t answer. Try again.");
  const ways = (said._embedded.records as { source_amount: string; path: Hop[] }[]).map(({ source_amount, path }) => ({
    cost: unwritten(source_amount),
    path: path.map((a) => (a.asset_type === "native" ? Asset.native() : new Asset(a.asset_code!, a.asset_issuer))),
  }));
  return ways.reduce<Quote | null>((best, way) => (best && best.cost <= way.cost ? best : way), null);
}

const NONE_ON_SALE = "There isn’t enough test USDC on sale on Stellar’s test exchange right now. Try again later, or send some from your own wallet.";
const RUN_OUT = "This browser has used up its free test money, so it can’t get any more USDC. Send some from your own wallet instead.";
const MOVED = "Stellar’s test exchange couldn’t fill that just now. Try again.";

/**
 * Tops an account up with test USDC until it can pay `price`. If it stops partway, doing it again
 * picks up from there: it looks at what each account has first, so nothing's bought twice.
 */
export async function getUsdc(chain: Chain, person: Pick<Person, "address">, price: bigint, reached: (step: "buying" | "moving") => void = () => {}) {
  const token = chain.network.usdc!;
  const market = new Market(chain);
  const need = short(price, await market.balance(person.address, token));
  if (!need) return;
  reached("buying");
  // The payer can't hold any until it's agreed to, and the token's contract says so with an error.
  const holding = await market.balance(chain.payer, token).catch((e) => {
    if (e instanceof ContractError) return 0n;
    throw e;
  });
  if (holding < need) {
    const amount = need - holding;
    const [way, has] = await Promise.all([quote(amount), chain.lumens()]);
    if (!way) throw new Error(NONE_ON_SALE);
    // Someone else can buy first and move the price, so allow a little more.
    const most = (way.cost * 12n) / 10n;
    if (most + KEEP > has) throw new Error(RUN_OUT);
    await chain
      .asPayer(
        Operation.changeTrust({ asset: USDC }),
        Operation.pathPaymentStrictReceive({
          sendAsset: Asset.native(),
          sendMax: written(most),
          destination: chain.payer,
          destAsset: USDC,
          destAmount: written(amount),
          path: way.path,
        }),
      )
      .catch((e: Error) => {
        throw e.message.startsWith("Stellar didn’t take it") ? new Error(MOVED) : e;
      });
  }
  reached("moving");
  await chain.send(token, "transfer", [address(chain.payer), address(person.address), nativeToScVal(need, { type: "i128" })]);
}

const address = (a: string) => nativeToScVal(a, { type: "address" });
