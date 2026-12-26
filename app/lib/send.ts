// Sending test USDC out of someone's account, to a wallet of their own. It can't be undone, so
// whatever would lose it is refused before they're asked for their fingerprint.
import { Contract, Keypair, StrKey, xdr } from "@stellar/stellar-sdk";
import { toHex } from "./bytes.ts";
import { type Chain, ContractError, type Network, type Person, steady } from "./chain.ts";
import { tookNothing } from "./landed.ts";
import { DOLLAR, type Market } from "./market.ts";
import { sorry } from "./sorry.ts";
import { paymentsFrom, timeAt, window } from "./trail.ts";
import { unwritten, USDC, written } from "./usdc.ts";

const MEMO = "That needs a memo, as exchanges do, and this can’t add one. Send it to your own wallet first.";
const CANT_TAKE = "That wallet can’t take test USDC yet. Add USDC in it first.";
const MINT = "That’s where the money is made, not a wallet. You couldn’t get it back.";
const STILL_GOING = "Your last one is still on its way. Wait until it’s there.";

/** The start and the end of an address, for where there's no room for all of it. */
export const ends = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

/** An address in groups of four, the way people read out a long number. */
export const inFours = (address: string) => address.match(/.{1,4}/g) ?? [];

/** Every last decimal of it. `dollars` rounds to cents, and this is what they're agreeing to. */
export function exactly(amount: bigint) {
  const [whole, part] = written(amount).split(".");
  const cents = part.replace(/0+$/, "");
  return `$${BigInt(whole).toLocaleString("en-US")}${cents && `.${cents.padEnd(2, "0")}`}`;
}

/** The same, as someone would type it. */
export const typedAs = (amount: bigint) => exactly(amount).replace(/[$,]/g, "");

/** An address as it was typed or pasted, without the gaps. */
export const plain = (typed: string) => typed.replace(/\s/g, "");

/** Why this can't be sent to, going only by what it says. Null if it's worth asking Stellar about. */
export function wrongAddress(typed: string, me: string, { market, practice, token, usdc }: Network) {
  const to = plain(typed);
  if (!to) return "Where should it go?";
  if (!StrKey.isValidEd25519PublicKey(to) && !StrKey.isValidContract(to)) {
    if (StrKey.isValidMed25519PublicKey(to) || /memo/i.test(typed)) return MEMO;
    if (StrKey.isValidEd25519SecretSeed(to)) return "That’s a secret key, not an address. Never share it with anyone.";
    return "That isn’t a Stellar address. Copy it again: it starts with G or C, and has 56 letters and numbers.";
  }
  if (to === me) return "That’s this account. Use the address of another one.";
  if (to === market || to === practice) return "That’s part of Ask Nine, not a wallet. You couldn’t get it back.";
  if (to === token || to === usdc || to === USDC.getIssuer()) return MINT;
  return null;
}

/** Why this much can't be sent. If it's null, `unwritten` can read it. */
export function wrongAmount(typed: string, has: bigint) {
  const said = typed.trim();
  if (!said) return "How much?";
  if (!/^(\d+\.?\d*|\.\d+)$/.test(said)) return "Write it in numbers, like 12.50.";
  if ((said.split(".")[1] ?? "").length > 7) return "That’s too exact. Use 7 numbers or fewer after the point.";
  const amount = unwritten(said);
  if (!amount) return "It has to be more than zero.";
  return amount > has ? `That’s more than you have. There’s ${exactly(has)} of test USDC here.` : null;
}

/**
 * Asks Stellar whether an address can take this much. `ledger` is how far it had got when it
 * said so. What we send lands after that, which is how it's found again if we lose touch.
 */
