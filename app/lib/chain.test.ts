import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { Contract, Keypair, nativeToScVal, SorobanDataBuilder, xdr } from "@stellar/stellar-sdk";
import { newBrowserKey } from "./account.ts";
import { addressOf, Chain, onlyThis, steady } from "./chain.ts";
import { Market } from "./market.ts";
import network from "./network.json" with { type: "json" };

test("a busy server is asked again, and a real refusal isn't", async () => {
  let asks = 0;
  const busyOnce = async () => {
    if (++asks === 1) throw { code: -32004, message: "preflight queue full; retry later" };
    return "in";
  };
  assert.equal(await steady(busyOnce), "in");
  assert.equal(asks, 2);

  asks = 0;
  await assert.rejects(steady(async () => {
    asks++;
    throw { code: -32602, message: "invalid parameters" };
  }));
  assert.equal(asks, 1);
});

/** A request that's stuck only here doesn't keep Node going, the way a real connection does. */
function stayUp(t: TestContext) {
  const timer = setInterval(() => {}, 1000);
  t.after(() => clearInterval(timer));
}

test("a request that never gets an answer is given up on and asked again", async (t) => {
  stayUp(t);
  let asks = 0;
  t.mock.method(globalThis, "fetch", (_: unknown, init: RequestInit) => {
    if (++asks > 1) return Promise.resolve(Response.json({ jsonrpc: "2.0", id: 1, result: { status: "healthy" } }));
    return new Promise((_, lost) => init.signal?.addEventListener("abort", () => lost(init.signal?.reason)));
  });
  const chain = new Chain(network, Keypair.random().secret(), 50);
  assert.equal((await steady(() => chain.server.getHealth())).status, "healthy");
  assert.equal(asks, 2);
});

test("an answer that stops halfway is asked for again", async (t) => {
  stayUp(t);
  let asks = 0;
  t.mock.method(globalThis, "fetch", (_: unknown, init: RequestInit) => {
    if (++asks > 1) return Promise.resolve(Response.json({ jsonrpc: "2.0", id: 1, result: { status: "healthy" } }));
    const half = new ReadableStream({
      start(stream) {
        stream.enqueue(new TextEncoder().encode('{"jsonrpc":"2.0",'));
        init.signal?.addEventListener("abort", () => stream.error(init.signal?.reason));
      },
    });
    return Promise.resolve(new Response(half, { headers: { "content-type": "application/json" } }));
  });
  const chain = new Chain(network, Keypair.random().secret(), 50);
  assert.equal((await steady(() => chain.server.getHealth())).status, "healthy");
  assert.equal(asks, 2);
});

test("a permission is only signed if it's for this call and the payment that was agreed", () => {
  const person = { address: addressOf(new Uint8Array(32).fill(1))!, key: newBrowserKey() };
  const stranger = addressOf(new Uint8Array(32).fill(2))!;
  const { market, token, usdc } = network;
  const who = (a: string) => nativeToScVal(a, { type: "address" });
  const money = (n: bigint) => nativeToScVal(n, { type: "i128" });
  const id = (n: bigint) => nativeToScVal(n, { type: "u64" });
  const order = (n = 7n) => new Contract(market).call("order", id(n), who(person.address));
  const pay = (to: string, amount: bigint, coin = token) => new Contract(coin).call("transfer", who(person.address), who(to), money(amount));

  const node = (op: xdr.Operation, ...inside: xdr.SorobanAuthorizedInvocation[]) =>
    new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        op.body().invokeHostFunctionOp().hostFunction().invokeContract(),
      ),
      subInvocations: inside,
    });
  const asks = (root: xdr.SorobanAuthorizedInvocation, address = person.address) =>
    new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
        new xdr.SorobanAddressCredentials({
          address: who(address).address(),
          nonce: xdr.Int64.fromString("1"),
          signatureExpirationLedger: 0,
          signature: xdr.ScVal.scvVoid(),
        }),
      ),
      rootInvocation: root,
    });
  const ok = (asked: xdr.SorobanAuthorizationEntry, op = order(), pays = 50n, shown = token) => onlyThis(asked, op, { person, pays, token: shown });

  const price = node(pay(market, 50n));
  assert.ok(ok(asks(node(order(), price))));
  assert.ok(ok(asks(node(pay(stranger, 5n))), pay(stranger, 5n), 0n));

  assert.ok(!ok(asks(node(order(), price), stranger)), "someone else's permission");
  assert.ok(!ok(asks(node(order(8n), price))), "another preorder");
  assert.ok(!ok(asks(node(pay(stranger, 50n)))), "another call altogether");
  assert.ok(!ok(asks(node(order(), node(pay(market, 51n))))), "a bigger payment");
  assert.ok(!ok(asks(node(order(), node(pay(stranger, 50n))))), "a payment to someone else");
  assert.ok(!ok(asks(node(order(), node(pay(market, 50n, stranger))))), "a payment in other money");
  assert.ok(!ok(asks(node(order(), price, price))), "a second payment");
  assert.ok(!ok(asks(node(order(), node(pay(market, 50n), price)))), "a payment hidden inside the first");
  assert.ok(!ok(asks(node(order(), price)), order(), 0n), "a payment nobody expected");
  assert.ok(!ok(asks(node(order()))), "no payment, when there should be one");

  // One priced in Circle's dollar takes that, and nothing else.
  const inUsdc = (coin: string, amount = 50n) => ok(asks(node(order(), node(pay(market, amount, coin)))), order(), 50n, usdc);
  assert.ok(inUsdc(usdc));
  assert.ok(!inUsdc(token), "practice money, when they were shown USDC");
  assert.ok(!inUsdc(stranger), "some third money");
  assert.ok(!inUsdc(usdc, 51n), "more USDC than they were shown");
  assert.ok(!ok(asks(node(order(), node(pay(market, 50n, usdc))))), "USDC, when they were shown practice money");
});

