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
  type Transaction,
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

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tries again when the connection drops. Asking Stellar twice does no harm. */
async function steady<T>(ask: () => Promise<T>): Promise<T> {
  for (let wait = 500; ; wait *= 2) {
    try {
      return await ask();
    } catch (e) {
      const offline = e instanceof Error && "isAxiosError" in e;
      if (!offline || wait > 8000) throw e;
      await pause(wait);
    }
  }
}

export class Chain {
  readonly network: Network;
  readonly server: rpc.Server;
  #payer: Keypair;
  #funded: Promise<void> | null = null;
  #queue: Promise<unknown> = Promise.resolve();
  /** The payer's last used number. Empty when it has to be looked up. */
  #sequence: string | null = null;
  /** The newest ledger we know of. Some servers run behind others. */
  #ledger = 0;

  constructor(network: Network, payerSecret: string) {
    this.network = network;
    this.server = new rpc.Server(network.rpc);
    this.#payer = Keypair.fromSecret(payerSecret);
  }

  /** Looks something up. Changes nothing, costs nothing. */
  async read<T>(contract: string, method: string, ...args: xdr.ScVal[]): Promise<T> {
    const tx = this.#build(new Account(NOBODY, "0"), new Contract(contract).call(method, ...args));
    const sim = await this.#simulate(tx);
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
    const draft = this.#build(await this.#next(), op);
    const sim = await this.#simulate(draft);
    const auth = await this.#authorize(sim, people);
    const ready = auth
      ? Operation.invokeHostFunction({ func: op.body().invokeHostFunctionOp().hostFunction(), auth })
      : op;

    // Two people can go for the same place number in the same few seconds, and
    // one of them misses. Their signature is still good, so go again with it.
    for (let tries = 1; ; tries++) {
      const tx = this.#build(await this.#next(), ready);
      const final = rpc.assembleTransaction(tx, await this.#simulate(tx)).build();
      final.sign(this.#payer);
      // Looked up again next time, unless this goes through.
      this.#sequence = null;
      const sent = await steady(() => this.server.sendTransaction(final));
      if (sent.status === "PENDING" || sent.status === "DUPLICATE") {
        const done = await steady(() =>
          this.server.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1000 }),
        );
        if (done.status === rpc.Api.GetTransactionStatus.SUCCESS) {
          this.#sequence = final.sequence;
          this.#ledger = Math.max(this.#ledger, done.ledger);
          return {
            hash: sent.hash,
            result: done.returnValue ? scValToNative(done.returnValue) : undefined,
          };
        }
        // Not knowing isn't the same as failing. Sending again could do it twice.
        if (done.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
          throw new Error(`Stellar is slow right now. Check back in a minute (${sent.hash}).`);
        }
        this.#ledger = Math.max(this.#ledger, done.ledger);
      }
      if (tries === 4) throw new Error("Stellar didn’t take it. Try again.");
      await pause(1000 * tries);
    }
  }

  /** The payer's account, ready for its next transaction. */
  async #next() {
    const me = this.#payer.publicKey();
    this.#sequence ??= (await steady(() => this.server.getAccount(me))).sequenceNumber();
    return new Account(me, this.#sequence);
  }

  /** Gets each person it needs to agree. */
  async #authorize(sim: rpc.Api.SimulateTransactionSuccessResponse, people: Person[]) {
    const entries = sim.result?.auth ?? [];
    if (!people.length || !entries.length) return null;
    const until = sim.latestLedger + MINUTES_VALID * 12;
    const signed = [];
    for (const entry of entries) {
      const address = inspectAuthEntry(entry).address;
      const agree = async (_: unknown, payload: Uint8Array) => {
        const person = people.find((p) => p.address === address);
        if (!address || !person) throw new Error(`Nobody here can sign for ${address}`);
        const passkey = await sign(person.key, new Uint8Array(payload));
        return { signatureScVal: nativeToScVal(passkey, passkeyType), address };
      };
      signed.push(await authorizeEntry(entry, agree, until, this.network.passphrase));
    }
    return signed;
  }

  /** Tries it out, on a server that has caught up with what we last did. */
  async #simulate(tx: Transaction) {
    for (let tries = 0; ; tries++) {
      const sim = await steady(() => this.server.simulateTransaction(tx));
      if (sim.latestLedger >= this.#ledger || tries > 10) {
        if (rpc.Api.isSimulationError(sim)) throw failure(sim.error);
        this.#ledger = Math.max(this.#ledger, sim.latestLedger);
        return sim;
      }
      await pause(1000);
    }
  }

  async #fund() {
    const me = this.#payer.publicKey();
    const exists = () => steady(() => this.server.getAccount(me)).then(() => true, () => false);
    for (let tries = 0; tries < 8; tries++) {
      if (await exists()) return;
      await this.server.fundAddress(me).catch(() => {});
      await pause(1000);
    }
    throw new Error("The test network isn’t handing out accounts right now. Try again in a minute.");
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
