// Talking to Stellar. Fees are paid by a throwaway test account in this browser,
// so nobody needs to own anything first.
import {
  Account,
  Address,
  authorizeEntry,
  type xdr,
  Contract,
  inspectAuthEntry,
  Keypair,
  nativeToScVal,
  Operation,
  rpc,
  scValToNative,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { type SavedKey, sign } from "./account.ts";
import { fromHex } from "./bytes.ts";

export type Network = {
  rpc: string;
  passphrase: string;
  market: string;
  practice: string;
  token: string;
  accountCode: string;
};

export type Person = { address: string; key: SavedKey };

export class ContractError extends Error {
  code: number;
  constructor(code: number, detail: string) {
    super(detail);
    this.code = code;
  }
}

const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const MINUTES_VALID = 5;

function failure(detail: string) {
  const code = /Error\(Contract, #(\d+)\)/.exec(detail)?.[1];
  return code ? new ContractError(Number(code), detail) : new Error(detail);
}

export class Chain {
  readonly network: Network;
  readonly server: rpc.Server;
  #payer: Keypair;
  #funded: Promise<void> | null = null;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(network: Network, payerSecret: string) {
    this.network = network;
    this.server = new rpc.Server(network.rpc);
    this.#payer = Keypair.fromSecret(payerSecret);
  }

  /** Looks something up. Changes nothing, costs nothing. */
  async read<T>(contract: string, method: string, ...args: xdr.ScVal[]): Promise<T> {
    const tx = this.#build(new Account(NOBODY, "0"), new Contract(contract).call(method, ...args));
    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw failure(sim.error);
    return scValToNative(sim.result!.retval) as T;
  }

  /** Calls a contract, signed by `people` if it needs them. */
  send(contract: string, method: string, args: xdr.ScVal[], ...people: Person[]) {
    return this.run(new Contract(contract).call(method, ...args), people);
  }

  /** Opens an account that only this key controls. */
  async openAccount(key: SavedKey): Promise<Person> {
    const { result } = await this.run(
      Operation.createCustomContract({
        address: new Address(this.#payer.publicKey()),
        wasmHash: fromHex(this.network.accountCode),
        constructorArgs: [nativeToScVal(fromHex(key.publicKey), { type: "bytes" })],
      }),
    );
    return { address: result as string, key };
  }

  /** One at a time: each transaction takes the payer's next number. */
  run(op: xdr.Operation, people: Person[] = []): Promise<{ hash: string; result: unknown }> {
    const next = this.#queue.then(() => this.#run(op, people));
    this.#queue = next.catch(() => {});
    return next;
  }

  async #run(op: xdr.Operation, people: Person[]) {
    this.#funded ??= this.#fund();
    await this.#funded.catch((e) => {
      this.#funded = null;
      throw e;
    });
    const source = () => this.server.getAccount(this.#payer.publicKey());

    const first = this.#build(await source(), op);
    const sim = await this.server.simulateTransaction(first);
    if (rpc.Api.isSimulationError(sim)) throw failure(sim.error);

    let tx = first;
    let ready = sim;
    const entries = sim.result?.auth ?? [];
    if (people.length && entries.length) {
      const until = sim.latestLedger + MINUTES_VALID * 12;
      const auth = [];
      for (const entry of entries) {
        auth.push(
          await authorizeEntry(
            entry,
            async (_, payload) => {
              const who = inspectAuthEntry(entry).address!;
              const person = people.find((p) => p.address === who);
              if (!person) throw new Error(`Nobody here can sign for ${who}`);
              const signed = await sign(person.key, new Uint8Array(payload));
              return { signatureScVal: nativeToScVal(signed, passkeyType), address: who };
            },
            until,
            this.network.passphrase,
          ),
        );
      }
      const call = op.body().invokeHostFunctionOp().hostFunction();
      tx = this.#build(await source(), Operation.invokeHostFunction({ func: call, auth }));
      // Again, now that the signatures are in: checking them costs something too.
      const again = await this.server.simulateTransaction(tx);
      if (rpc.Api.isSimulationError(again)) throw failure(again.error);
      ready = again;
    }

    const final = rpc.assembleTransaction(tx, ready).build();
    final.sign(this.#payer);
    const sent = await this.server.sendTransaction(final);
    if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
      throw new Error(`Stellar didn’t take it (${sent.status}). Try again.`);
    }
    const done = await this.server.pollTransaction(sent.hash, {
      attempts: 40,
      sleepStrategy: () => 1000,
    });
    if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
      throw new Error(`It didn’t go through (${sent.hash}).`);
    }
    return {
      hash: sent.hash,
      result: done.returnValue ? scValToNative(done.returnValue) : undefined,
    };
  }

  async #fund() {
    const me = this.#payer.publicKey();
    try {
      await this.server.getAccount(me);
    } catch {
      await this.server.fundAddress(me);
    }
  }

  #build(source: Account, op: xdr.Operation) {
    return new TransactionBuilder(source, {
      fee: "1000000",
      networkPassphrase: this.network.passphrase,
    })
      .addOperation(op)
      .setTimeout(60)
      .build();
  }
}

const bytes: ["symbol", "bytes"] = ["symbol", "bytes"];
const passkeyType = {
  type: { authenticator_data: bytes, client_data: bytes, signature: bytes },
};