export async function canTake({ server, network }: Pick<Chain, "server" | "network">, to: string, amount: bigint): Promise<{ wrong: string | null; ledger: number; /** It's a contract, and not one we know people can send money out of. */ stranger?: boolean }> {
  if (StrKey.isValidContract(to)) {
    const at = new Contract(to).getFootprint();
    const { entries, latestLedger } = await steady(() => server.getLedgerEntries(at));
    if (!entries.length) return { wrong: "There’s nothing at that address on Stellar’s test network. Check it.", ledger: latestLedger };
    const runs = entries[0].val.contractData().val().instance().executable();
    // A token's own contract can be sent money, and has no way to send it out.
    if (runs.switch() === xdr.ContractExecutableType.contractExecutableStellarAsset()) return { wrong: MINT, ledger: latestLedger };
    return { wrong: null, ledger: latestLedger, stranger: toHex(runs.wasmHash()) !== network.accountCode };
  }
  const accountId = Keypair.fromPublicKey(to).xdrAccountId();
  const line = xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({ accountId, asset: USDC.toTrustLineXDRObject() }));
  // How an exchange's account says that it needs one (SEP-29).
  const memo = xdr.LedgerKey.data(new xdr.LedgerKeyData({ accountId, dataName: "config.memo_required" }));
  const { entries, latestLedger } = await steady(() => server.getLedgerEntries(line, memo));
  const of = (kind: xdr.LedgerEntryType) => entries.find(({ val }) => val.switch() === kind)?.val;
  const wrong = () => {
    if (of(xdr.LedgerEntryType.data())) return MEMO;
    const holds = of(xdr.LedgerEntryType.trustline())?.trustLine();
    // The first flag is that Circle lets it hold any.
    if (!holds || !(holds.flags() & 1)) return CANT_TAKE;
    const room = holds.limit().toBigInt() - holds.balance().toBigInt();
    return room < amount ? "That wallet has a limit on its USDC, and this would go over it. Send less, or raise the limit in it." : null;
  };
  return { wrong: wrong(), ledger: latestLedger };
}

/** One that's been sent, kept until it's known how that went. `at` is when it may last have been, as a unix time. */
export type Sending = { me: string; to: string; amount: string; /** The ledger it comes after. */ after: number; at: number };

type With = {
  market: Pick<Market, "pay">;
  token: string;
  /** Shared by every tab. */
  last: { read: () => Sending | null; write: (sending: Sending | null) => void };
};

/** Sends it once. A second tap, or another tab, is refused until it's known what became of the first. */
export async function sendOnce(me: Person, { to, amount, after }: { to: string; amount: bigint; after: number }, { market, token, last }: With) {
  // Nothing waits before this is written, so there's no gap for a second tap to get through.
  if (last.read()?.me === me.address) throw new Error(STILL_GOING);
  const write = () => last.write({ me: me.address, to, amount: String(amount), after, at: Date.now() / 1000 });
  write();
  // When Stellar is busy it can be sent again and again for minutes.
  const stillGoing = () => last.read()?.me === me.address && write();
  const timer = setInterval(stillGoing, 10_000);
  try {
    const { hash } = await market.pay(me, to, amount, token);
    last.write(null);
    return hash;
  } catch (e) {
    if (tookNothing(e)) last.write(null);
    else stillGoing();
    throw e;
  } finally {
    clearInterval(timer);
  }
}

/** "forgotten" if it was too long ago for the network to remember. "unsure" if it could still turn up. */
export type Became = "went" | "didn't" | "unsure" | "forgotten";

/** A payment is only good for this many seconds after it's made. */
const GOOD_FOR = 60;

/**
 * What became of one we lost sight of. Their balance alone can't say, because a refund can land at
 * the same time. Some of the network's servers run behind, so one that hasn't seen it only counts
 * as a "no" once it's got past the last moment it could have landed.
 */
export async function wentThrough(network: Network, { me, to, amount, after, at }: Sending): Promise<Became> {
  const { oldest, latest } = await window(network.rpc);
  if (after < oldest) return "forgotten";
  const paid = latest > after ? await paymentsFrom({ url: network.rpc, token: network.usdc! }, [me], after + 1, latest) : [];
  if (paid.some((p) => p.to === to && p.amount === BigInt(amount))) return "went";
  return (await timeAt(network.rpc, latest)) > at + GOOD_FOR ? "didn't" : "unsure";
}

/** What to say when it wasn't sent. The USDC contract has its own numbers for what's wrong. */
export function notSent(e: unknown) {
  if (!(e instanceof ContractError)) return sorry(e);
  // It says the same when it's too much for the wallet it's going to.
  if (e.code === 10) return "Either there isn’t that much here any more, or that wallet can’t take that much.";
  // No account, one that isn't allowed any, and no place in it for USDC.
  return [6, 11, 13].includes(e.code) ? CANT_TAKE : "That can’t be done right now. Try again.";
}