test("what's sent out of an account can't be sent anywhere else, or be any other amount", async () => {
  const [me, mine, thief] = [1, 2, 3].map((n) => addressOf(new Uint8Array(32).fill(n))!);
  const { token, usdc } = network;
  const who = (a: string) => nativeToScVal(a, { type: "address" });
  const fn = (coin: string, to: string, amount: bigint) =>
    xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new Contract(coin).call("transfer", who(me), who(to), nativeToScVal(amount, { type: "i128" })).body().invokeHostFunctionOp().hostFunction().invokeContract(),
    );
  let signed = 0;
  /** They agree to send $5 of USDC to their own wallet, and the server asks them to sign for this. */
  const send = (coin: string, to: string, amount: bigint, hidden: xdr.SorobanAuthorizedFunction[] = []) => {
    const key = newBrowserKey() as Extract<ReturnType<typeof newBrowserKey>, { kind: "browser" }>;
    const watched = { kind: key.kind, publicKey: key.publicKey, get secret() { signed++; return key.secret; } };
    const chain = new Chain(network, Keypair.random().secret());
    const auth = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
        new xdr.SorobanAddressCredentials({ address: who(me).address(), nonce: xdr.Int64.fromString("1"), signatureExpirationLedger: 0, signature: xdr.ScVal.scvVoid() }),
      ),
      rootInvocation: new xdr.SorobanAuthorizedInvocation({
        function: fn(coin, to, amount),
        subInvocations: hidden.map((f) => new xdr.SorobanAuthorizedInvocation({ function: f, subInvocations: [] })),
      }),
    });
    const account = { seqNum: () => ({ toString: () => "1" }), balance: () => ({ toBigInt: () => 1n }) };
    Object.assign(chain.server, {
      getLedgerEntries: async () => ({ entries: [{ val: { account: () => account } }] }),
      simulateTransaction: async () => ({
        _parsed: true,
        id: "1",
        latestLedger: 100,
        events: [],
        minResourceFee: "100",
        transactionData: new SorobanDataBuilder(),
        result: { auth: [auth], retval: xdr.ScVal.scvVoid() },
      }),
      sendTransaction: async () => {
        throw new Error("it was signed and sent");
      },
    });
    return new Market(chain).pay({ address: me, key: watched }, mine, 50n, usdc);
  };
  await assert.rejects(send(usdc, mine, 50n), /signed and sent/);
  assert.equal(signed, 1);
  const refused = /asked for more than this, so nothing was signed/;
  await assert.rejects(send(usdc, thief, 50n), refused, "somewhere else");
  await assert.rejects(send(usdc, mine, 51n), refused, "more");
  await assert.rejects(send(usdc, mine, 49n), refused, "less");
  await assert.rejects(send(token, mine, 50n), refused, "other money");
  await assert.rejects(send(usdc, mine, 50n, [fn(usdc, thief, 1n)]), refused, "a second payment inside it");
  assert.equal(signed, 1, "the key was only ever used for the right one");
});

test("an order is refused before it's signed if Stellar's server asks for other money, or more of it", async () => {
  const person = { address: addressOf(new Uint8Array(32).fill(1))!, key: newBrowserKey() };
  const payer = Keypair.random();
  const { market, token, usdc } = network;
  const who = (a: string) => nativeToScVal(a, { type: "address" });
  const fn = (op: xdr.Operation) =>
    xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(op.body().invokeHostFunctionOp().hostFunction().invokeContract());
  const args = [nativeToScVal(7n, { type: "u64" }), who(person.address)];
  /** What happens when this is what the server says the order needs. */
  const order = (coin: string, amount: bigint) => {
    const chain = new Chain(network, payer.secret());
    const transfer = new Contract(coin).call("transfer", who(person.address), who(market), nativeToScVal(amount, { type: "i128" }));
    const auth = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
        new xdr.SorobanAddressCredentials({
          address: who(person.address).address(),
          nonce: xdr.Int64.fromString("1"),
          signatureExpirationLedger: 0,
          signature: xdr.ScVal.scvVoid(),
        }),
      ),
      rootInvocation: new xdr.SorobanAuthorizedInvocation({
        function: fn(new Contract(market).call("order", ...args)),
        subInvocations: [new xdr.SorobanAuthorizedInvocation({ function: fn(transfer), subInvocations: [] })],
      }),
    });
    const account = { seqNum: () => ({ toString: () => "1" }), balance: () => ({ toBigInt: () => 1n }) };
    Object.assign(chain.server, {
      getAccount: async () => account,
      getLedgerEntries: async () => ({ entries: [{ val: { account: () => account } }] }),
      simulateTransaction: async () => ({
        _parsed: true,
        id: "1",
        latestLedger: 100,
        events: [],
        minResourceFee: "100",
        transactionData: new SorobanDataBuilder(),
        result: { auth: [auth], retval: xdr.ScVal.scvVoid() },
      }),
      sendTransaction: async () => {
        throw new Error("it was signed and sent");
      },
    });
    return new Market(chain).order(7n, person, 50n, usdc);
  };
  await assert.rejects(order(usdc, 50n), /signed and sent/);
  await assert.rejects(order(token, 50n), /asked for more than this, so nothing was signed/);
  await assert.rejects(order(usdc, 51n), /nothing was signed/);
});
