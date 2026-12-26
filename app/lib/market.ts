// Every call the app makes to the preorder and practice contracts.
import { nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { type Chain, ContractError, type Person } from "./chain.ts";
import { fetchSignature, roundAt, timeOf, uncompressed } from "./drand.ts";
import { type Letter, readAnswer, writeAnswer } from "./rules.ts";

/** Money has 7 decimals on Stellar. */
export const DOLLAR = 10_000_000n;
export const dollars = (amount: bigint) => {
  const n = Number(amount) / Number(DOLLAR);
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });
};

export type Terms = {
  seller: string;
  token: string;
  item: string;
  shop: string;
  price: bigint;
  upfront: bigint;
  /** Put up by the seller for each place. Refunded buyers share it if the seller let them down. */
  bond: bigint;
  places: number;
  minimum: number;
  order_by: bigint;
  deliver_by: bigint;
  grace: bigint;
  answer_secs: bigint;
};

/** Whether people can still order. Until they can't, the shop isn't told who has. */
export const taking = (p: Preorder, now: number) =>
  p.status === "Open" && p.orders < p.terms.places && now < Number(p.terms.order_by);

/** How many more are asked when the first nine are split. A small group runs out. */
export const secondAsk = (buyers: number) => Math.min(12, buyers - 9);

/** Yes answers it takes to be paid: 7 of the first 9, or two in three after that. */
export const needed = (answers: number, split = false) =>
  answers === 9 && !split ? 7 : Math.ceil((answers * 2) / 3);

export type Status = "Open" | "Drawing" | "Asking" | "Paid" | "Refunded";

export type Preorder = {
  id: bigint;
  terms: Terms;
  status: Status;
  orders: number;
  round: bigint;
  batches: number;
  asked: number[];
  closes: bigint;
  sealed: number;
  yes: number;
  no: number;
  split: boolean;
  refund: bigint;
};

export type Batch = { round: bigint; randomness: Uint8Array; places: number[]; closes: bigint };
export type Answer = Letter & { came: boolean | null };
export type Place = { buyer: string; refunded: boolean };

const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
const who = (a: string) => nativeToScVal(a, { type: "address" });
const bytes = (b: Uint8Array) => nativeToScVal(b, { type: "bytes" });
const list = (items: xdr.ScVal[]) => xdr.ScVal.scvVec(items);
type Kind = "address" | "string" | "bytes" | "u32" | "u64" | "i128";
const field = (type: Kind): ["symbol", Kind] => ["symbol", type];

const TERMS = {
  seller: field("address"),
  token: field("address"),
  item: field("string"),
  shop: field("string"),
  price: field("i128"),
  upfront: field("i128"),
  bond: field("i128"),
  places: field("u32"),
  minimum: field("u32"),
  order_by: field("u64"),
  deliver_by: field("u64"),
  grace: field("u64"),
  answer_secs: field("u64"),
};

export const REFUNDS_PER_CALL = 20;
export const PRACTICE_PER_CALL = 5;

