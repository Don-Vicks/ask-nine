import assert from "node:assert/strict";
import { test } from "node:test";
import { Account, Address, Asset, Keypair, MuxedAccount, xdr } from "@stellar/stellar-sdk";
import { newBrowserKey } from "./account.ts";
import { addressOf, type Chain, ContractError } from "./chain.ts";
import { DOLLAR } from "./market.ts";
import network from "./network.json" with { type: "json" };
import { canTake, exactly, inFours, notSent, type Sending, sendOnce, typedAs, wentThrough, wrongAddress, wrongAmount } from "./send.ts";
import { unwritten, USDC } from "./usdc.ts";

const ME = { address: addressOf(new Uint8Array(32).fill(1))!, key: newBrowserKey() };
const WALLET = Keypair.random().publicKey();
const OTHER = addressOf(new Uint8Array(32).fill(2))!;
const why = (typed: string) => wrongAddress(typed, ME.address, network);

test("an ordinary address or a contract's is fine, however it was pasted", () => {
  assert.equal(why(WALLET), null);
  assert.equal(why(OTHER), null);
  assert.equal(why(`  ${inFours(WALLET).join(" ")}\n`), null);
});

test("an address that would lose the money is refused in plain words", () => {
  const muxed = new MuxedAccount(new Account(WALLET, "0"), "5").accountId();
  assert.match(why(muxed)!, /needs a memo/);
  assert.match(why(`${WALLET} memo: 12345`)!, /needs a memo/);
  assert.match(why(`web+stellar:pay?destination=${WALLET}&memo=12345`)!, /needs a memo/);
  assert.match(why("")!, /Where should it go/);
  for (const typed of ["hello", "0x52908400098527886E0F7030069857D2E4169EE7", WALLET.slice(0, -1), WALLET.toLowerCase(), `${WALLET.slice(0, -1)}${WALLET.endsWith("A") ? "B" : "A"}`]) {
    assert.match(why(typed)!, /isn’t a Stellar address/, typed);
  }
  assert.match(why(Keypair.random().secret())!, /secret key/);
  assert.match(why(ME.address)!, /this account/);
  for (const ours of [network.market, network.practice]) assert.match(why(ours)!, /part of Ask Nine/);
  for (const mint of [network.token, network.usdc, USDC.getIssuer()!]) assert.match(why(mint)!, /not a wallet/);
});

test("an amount is only taken if it can be sent exactly", () => {
  const has = 125_000_000n; // $12.50
  for (const good of ["12.5", "12.50", " 1 ", "0.0000001", ".5", "5."]) assert.equal(wrongAmount(good, has), null, good);
  assert.match(wrongAmount("", has)!, /How much/);
  for (const zero of ["0", "0.00", "0.0000000"]) assert.match(wrongAmount(zero, has)!, /more than zero/, zero);
  assert.match(wrongAmount("12.5000001", has)!, /more than you have. There’s \$12.50/);
  assert.match(wrongAmount("0.00000001", has)!, /7 numbers or fewer/);
  for (const odd of ["-1", "1,5", "1e3", "$5", "five", ".", "1.2.3"]) assert.match(wrongAmount(odd, has)!, /in numbers/, odd);
  assert.equal(unwritten(".5"), 5_000_000n);
});

test("what they agree to is written to the last decimal, and “All of it” is all of it", () => {
  assert.equal(exactly(5n * DOLLAR), "$5");
  assert.equal(exactly(12_345n * DOLLAR + 5_000_000n), "$12,345.50");
  assert.equal(exactly(123_456_789n), "$12.3456789");
  assert.equal(exactly(1n), "$0.0000001");
  for (const has of [1n, 123_456_789n, 12_345n * DOLLAR + 1n]) {
    assert.equal(wrongAmount(typedAs(has), has), null);
    assert.equal(unwritten(typedAs(has)), has);
  }
});

