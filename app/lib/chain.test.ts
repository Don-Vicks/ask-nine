import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { Chain, steady } from "./chain.ts";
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