export class Market {
  readonly chain: Chain;
  constructor(chain: Chain) {
    this.chain = chain;
  }
  get #at() {
    return this.chain.network.market;
  }
  get #practice() {
    return this.chain.network.practice;
  }

  // Looking things up

  async preorder(id: bigint): Promise<Preorder | null> {
    return (await this.look(id)).preorder;
  }
  /** Numbers go up by one, so the first that isn't `there` is the end of the list. */
  async look(id: bigint): Promise<{ there: boolean; preorder: Preorder | null }> {
    const p = await this.chain.read<(Omit<Preorder, "id" | "status"> & { status: [Status] }) | null>(
      this.#at,
      "get_preorder",
      u64(id),
    );
    // Anyone can open a preorder in some other money. We only show our own dollars and Circle's.
    const { token, usdc } = this.chain.network;
    const ours = p?.terms.token === token || p?.terms.token === usdc;
    return { there: !!p, preorder: p && ours ? { ...p, id, status: p.status[0] } : null };
  }
  batch(id: bigint, n: number) {
    return this.chain.read<Batch | null>(this.#at, "get_batch", u64(id), u32(n));
  }
  answer(id: bigint, place: number) {
    return this.chain.read<Answer | null>(this.#at, "get_answer", u64(id), u32(place));
  }
  place(id: bigint, place: number) {
    return this.chain.read<Place | null>(this.#at, "get_place", u64(id), u32(place));
  }
  placeOf(id: bigint, buyer: string) {
    return this.chain.read<number | null>(this.#at, "get_place_of", u64(id), who(buyer));
  }
  /** Preorders someone has bought into, newest first, 20 at a time. */
  orders(person: string, skip = 0) {
    return this.chain.read<bigint[]>(this.#at, "get_orders", who(person), u32(skip));
  }
  /** Preorders someone is selling, newest first, 20 at a time. */
  sales(person: string, skip = 0) {
    return this.chain.read<bigint[]>(this.#at, "get_sales", who(person), u32(skip));
  }
  balance(person: string, token = this.chain.network.token) {
    return this.chain.read<bigint>(token, "balance", who(person));
  }

  /** Money the contract couldn't deliver to them, and is keeping. */
  owed(token: string, person: string) {
    return this.chain.read<bigint>(this.#at, "get_owed", who(token), who(person));
  }

  // What the seller does

  async create(seller: Person, terms: Omit<Terms, "seller" | "token">, token = this.chain.network.token) {
    const all = { ...terms, seller: seller.address, token };
    const { result, hash } = await this.chain.send(
      this.#at,
      "create",
      [nativeToScVal(all, { type: TERMS })],
      seller,
      terms.bond * BigInt(terms.places),
      token,
    );
    return { id: result as bigint, hash };
  }
  delivered(id: bigint, seller: Person) {
    return this.chain.send(this.#at, "delivered", [u64(id)], seller);
  }
  cancel(id: bigint, seller: Person) {
    return this.chain.send(this.#at, "cancel", [u64(id)], seller);
  }

  // What a buyer does

  /** `price` and `token` are what the buyer was shown. They won't sign for any other amount, or other money. */
  async order(id: bigint, buyer: Person, price: bigint, token = this.chain.network.token) {
    const { result, hash } = await this.chain.send(
      this.#at,
      "order",
      [u64(id), who(buyer.address)],
      buyer,
      price,
      token,
    );
    return { place: result as number, hash };
  }
  reply(p: Preorder, buyer: Person, place: number, came: boolean) {
    const letter = writeAnswer(this.#at, p.id, place, came, Number(p.closes));
    return this.chain.send(
      this.#at,
      "answer",
      [u64(p.id), who(buyer.address), bytes(letter.commitment), bytes(letter.sealed)],
      buyer,
    );
  }

  // What anyone can do. The app does these by itself, so nobody has to.

  /** Moves a preorder on by one step if it's time to. Says what it did. */
  async moveOn(p: Preorder, now: number): Promise<string | null> {
    if (p.status === "Drawing" && now > timeOf(Number(p.round))) {
      const signature = await fetchSignature(Number(p.round));
      if (!signature) return null;
      await this.chain.send(this.#at, "draw", [u64(p.id), bytes(uncompressed(signature))]);
      return "drew";
    }
    if (p.status === "Asking" && now > Number(p.closes)) return this.#count(p, now);
    const { order_by, deliver_by, grace, minimum } = p.terms;
    const due = p.orders >= minimum ? deliver_by + grace : order_by;
    if (p.status === "Open" && now > Number(due)) {
      await this.chain.send(this.#at, "call_off", [u64(p.id)]);
      return "called off";
    }
    return null;
  }

  async #count(p: Preorder, now: number) {
    const unopened = p.sealed ? await this.#unopened(p) : [];
    if (unopened.length) {
      const signature = await fetchSignature(roundAt(Number(p.closes)));
      if (!signature) return null;
      const opened = unopened.flatMap(
        ({ place, answer }) => readAnswer(this.#at, p.id, place, signature, answer) ?? [],
      );
      if (opened.length) {
        const type = { place: field("u32"), came: ["symbol", null] as ["symbol", null], salt: field("bytes") };
        await this.chain.send(this.#at, "open", [
          u64(p.id),
          list(opened.map((o) => nativeToScVal(o, { type }))),
        ]);
      }
      // One that can't be opened holds things up until the contract gives up on it.
      const shut = opened.length < unopened.length;
      if (shut && now <= Number(p.closes + p.terms.answer_secs)) return opened.length ? "opened" : null;
    }
    await this.chain.send(this.#at, "settle", [u64(p.id)]);
    return "counted";
  }

  async #unopened(p: Preorder) {
    const batch = await this.batch(p.id, p.batches);
    const all = await Promise.all(
      (batch?.places ?? []).map(async (place) => ({
        place,
        answer: await this.answer(p.id, place),
      })),
    );
    return all.flatMap(({ place, answer }) =>
      answer && answer.came === null ? [{ place, answer }] : [],
    );
  }

  /**
   * Sends on what the contract couldn't deliver to these people. That's usually an account that can't
   * take it, but anyone can also send a refund or a payout in a way that's bound to fail, by calling
   * the contract through a hundred others. Returns how many got theirs.
   */
  async sendOwed({ terms: { token } }: Preorder, people: string[]) {
    let sent = 0;
    for (let i = 0; i < people.length; i += 10) {
      const some = people.slice(i, i + 10);
      const owed = await Promise.all(some.map((person) => this.owed(token, person)));
      for (const person of some.filter((_, j) => owed[j] > 0n)) {
        try {
          await this.chain.send(this.#at, "claim", [who(token), who(person)]);
          sent++;
        } catch (e) {
          // Still can't take it, or somebody else just sent it.
          if (!(e instanceof ContractError)) throw e;
        }
      }
    }
    return sent;
  }

  /** Sends the next refunds, `first` before anyone else's, then any that didn't arrive. Returns how many went out. */
  async refundNext(p: Preorder, first?: number | null) {
    const places = Array.from({ length: p.orders }, (_, i) => i + 1);
    if (first) places.sort((a, b) => Number(b === first) - Number(a === first));
    const next: number[] = [];
    const buyers: string[] = [];
    // A few at a time: everyone opens the page when it ends, and Stellar turns a crowd away.
    for (let i = 0; i < places.length && next.length < REFUNDS_PER_CALL; i += 10) {
      const some = places.slice(i, i + 10);
      const got = await Promise.all(some.map((n) => this.place(p.id, n)));
      next.push(...some.filter((_, j) => got[j]?.refunded === false));
      buyers.push(...got.flatMap((place) => place?.buyer ?? []));
    }
    next.splice(REFUNDS_PER_CALL);
    // The shop can be owed the rest of its bond.
    if (!next.length) return this.sendOwed(p, [p.terms.seller, ...buyers]);
    await this.chain.send(this.#at, "refund", [u64(p.id), list(next.map((n) => u32(n)))]);
    return next.length;
  }

  // Practice

  /** Sends money from one person to another. They sign for exactly this, so nobody can change where it goes. */
  pay(from: Person, to: string, amount: bigint, token = this.chain.network.token) {
    return this.chain.send(token, "transfer", [who(from.address), who(to), i128(amount)], from);
  }
  money(to: string, amount = 120n * DOLLAR) {
    return this.chain.send(this.#practice, "money", [who(to), i128(amount)]);
  }
  /** Adds up to 5 practice buyers, stopping at `to` orders. */
  fill(p: Preorder, to = p.terms.places) {
    const count = Math.min(PRACTICE_PER_CALL, to - p.orders);
    return this.chain.send(this.#practice, "fill", [u64(p.id), i128(p.terms.price), u32(count)]);
  }
  /** One practice buyer answers, or changes their answer. */
  async practiceReply(p: Preorder, place: number, came: boolean) {
    const { buyer } = (await this.place(p.id, place))!;
    await this.#practiceAnswers(p, [{ buyer, place, came }]);
  }
  /** Practice buyers being asked answer. `share` of them say it came. */
  async practiceReplies(p: Preorder, share: number, except: string[]) {
    const batch = await this.batch(p.id, p.batches);
    const asked = await Promise.all(
      (batch?.places ?? []).map(async (place) => ({
        place,
        buyer: (await this.place(p.id, place))!.buyer,
      })),
    );
    const bots = asked.filter((a) => !except.includes(a.buyer));
    if (!bots.length) return;
    const yes = Math.round(bots.length * share);
    await this.#practiceAnswers(p, bots.map((b, i) => ({ ...b, came: i < yes })));
  }

  #practiceAnswers(p: Preorder, said: { buyer: string; place: number; came: boolean }[]) {
    const type = { buyer: field("address"), commitment: field("bytes"), sealed: field("bytes") };
    const answers = said.map(({ buyer, place, came }) =>
      nativeToScVal(
        { buyer, ...writeAnswer(this.#at, p.id, place, came, Number(p.closes)) },
        { type },
      ),
    );
    return this.chain.send(this.#practice, "answer", [u64(p.id), list(answers)]);
  }
}