/** What Stellar has at an address. */
const holding = (...entries: { val: unknown }[]) => ({ network, server: { getLedgerEntries: async () => ({ entries, latestLedger: 900 }) } }) as unknown as Pick<Chain, "server" | "network">;
/** What's at a contract's address, when it runs this. */
const runs = (executable: xdr.ContractExecutable) => ({
  val: xdr.LedgerEntryData.contractData(
    new xdr.ContractDataEntry({
      ext: new xdr.ExtensionPoint(0),
      contract: new Address(OTHER).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent(),
      val: xdr.ScVal.scvContractInstance(new xdr.ScContractInstance({ executable, storage: null })),
    }),
  ),
});
const line = (flags = 1, balance = 0n, limit = 100n) => ({
  val: xdr.LedgerEntryData.trustline(
    new xdr.TrustLineEntry({
      accountId: Keypair.fromPublicKey(WALLET).xdrAccountId(),
      asset: new Asset(USDC.getCode(), USDC.getIssuer()).toTrustLineXDRObject(),
      balance: xdr.Int64.fromString(String(balance)),
      limit: xdr.Int64.fromString(String(limit)),
      flags,
      ext: xdr.TrustLineEntryExt.fromXDR(Buffer.alloc(4)),
    }),
  ),
});
const memo = {
  val: xdr.LedgerEntryData.data(
    new xdr.DataEntry({ accountId: Keypair.fromPublicKey(WALLET).xdrAccountId(), dataName: "config.memo_required", dataValue: Buffer.from("1"), ext: xdr.DataEntryExt.fromXDR(Buffer.alloc(4)) }),
  ),
};

test("a wallet is asked about first, and one that can't take it is refused", async () => {
  assert.deepEqual(await canTake(holding(line()), WALLET, 100n), { wrong: null, ledger: 900 });
  assert.equal((await canTake(holding(), WALLET, 5n)).wrong, "That wallet can’t take test USDC yet. Add USDC in it first.");
  assert.match((await canTake(holding(line(0)), WALLET, 5n)).wrong!, /can’t take test USDC yet/);
  assert.match((await canTake(holding(line(1, 98n)), WALLET, 5n)).wrong!, /has a limit/);
  assert.match((await canTake(holding(line(), memo), WALLET, 5n)).wrong!, /needs a memo/);
  const code = (hash: string) => holding(runs(xdr.ContractExecutable.contractExecutableWasm(Buffer.from(hash, "hex"))));
  assert.deepEqual(await canTake(code(network.accountCode), OTHER, 5n), { wrong: null, ledger: 900, stranger: false });
  // It might be somebody's wallet, so it's allowed, with a warning.
  assert.equal((await canTake(code("ab".repeat(32)), OTHER, 5n)).stranger, true);
  // A token's own contract would keep it for good.
  assert.match((await canTake(holding(runs(xdr.ContractExecutable.contractExecutableStellarAsset())), OTHER, 5n)).wrong!, /not a wallet/);
  assert.match((await canTake(holding(), OTHER, 5n)).wrong!, /nothing at that address/);
});

/** One browser's memory, and a Stellar that does this when it's asked to pay. */
function set(pay: () => Promise<{ hash: string }>) {
  let kept: Sending | null = null;
  const paid: unknown[] = [];
  const market = {
    pay: (...what: unknown[]) => {
      paid.push(what);
      return pay();
    },
  };
  const last = { read: () => kept, write: (s: Sending | null) => void (kept = s) };
  const go = () => sendOnce(ME, { to: WALLET, amount: 5n, after: 900 }, { market: market as never, token: network.usdc, last });
  return { paid, last, go };
}

test("a double tap sends it once", async () => {
  let land = (_: { hash: string }) => {};
  const { paid, last, go } = set(() => new Promise((done) => (land = done)));
  const first = go();
  await assert.rejects(go(), /still on its way/);
  land({ hash: "abc" });
  assert.equal(await first, "abc");
  assert.deepEqual(paid, [[ME, WALLET, 5n, network.usdc]]);
  assert.equal(last.read(), null);
});

