// What's kept about each preorder, and for how long. All of it belongs to one
// preorder contract, so a new contract starts with nothing.
import { createHash } from "node:crypto";
import { type Preorder, taking } from "../market.ts";
import type { Delivery, Listing, News, Parcels } from "../shop.ts";
import { USED_SECS } from "./proof.ts";
import type { Reach } from "./push.ts";
import { type Secrets, SESSION_SECS } from "./secrets.ts";
import type { Store } from "./store.ts";

const DAY = 86_400;
/** Names and addresses go this long after a preorder ends. */
const KEEP_AFTER_END = 30 * DAY;
/** In case nobody sees it end, they go this long after the last day it could be delivered. */
const KEEP_AFTER_DELIVERY = 90 * DAY;

/** Buyers pay first, and their address follows. The shop's list waits this long for any that haven't. */
const LATE_ADDRESSES = 3600;
/** Parts of Stellar can be behind, so an order made in the last seconds may not show yet. */
const LAST_ORDERS = 60;

const MOST_NEWS = 20;
export const MOST_NEWS_PHOTOS = 5;

/** Where the seller's own email and notifications are kept, among the buyers'. */
export const SELLER = "seller";

/** Not kept under the contract: a token works across a move to a new one, so this has to as well. */
const signedOut = (address: string) => `ask-nine:signed-out:${address}`;

/** A proof is for one account at one second, however many times it's signed. */
const usedProof = (address: string, at: number) => `ask-nine:proof:${address}:${at}`;

const gone = (p: Preorder) => Number(p.terms.deliver_by + p.terms.grace) + KEEP_AFTER_DELIVERY;

export class Shelf {
  readonly store: Store;
  readonly secrets: Secrets;
  #market: string;
  constructor(store: Store, secrets: Secrets, market: string) {
    this.store = store;
    this.secrets = secrets;
    this.#market = market;
  }
  #at(...name: (string | bigint)[]) {
    return ["ask-nine", this.#market, ...name].join(":");
  }

  // Who's signed in

