// Talking to Stellar. Fees are paid by a throwaway test account in this browser,
// so nobody needs to own anything first.
import {
  Account,
  Address,
  authorizeEntry,
  Contract,
  hash,
  inspectAuthEntry,
  Keypair,
  nativeToScVal,
  Operation,
  rpc,
  scValToNative,
  StrKey,
  type Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk";
import { type SavedKey, sign } from "./account.ts";
import { fromHex, text, toHex } from "./bytes.ts";

export type Network = {
  /** Where people can look up a contract, and a transaction. The id goes on the end. */
  contractPage: string;
  txPage: string;
  rpc: string;
  passphrase: string;
  market: string;
  /** The hash of the preorder contract's build, so anyone can check it's the one running. */
  marketCode: string;
  practice: string;
  token: string;
  /** Circle's test USDC. A preorder can be priced in this instead of `token`. */
  usdc?: string;
  accountCode: string;
};

export type Person = { address: string; key: SavedKey };
/** Who agrees to a call, and the money they expect it to take from them. */
export type Signer = { person: Person; pays: bigint; /** The money they were shown the price in. */ token: string };

export class ContractError extends Error {
  code: number;
  constructor(code: number, detail: string) {
    super(detail);
    this.code = code;
  }
}

const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const MINUTES_VALID = 5;
/** After this Stellar won't take a transaction any more. We look for it a little longer than that. */
const SECONDS_VALID = 60;

function failure(detail: string) {
  const code = /Error\(Contract, #(\d+)\)/.exec(detail)?.[1];
  return code ? new ContractError(Number(code), detail) : new Error(detail);
}

/** Where a new account will be. It depends only on who opens it, and the salt. */
export function accountId(passphrase: string, payer: string, salt: Uint8Array) {
  const from = new xdr.ContractIdPreimageFromAddress({
    address: new Address(payer).toScAddress(),
    salt: Buffer.from(salt),
  });
  const preimage = new xdr.HashIdPreimageContractId({
    networkId: hash(Buffer.from(text(passphrase))),
    contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(from),
  });
  return new Uint8Array(hash(xdr.HashIdPreimage.envelopeTypeContractId(preimage).toXDR()));
}

const callIn = (op: xdr.Operation) => op.body().invokeHostFunctionOp().hostFunction().invokeContract();

/**
 * Whether a permission Stellar's server asks for is only for the call we're making, plus the one
 * payment into that contract the person expects. A passkey prompt doesn't show what's being signed,
 * so a server that asked for anything more would never be noticed.
 */
export function onlyThis(asked: xdr.SorobanAuthorizationEntry, op: xdr.Operation, { person, pays, token }: Signer) {
  if (inspectAuthEntry(asked).address !== person.address) return false;
  const call = callIn(op);
  const same = (node: xdr.SorobanAuthorizedInvocation, wanted: xdr.InvokeContractArgs) => {
    const what = node.function();
    return (
      what.switch() === xdr.SorobanAuthorizedFunctionType.sorobanAuthorizedFunctionTypeContractFn() &&
      what.contractFn().toXDR("base64") === wanted.toXDR("base64")
    );
  };
  const root = asked.rootInvocation();
  const inside = root.subInvocations();
  if (!same(root, call) || inside.length !== (pays > 0n ? 1 : 0)) return false;
  const payment = new Contract(token).call(
    "transfer",
    nativeToScVal(person.address, { type: "address" }),
    xdr.ScVal.scvAddress(call.contractAddress()),
    nativeToScVal(pays, { type: "i128" }),
  );
  return inside.every((node) => same(node, callIn(payment)) && !node.subInvocations().length);
}

export const addressOf = (id: Uint8Array) =>
  id.length === 32 ? StrKey.encodeContract(Buffer.from(id)) : null;

/** How long to keep asking when Stellar is too busy to listen. */
const BUSY_FOR = 45_000;
/**
 * How long to keep going with something a person has signed. When a shop shares its
 * link, many people pay at once and only one gets in every five seconds or so. It's
 * inside MINUTES_VALID, after which they'd have to sign again.
 */
const CROWDED_FOR = 240_000;

/** How long to wait for one answer. A lost connection can stay open for good, and hold up everything after it. */
const ANSWER_MS = 15_000;
/** How long to keep asking for one thing. */
const ASK_FOR = 30_000;

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What Stellar's servers answer when they have too much to do: "queue full; retry later". */
const QUEUE_FULL = -32004;

/** Tries again when the connection drops, or the server's busy. Asking Stellar twice does no harm. */
export async function steady<T>(ask: () => Promise<T>): Promise<T> {
  const until = Date.now() + ASK_FOR;
  for (let wait = 500; ; wait *= 2) {
    try {
      return await ask();
    } catch (e) {
      const offline = e instanceof Error && "isAxiosError" in e;
      const busy = (e as { code?: unknown } | null)?.code === QUEUE_FULL;
      if (!(offline || busy) || Date.now() + wait > until) throw e;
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
  /** Where our last change landed. Some servers run behind others. */
  #ledger = 0;

  constructor(network: Network, payerSecret: string, answerMs = ANSWER_MS) {
    this.network = network;
    this.server = new rpc.Server(network.rpc);
    // Its own timeout option does nothing.
    this.server.httpClient.defaults.timeout = answerMs;
    // One that starts and then stalls comes back empty, not as an error.
    this.server.httpClient.interceptors.response.use((r) => {
      if (!r.data) throw Object.assign(new Error("The answer was cut off."), { isAxiosError: true });
      return r;
    });
    this.#payer = Keypair.fromSecret(payerSecret);
  }

  /** Looks something up. Changes nothing, costs nothing. */
  async read<T>(contract: string, method: string, ...args: xdr.ScVal[]): Promise<T> {
    const tx = this.#build(new Account(NOBODY, "0"), new Contract(contract).call(method, ...args));
    const sim = await this.#simulate(tx);
    return scValToNative(sim.result!.retval) as T;
  }

  /** Calls a contract, signed by `person` if it needs them. `pays` is what the call takes from them, in `token`. */
  send(contract: string, method: string, args: xdr.ScVal[], person?: Person, pays = 0n, token = this.network.token) {
    return this.run(new Contract(contract).call(method, ...args), person && { person, pays, token });
  }

  /** The ordinary Stellar account that pays the fees. Only its address: the key stays in here. */
  get payer() {
    return this.#payer.publicKey();
  }

  /** How much test XLM the payer has, in the same small units as every other money here. */
  async lumens() {
    await this.#ready();
    return (await this.#payerAccount())?.balance().toBigInt() ?? 0n;
  }

  /** Does something from the payer's own account, such as a swap on Stellar's exchange. No contract is called. */
  asPayer(...ops: xdr.Operation[]) {
    return this.#inTurn(async () => {
      await this.#ready();
      // Tried once: what the exchange has on sale will have changed by the next time.
      return this.#land(async () => this.#build(await this.#next(), ...ops), Date.now() + BUSY_FOR, 1);
    });
  }

  /** The id an account opened from here with this salt will have. */
  accountId(salt: Uint8Array) {
    return accountId(this.network.passphrase, this.#payer.publicKey(), salt);
  }

  /** Opens an account that only this key controls. Doing it twice is fine. */
  async openAccount(
    key: SavedKey,
    salt = crypto.getRandomValues(new Uint8Array(32)),
  ): Promise<Person> {
    const address = addressOf(this.accountId(salt))!;
    try {
      await this.run(
        Operation.createCustomContract({
          address: new Address(this.#payer.publicKey()),
          wasmHash: fromHex(this.network.accountCode),
          salt,
          constructorArgs: [nativeToScVal(fromHex(key.publicKey), { type: "bytes" })],
        }),
      );
    } catch (e) {
      // It may have opened an earlier time, with the answer lost on the way back.
      const there = await this.accountKey(address).catch(() => null);
      if (there !== key.publicKey) throw e;
    }
    return { address, key };
  }

  /** The public key of an account made here. Null if there's no account. */
  async accountKey(address: string) {
    const at = new Contract(address).getFootprint();
    const [found] = (await steady(() => this.server.getLedgerEntries(at))).entries;
    if (!found) return null;
    const code = found.val.contractData().val().instance().executable();
    const ours =
      code.switch() === xdr.ContractExecutableType.contractExecutableWasm() &&
      toHex(code.wasmHash()) === this.network.accountCode;
    if (!ours) throw new Error("That isn’t an Ask Nine account.");
    return toHex(await this.read<Uint8Array>(address, "public_key"));
  }

  /** Gets the fee account ready ahead of time, so the first action is quicker. */
  warmUp() {
    this.#ready().catch(() => {});
  }

  /** One at a time: each transaction takes the payer's next number. */
  run(op: xdr.Operation, signer?: Signer): Promise<{ hash: string; result: unknown }> {
    return this.#inTurn(() => this.#run(op, signer));
  }

  #inTurn<T>(job: () => Promise<T>): Promise<T> {
    const next = this.#queue.then(job);
    this.#queue = next.catch(() => {});
    return next;
  }

  #ready() {
    return (this.#funded ??= this.#fund().catch((e) => {
      this.#funded = null;
      throw e;
    }));
  }

  async #run(op: xdr.Operation, signer?: Signer) {
    await this.#ready();
    const draft = this.#build(await this.#next(), op);
    const sim = await this.#simulate(draft);
    const auth = await this.#authorize(sim, op, signer);
    const ready = auth
      ? Operation.invokeHostFunction({ func: op.body().invokeHostFunctionOp().hostFunction(), auth })
      : op;

    // Two people can go for the same place number in the same few seconds, and
    // one of them misses. Their signature is still good, so go again with it. If the
    // contract has a real reason to refuse, trying it out first says so.
    const make = async () => {
      const tx = this.#build(await this.#next(), ready);
      return rpc.assembleTransaction(tx, await this.#simulate(tx)).build();
    };
    return this.#land(make, Date.now() + (auth ? CROWDED_FOR : BUSY_FOR), auth ? Infinity : 4);
  }

  /** Sends what `make` makes, and makes it again if it misses, up to `tries` times. */
  async #land(make: () => Promise<Transaction>, giveUp: number, tries: number): Promise<{ hash: string; result: unknown }> {
    for (let misses = 0; ; ) {
      const final = await make();
      final.sign(this.#payer);
      // Looked up again next time, unless this goes through.
      this.#sequence = null;
      let asks = 0;
      const sent = await steady(() => {
        asks++;
        return this.server.sendTransaction(final);
      });
      const taken = sent.status === "PENDING" || sent.status === "DUPLICATE";
      // Refused, but we asked more than once: the first may have gone through, with the answer lost on the way back.
      const maybe = !taken && asks > 1;
      if (taken || maybe) {
        const done = await steady(() =>
          this.server.pollTransaction(sent.hash, {
            attempts: SECONDS_VALID + 15,
            sleepStrategy: () => 1000,
          }),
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
        if (done.status === rpc.Api.GetTransactionStatus.FAILED) this.#ledger = Math.max(this.#ledger, done.ledger);
        else if (taken || done.latestLedgerCloseTime <= Number(final.timeBounds!.maxTime)) {
          throw new Error("Stellar is slow right now, so we don’t know if that worked. Check before you try again.");
        }
      }
      // A full queue or an old number clears by itself, so that's worth a longer wait.
      const busy =
        sent.status === "TRY_AGAIN_LATER" ||
        sent.errorResult?.result().switch() === xdr.TransactionResultCode.txBadSeq();
      if (!busy) misses++;
      if (misses === tries || Date.now() > giveUp) throw new Error("Stellar didn’t take it. Try again.");
      await pause(busy ? 3000 : 1000 * Math.min(misses, 3) * Math.random());
    }
  }

  /** The payer's account, ready for its next transaction. */
  async #next() {
    this.#sequence ??= await this.#lastUsed();
    if (!this.#sequence) throw new Error("Stellar is slow right now. Try again in a minute.");
    return new Account(this.#payer.publicKey(), this.#sequence);
  }

  /** The payer's last used number, from Stellar. Null if it has no account yet. */
  async #lastUsed() {
    return (await this.#payerAccount())?.seqNum().toString() ?? null;
  }

  async #payerAccount() {
    const accountId = this.#payer.xdrPublicKey();
    const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }));
    const [found] = (await steady(() => this.server.getLedgerEntries(key))).entries;
    return found?.val.account();
  }

  /** Gets the person to agree, to this call and nothing else. */
  async #authorize(sim: rpc.Api.SimulateTransactionSuccessResponse, op: xdr.Operation, signer?: Signer) {
    const entries = sim.result?.auth ?? [];
    if (!signer || !entries.length) return null;
    const { address, key } = signer.person;
    const until = sim.latestLedger + MINUTES_VALID * 12;
    const signed = [];
    for (const entry of entries) {
      if (!onlyThis(entry, op, signer)) {
        throw new Error("Stellar’s server asked for more than this, so nothing was signed.");
      }
      const agree = async (_: unknown, payload: Uint8Array) => {
        const passkey = await sign(key, new Uint8Array(payload));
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
        return sim;
      }
      await pause(1000);
    }
  }

  async #fund() {
    const me = this.#payer.publicKey();
    for (let tries = 0; tries < 8; tries++) {
      if (await this.#lastUsed()) return;
      await this.server.fundAddress(me).catch(() => {});
      await pause(1000);
    }
    throw new Error("The test network isn’t handing out accounts right now. Try again in a minute.");
  }

  #build(source: Account, ...ops: xdr.Operation[]) {
    const tx = new TransactionBuilder(source, { fee: "1000000", networkPassphrase: this.network.passphrase });
    for (const op of ops) tx.addOperation(op);
    return tx.setTimeout(SECONDS_VALID).build();
  }
}

const bytes: ["symbol", "bytes"] = ["symbol", "bytes"];
const passkeyType = {
  type: { authenticator_data: bytes, client_data: bytes, signature: bytes },
};