test("if it may have gone, it's remembered and can't be sent again until we know", async () => {
  for (const lost of [Object.assign(new Error("Network Error"), { isAxiosError: true }), new Error("Stellar is slow right now, so we don’t know if that worked. Check before you try again.")]) {
    const { paid, last, go } = set(() => Promise.reject(lost));
    await assert.rejects(go(), lost);
    const { me, to, amount, after } = last.read()!;
    assert.deepEqual({ me, to, amount, after }, { me: ME.address, to: WALLET, amount: "5", after: 900 });
    assert.deepEqual(JSON.parse(JSON.stringify(last.read())), last.read(), "it survives a reload");
    await assert.rejects(go(), /still on its way/);
    assert.equal(paid.length, 1);
  }
});

test("if it clearly didn't go, they can try again straight away", async () => {
  for (const no of [new DOMException("no", "NotAllowedError"), new ContractError(13, "no trustline"), new Error("Stellar’s server asked for more than this, so nothing was signed.")]) {
    const { paid, last, go } = set(() => Promise.reject(no));
    await assert.rejects(go());
    assert.equal(last.read(), null);
    await assert.rejects(go());
    assert.equal(paid.length, 2);
  }
});

test("signing out while it's on its way leaves nothing behind", async () => {
  let drop = (_: Error) => {};
  const { last, go } = set(() => new Promise((_, no) => (drop = no)));
  const going = go();
  last.write(null);
  drop(new Error("Network Error"));
  await assert.rejects(going);
  assert.equal(last.read(), null);
});

test("one we lost sight of is only said to have gone if that exact payment is on Stellar", async (t) => {
  const { nativeToScVal } = await import("@stellar/stellar-sdk");
  const topic = (v: xdr.ScVal) => v.toXDR("base64");
  let made: { to: string; amount: bigint }[] = [];
  t.mock.method(globalThis, "fetch", async (_: unknown, init: RequestInit) => {
    const { params, method } = JSON.parse(String(init.body));
    // Another of the network's servers, further on than the one that has the payments.
    if (method === "getHealth") return Response.json({ result: { latestLedger: 1000, latestLedgerCloseTime: "5300" } });
    if (params.startLedger === 1) return Response.json({ error: { message: "startLedger must be within the ledger range: 100 - 950" } });
    assert.deepEqual([params.startLedger, params.filters[0].contractIds], [901, [network.usdc]]);
    const events = made.map(({ to, amount }, i) => ({
      id: String(i),
      ledger: 905,
      topic: [nativeToScVal("transfer", { type: "symbol" }), nativeToScVal(ME.address, { type: "address" }), nativeToScVal(to, { type: "address" })].map(topic),
      value: topic(nativeToScVal(amount, { type: "i128" })),
    }));
    return Response.json({ result: { events, cursor: "", oldestLedger: 100, latestLedger: 950 } });
  });
  const one: Sending = { me: ME.address, to: WALLET, amount: "5", after: 900, at: 4000 };
  assert.equal(await wentThrough(network, one), "didn't");
  made = [{ to: OTHER, amount: 5n }, { to: WALLET, amount: 4n }];
  assert.equal(await wentThrough(network, one), "didn't");
  // Ledger 950 closed at about 5000, so one sent just before that may not have landed yet.
  assert.equal(await wentThrough(network, { ...one, at: 4950 }), "unsure");
  assert.equal(await wentThrough(network, { ...one, after: 950, at: 4990 }), "unsure");
  made.push({ to: WALLET, amount: 5n });
  assert.equal(await wentThrough(network, one), "went");
  assert.equal(await wentThrough(network, { ...one, after: 50 }), "forgotten");
});

test("the USDC contract's own refusals aren't mistaken for a preorder's", () => {
  // 6 means a full preorder in ours, and a missing account in the USDC one.
  assert.match(notSent(new ContractError(6, "")), /can’t take test USDC yet/);
  assert.match(notSent(new ContractError(13, "")), /can’t take test USDC yet/);
  assert.match(notSent(new ContractError(10, "")), /isn’t that much here/);
  assert.match(notSent(new ContractError(4, "")), /can’t be done right now/);
  assert.match(notSent(new DOMException("no", "NotAllowedError")), /phone didn’t finish/);
});