  /** Whose token this is, or null if it's no good, or they've signed out since it was given. */
  async whose(token: string, now: number) {
    const address = this.secrets.whose(token, now);
    if (!address) return null;
    return this.secrets.given(token) > (await this.#lastOut(address)) ? address : null;
  }
  async #lastOut(address: string) {
    return Number((await this.store.get(signedOut(address))) ?? 0);
  }
  /**
   * Takes a proof that's been checked, once. One timed at or before their last sign-out is no good, or a
   * copy of it would sign them back in. (One from a fast clock can outlast that, by up to PROOF_SECS.)
   */
  async useProof(address: string, at: number): Promise<"ok" | "used" | "signed out"> {
    if (at <= (await this.#lastOut(address))) return "signed out";
    return (await this.store.claim(usedProof(address, at), "1", USED_SECS)) ? "ok" : "used";
  }
  /** Ends every sign-in this account has, on every device. Kept until the last of them would have run out. */
  async signOut(address: string, now: number) {
    const at = Math.floor(now);
    await this.store.set(signedOut(address), String(at));
    await this.store.forgetAt(signedOut(address), at + SESSION_SECS);
  }

  // What everyone can see

  /** `photo` changes whenever the photo does. */
  async listing(id: bigint): Promise<(Omit<Listing, "photo"> & { photo: string | null }) | null> {
    const kept = JSON.parse((await this.store.get(this.#at("listing", id))) ?? "null");
    // Ones saved before 24 Dec 2026 have no sizes, and no way to reach the shop. The day after, nothing about delivery.
    return kept && { sizes: [], contact: "", guide: "", delivery: null, ...kept };
  }
  async photo(id: bigint) {
    const kept = await this.store.get(this.#at("photo", id));
    return kept ? Buffer.from(kept, "base64") : null;
  }
  async saveListing(p: Preorder, said: Omit<Listing, "photo">, photo?: Uint8Array) {
    let mark = (await this.listing(p.id))?.photo ?? null;
    if (photo) {
      mark = createHash("sha256").update(photo).digest("hex").slice(0, 16);
      await this.store.set(this.#at("photo", p.id), Buffer.from(photo).toString("base64"));
    }
    await this.store.set(this.#at("listing", p.id), JSON.stringify({ ...said, photo: mark }));
    await this.#follow(p.id);
  }

  /** Newest first. */
  async news(id: bigint): Promise<News[]> {
    const [all, photos] = await Promise.all([this.store.all(this.#at("news", id)), this.store.all(this.#at("news-photos", id))]);
    return Object.entries(all)
      .map(([at, words]) => ({ at: Number(at), words, ...(photos[at] && { photo: true }) }))
      .sort((a, b) => b.at - a.at);
  }
  /** Says why not, if there are too many already. */
  async addNews(p: Preorder, words: string, now: number, photo?: Uint8Array): Promise<"added" | "full" | "photos full"> {
    const before = await this.news(p.id);
    if (before.length >= MOST_NEWS) return "full";
    if (photo && before.filter((n) => n.photo).length >= MOST_NEWS_PHOTOS) return "photos full";
    const at = String(Math.floor(now * 1000));
    if (photo) {
      await this.store.set(this.#at("news-photo", p.id, at), Buffer.from(photo).toString("base64"));
      await this.store.setIn(this.#at("news-photos", p.id), at, "1");
    }
    await this.store.setIn(this.#at("news", p.id), at, words);
    await this.#follow(p.id);
    return "added";
  }
  async newsPhoto(id: bigint, at: string) {
    const kept = await this.store.get(this.#at("news-photo", id, at));
    return kept ? Buffer.from(kept, "base64") : null;
  }

  // What's locked away: who buyers are, and the seller's email

  async #lock(p: Preorder, person: string, value: unknown) {
    const at = this.#at("people", p.id);
    await this.store.setIn(at, person, this.secrets.lock(value, `${at}:${person}`), gone(p));
  }
  #unlock<T>(id: bigint, person: string, locked: string) {
    return this.secrets.unlock<T>(locked, `${this.#at("people", id)}:${person}`);
  }
  async saveDelivery(p: Preorder, buyer: string, to: Delivery) {
    await this.#lock(p, buyer, to);
    await this.#follow(p.id);
  }
  async delivery(id: bigint, buyer: string) {
    const locked = await this.store.getIn(this.#at("people", id), buyer);
    return locked && this.#unlock<Delivery>(id, buyer, locked);
  }
  /**
   * When orders closed, as a unix time. Only we can say when the last place sold: this keeps the moment
   * the server first saw that it had.
   */
  async closedAt(p: Preorder, now: number) {
    const end = Number(p.terms.order_by);
    if (p.orders < p.terms.places) return end;
    const at = this.#at("closed", p.id);
    await this.store.claimIn(at, "at", String(Math.floor(now)), gone(p));
    return Math.min(end, Number(await this.store.getIn(at, "at")));
  }
  /**
   * When the shop can open its list, as a unix time, or null while people can still order: once every
   * order has an address, or an hour after orders closed. Anyone can see on Stellar who ordered last. If
   * the list opened before their address came, whoever turned up on it next would be them.
   */
  async opensAt(p: Preorder, now: number) {
    if (taking(p, now)) return null;
    const closed = await this.closedAt(p, now);
    const { buyers } = await this.people(p.id);
    if (buyers.size < p.orders) return closed + LATE_ADDRESSES;
    return p.orders < p.terms.places ? closed + LAST_ORDERS : closed;
  }
  /** The shop's list, in name order, with nothing that says which account or place is whose. */
  async parcels(id: bigint): Promise<Parcels> {
    const [{ buyers }, sent, arrived] = await Promise.all([
      this.people(id),
      this.store.all(this.#at("parcels", id)),
      this.store.all(this.#at("arrived", id)),
    ]);
    const parcels = [...buyers]
      // Their email is for our own letters. The shop doesn't need it to send a parcel.
      .map(([buyer, { email: _, ...to }]) => ({
        ...to,
        ref: this.#ref(id, buyer),
        sent: Number(sent[buyer]) || null,
        late: !!sent[buyer] && arrived[buyer] === "no",
      }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address) || a.ref.localeCompare(b.ref));
    // Only a total, and never whose account. A shop that ticks one parcel and sees it move knows that person said yes.
    return { parcels, here: Object.values(arrived).filter((said) => said === "yes").length };
  }
  /** Gives back the buyers it was about, for the server's own use. */
  async markSent(p: Preorder, refs: string[], sent: boolean, now: number) {
    const { buyers } = await this.people(p.id);
    const at = this.#at("parcels", p.id);
    const those = [...buyers.keys()].filter((buyer) => refs.includes(this.#ref(p.id, buyer)));
    await Promise.all(
      those.map((buyer) =>
        sent ? this.store.setIn(at, buyer, String(Math.floor(now)), gone(p)) : this.store.removeIn(at, buyer),
      ),
    );
    return those;
  }
  async sentAt(id: bigint, buyer: string) {
    return Number(await this.store.getIn(this.#at("parcels", id), buyer)) || null;
  }
  async sentCount(id: bigint) {
    return Object.keys(await this.store.all(this.#at("parcels", id))).length;
  }
  saveArrived(p: Preorder, buyer: string, arrived: boolean) {
    return this.store.setIn(this.#at("arrived", p.id), buyer, arrived ? "yes" : "no", gone(p));
  }
  async arrived(id: bigint, buyer: string) {
    const said = await this.store.getIn(this.#at("arrived", id), buyer);
    return said ? said === "yes" : null;
  }
  #ref(id: bigint, buyer: string) {
    return this.secrets.alias(`${this.#at("parcels", id)}:${buyer}`);
  }
  /** An empty email takes away the one that's there. */
  async saveSellerEmail(p: Preorder, email: string) {
    if (email) await this.#lock(p, SELLER, email);
    else await this.store.removeIn(this.#at("people", p.id), SELLER);
  }
  /** Where to notify a buyer, or the shop (`SELLER`). Kept apart from what the shop can see. */
  async saveBell(p: Preorder, who: string, to: Reach) {
    const at = this.#at("bells", p.id);
    await this.store.setIn(at, who, this.secrets.lock(to, `${at}:${who}`), gone(p));
    await this.#follow(p.id);
  }
  async bells(id: bigint) {
    const at = this.#at("bells", id);
    const all = Object.entries(await this.store.all(at)).map(([who, locked]): [string, Reach] => {
      const to = this.secrets.unlock<Reach | string>(locked, `${at}:${who}`);
      // Ones saved before 24 Dec 2026 are only an address.
      return [who, typeof to === "string" ? { endpoint: to } : to];
    });
    return new Map(all);
  }
  async removeBell(id: bigint, who: string) {
    await this.store.removeIn(this.#at("bells", id), who);
  }
  async people(id: bigint) {
    const { [SELLER]: seller, ...buyers } = await this.store.all(this.#at("people", id));
    return {
      seller: seller ? this.#unlock<string>(id, SELLER, seller) : null,
      buyers: new Map(Object.entries(buyers).map(([who, locked]) => [who, this.#unlock<Delivery>(id, who, locked)])),
    };
  }

  // Preorders to keep an eye on

  #follow(id: bigint) {
    return this.store.setIn(this.#at("live"), String(id), "1");
  }
  /** Follows these too, and remembers how far along the list we've looked. */
  async found(ids: bigint[], last: bigint) {
    await Promise.all(ids.map((id) => this.#follow(id)));
    await this.store.set(this.#at("looked"), String(last));
  }
  async lookedTo() {
    return BigInt((await this.store.get(this.#at("looked"))) ?? 0);
  }
  async following(id: bigint) {
    return !!(await this.store.getIn(this.#at("live"), String(id)));
  }
  async live() {
    return Object.keys(await this.store.all(this.#at("live"))).map(BigInt);
  }
  /** It's over and everyone's been told, so start forgetting people. */
  async finish(id: bigint, now: number) {
    await this.store.forgetAt(this.#at("people", id), Math.floor(now) + KEEP_AFTER_END);
    await this.store.forgetAt(this.#at("bells", id), Math.floor(now) + KEEP_AFTER_END);
    await this.store.forgetAt(this.#at("parcels", id), Math.floor(now) + KEEP_AFTER_END);
    await this.store.forgetAt(this.#at("arrived", id), Math.floor(now) + KEEP_AFTER_END);
    await this.store.removeIn(this.#at("live"), String(id));
  }

  // Emails and notifications already sent

  async sent(id: bigint) {
    return new Set(Object.keys(await this.store.all(this.#at("sent", id))));
  }
  /** Says whether this is the first try, so two visits at once don't both send it. */
  claimSend(p: Preorder, email: string) {
    return this.store.claimIn(this.#at("sent", p.id), email, "1", gone(p));
  }
  unclaimSend(id: bigint, email: string) {
    return this.store.removeIn(this.#at("sent", id), email);
  }

  // The server's own turn

  /** The account that pays the server's fees. It never holds anyone's money. */
  async feeAccount(fresh: string) {
    const at = this.#at("fee-account");
    await this.store.claim(at, this.secrets.lock(fresh, at));
    return this.secrets.unlock<string>((await this.store.get(at))!, at);
  }
  /**
   * Uses `fresh` instead of `old` from now on, in the fee account's own turn. If two checks find it's
   * running out at once, the first one's is kept. Says whether there's a new one, or null if it stayed busy.
   */
  swapFeeAccount(old: string, fresh: string) {
    const at = this.#at("fee-account");
    return this.turn(async () => {
      if ((await this.feeAccount(fresh)) === old) await this.store.set(at, this.secrets.lock(fresh, at));
      return true;
    });
  }
  /**
   * The fee account can only do one thing at a time, wherever this is running.
   * Gives null if it stayed busy.
   */
  async turn<T>(act: () => Promise<T>): Promise<T | null> {
    const at = this.#at("turn");
    const mine = crypto.randomUUID();
    for (let tries = 0; !(await this.store.claim(at, mine, 120)); tries++) {
      if (tries === 15) return null;
      await new Promise((r) => setTimeout(r, 2000));
    }
    try {
      return await act();
    } finally {
      if ((await this.store.get(at)) === mine) await this.store.remove(at);
    }
  }

  /** Whether this visitor has done `what` more than `most` times in `secs`. */
  async tooMany(what: string, who: string, most: number, secs: number) {
    return (await this.store.count(this.#at("count", what, this.secrets.alias(who)), secs)) > most;
  }
}
