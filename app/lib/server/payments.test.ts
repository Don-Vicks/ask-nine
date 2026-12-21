import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Keypair, nativeToScVal } from "@stellar/stellar-sdk";
import type { Preorder } from "../market.ts";
import { catchUp, trailFor } from "./payments.ts";
import { fileStore } from "./store.ts";

const folder = mkdtempSync(join(tmpdir(), "ask-nine-payments-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const someone = () => Keypair.random().publicKey();
const [seller, middle, fake, real] = [someone(), someone(), someone(), someone()];
const xdr = (v: ReturnType<typeof nativeToScVal>) => v.toXDR("base64");
const transfer = (from: string, to: string, ledger: number) => ({
  id: `${ledger}-${from.slice(0, 4)}-${to.slice(0, 4)}`,
  ledger,
  topic: [
    xdr(nativeToScVal("transfer", { type: "symbol" })),
    xdr(nativeToScVal(from, { type: "address" })),
    xdr(nativeToScVal(to, { type: "address" })),
  ],
  value: xdr(nativeToScVal(10_000_000n, { type: "i128" })),
});

test("the record keeps payments the network has forgotten", async (t) => {
  // The network keeps a window of ledgers that moves on.
  const net = { oldest: 1, latest: 1000, events: [transfer(seller, middle, 500), transfer(middle, fake, 600)] };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { params } = JSON.parse(init.body as string);
    const start = params.startLedger ?? net.oldest;
    const end = params.endLedger ?? net.latest + 1;
    const events = net.events.filter((e) => e.ledger >= Math.max(start, net.oldest) && e.ledger < end);
    return Response.json({ result: { events, cursor: "", oldestLedger: net.oldest, latestLedger: net.latest } });
  });
  const store = fileStore(folder);
  const rpc = { url: "https://rpc.example", token: "TOKEN" };
  await catchUp(store, rpc);

  // A week later the network has forgotten both payments. The fake orders now.
  net.oldest = 5000;
  net.latest = 9000;
  net.events = [transfer(real, someone(), 8000)];
  const p = { terms: { seller } } as unknown as Preorder;
  const buyers = new Map([
    [real, 1],
    [fake, 2],
  ]);
  const trail = await trailFor(store, rpc, p, buyers, new Set());
  assert.deepEqual(
    trail.flagged.map((f) => [f.place, f.steps]),
    [[2, 2]],
  );
  assert.equal(trail.kept, true);
});
