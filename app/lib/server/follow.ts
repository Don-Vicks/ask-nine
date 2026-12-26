// Moves a preorder on when it's due, and tells the people it changes things for.
import { createHash } from "node:crypto";
import { ContractError } from "../chain.ts";
import { timeOf } from "../drand.ts";
import { daysEarly } from "../early.ts";
import type { Market, Preorder } from "../market.ts";
import * as mail from "./mail.ts";
import { type Due, forBuyers, forShop, passedOver, picked } from "../notices.ts";
import { SAFE_SECS } from "../rules.ts";
import type { Reach, Ring } from "./push.ts";
import { SELLER, type Shelf } from "./shelf.ts";

export type Server = {
  market: Pick<Market, "preorder" | "batch" | "place" | "answer" | "moveOn" | "refundNext" | "owed" | "sendOwed">;
  shelf: Shelf;
  /** Null when email hasn't been set up. */
  send: mail.Send | null;
  ring: Ring;
  site: string;
};

/** It's worth staying for something due this soon. The draw is always about a minute away. */
const WORTH_WAITING = 90;
const PAUSE = 3;
const MISSES = 5;

const clock = () => Date.now() / 1000;
const pause = (secs: number) => new Promise((r) => setTimeout(r, secs * 1000));

/** Whether there's a step to take on Stellar now. The same times `moveOn` goes by. */
export function isDue({ status, terms: t, orders, round, closes }: Preorder, now: number) {
  const secs = Math.floor(now);
  if (status === "Drawing") return secs > timeOf(Number(round));
  if (status === "Asking") return secs > Number(closes);
  return status === "Open" && secs > Number(orders >= t.minimum ? t.deliver_by + t.grace : t.order_by);
}

/** What buyers have in it that hasn't been paid out. */
function held({ status, terms: t, orders, refund }: Preorder) {
  if (status === "Paid") return 0n;
  if (status === "Refunded") return refund * BigInt(orders);
  return (orders >= t.minimum ? t.price - t.upfront : t.price) * BigInt(orders);
}

/** The regular check comes every 12 hours, and can be up to an hour late. */
const NEXT_CHECK = 13 * 3600;

/**
 * Which of these the regular check should look at, and in what order, so that a shop can't hide one
 * behind a crowd of others:
 *
 * 1. Ones with sealed answers to open, before they're dropped. The fewest checks left comes first. Of
 *    those that won't see another check, it takes the most money and the next in `ids` in turn: a crowd
 *    can be made to end a little sooner or to hold more, but not to win every shuffle too.
 * 2. Others with a step due, the most money first.
 * 3. Ones that couldn't be read, or there wasn't time to. They may have a step due.
 * 4. Ones with nothing to do but tell people things.
 * 5. Empty ones to close. Nobody's waiting for those.
 *
 * An empty one that's still taking orders has nothing to do and nobody to tell, so it's left out.
 * Anyone can open those.
 */
export async function worthALook({ market }: { market: Pick<Market, "preorder"> }, ids: bigint[], until: number, now = clock) {
  const AT_ONCE = 10;
  type Found = { id: bigint; turn: number; checks?: number; money?: bigint };
  const found: Found[] = [];
  let i = 0;
  for (; i < ids.length && now() < until; i += AT_ONCE) {
    await Promise.all(
      ids.slice(i, i + AT_ONCE).map(async (id) => {
        const p = await market.preorder(id).catch(() => "no answer" as const);
        if (!p) return;
        if (p === "no answer") return found.push({ id, turn: 3 });
        const due = isDue(p, now());
        if (!p.orders) return (due || p.status !== "Open") && found.push({ id, turn: 5 });
        const money = held(p);
        if (due && p.status === "Asking" && p.sealed) {
          const left = Number(p.closes + p.terms.answer_secs) - now();
          return found.push({ id, turn: 1, checks: Math.max(0, Math.floor(left / NEXT_CHECK)), money });
        }
        // Refunds still have to be sent.
        found.push({ id, turn: due || p.status === "Refunded" ? 2 : 4, money });
      }),
    );
  }
  found.push(...ids.slice(i).map((id) => ({ id, turn: 3 })));
  const most = (a = 0n, b = 0n) => (a === b ? 0 : a > b ? -1 : 1);
  found.sort((a, b) => a.turn - b.turn || (a.checks ?? 0) - (b.checks ?? 0) || most(a.money, b.money));
  const last = found.filter((f) => f.turn === 1 && !f.checks);
  const place = new Map(ids.map((id, i) => [id, i]));
  const shuffled = last.toSorted((a, b) => place.get(a.id)! - place.get(b.id)!);
  // A Set keeps the first of each, so this is one from each list in turn.
  return [...new Set([...last.flatMap((f, n) => [f, shuffled[n]]), ...found])].map(({ id }) => id);
}

/**
 * Follows all of these, a few at a time, in the order they're given. One that has to wait, for its
 * draw or because Stellar said no, lets others have a go. It keeps its place, so it's next once it's
 * done waiting: it may not get another check. Says how many it got to, and how many of those had a step
 * due that it couldn't take.
 */
export async function followAll(server: Server, ids: bigint[], until: number, { now = clock, wait = pause, atOnce = 5 } = {}) {
  const line = new Map<number, () => void>();
  let [busy, looked, failed] = [0, 0, 0];
  const start = async (place: number) => {
    if (busy < atOnce) busy += 1;
    else await new Promise<void>((go) => line.set(place, go));
  };
  const stop = () => {
    if (!line.size) return (busy -= 1);
    const first = Math.min(...line.keys());
    line.get(first)!();
    line.delete(first);
  };
  await Promise.all(
    ids.map(async (id, place) => {
      const step = async (secs: number) => {
        stop();
        await wait(secs);
        await start(place);
      };
      await start(place);
      try {
        if (now() >= until) return;
        looked += 1;
        if (!(await follow(server, id, until, { now, wait: step }))) failed += 1;
      } catch (e) {
        failed += 1;
        console.error(`Following ${id} stopped: ${(e as Error).name}`);
      } finally {
        stop();
      }
    }),
  );
  return { looked, failed };
}

/**
 * Follows one preorder until nothing's due soon, or `until` comes. `orders` is how many
 * there should be by now: parts of Stellar can be a few seconds behind what someone's just done.
 * False if a step was due and it had to stop without taking it.
 */
export async function follow(
  server: Server,
  id: bigint,
  until: number,
  { orders = 0, now = clock, wait = pause }: { orders?: number; now?: () => number; wait?: (secs: number) => Promise<unknown> } = {},
) {
  const { market, shelf } = server;
  for (let tries = 0; tries < 4; tries++) {
    const p = await market.preorder(id);
    if (!p || p.orders >= orders) break;
    await wait(1.5);
  }
  let [misses, refused] = [0, false];
  while (misses < MISSES && now() < until) {
    const p = await market.preorder(id);
    if (!p) return true;
    let moved: string | number | null = null;
    try {
      if (p.status === "Paid" || p.status === "Refunded") {
        const { token, seller } = p.terms;
        const send = p.status === "Refunded" ? () => market.refundNext(p) : () => market.sendOwed(p, [seller]);
        const due = p.orders && (p.status === "Refunded" || (await market.owed(token, seller)) > 0n);
        const left = due ? await shelf.turn(send) : 0;
        // Another copy of this server is busy sending things.
        if (left === null) return true;
        if (!left) {
          await ringAll(server, p, now());
          if (await tell(server, p, now())) await shelf.finish(id, now());
          return true;
        }
        moved = left;
      } else {
        // An hour after the last place sells, the shop can see where to send them. That needs a start.
        if (p.status === "Open") await shelf.closedAt(p, now());
        await Promise.all([tell(server, p, now()), ringAll(server, p, now())]);
        // There's one turn for the whole site, so it's only taken when there's something to do.
        // Someone's browser may have moved it on while this waited for it.
        if (isDue(p, now())) {
          const turn = await shelf.turn(async () => ({ did: await market.moveOn((await market.preorder(id)) ?? p, Math.floor(now())) }));
          // Another copy of this server kept the turn all that time.
          if (!turn) return false;
          moved = turn.did;
        }
      }
      refused = false;
    } catch (e) {
      refused = true;
      // Usually somebody's browser got there first. Look again.
      console.warn(`Preorder ${id} didn’t move on: ${e instanceof ContractError ? `the contract said ${e.code}` : (e as Error).name}`);
    }
    if (moved) {
      misses = 0;
      continue;
    }
    const due = { Drawing: timeOf(Number(p.round)), Asking: Number(p.closes) }[p.status as string];
    // If one that was due got refused, someone else may have moved it on. It's worth another look.
    const left = due === undefined ? (refused ? 0 : Infinity) : due - now();
    if (left > WORTH_WAITING || now() + left > until) return !refused;
    misses += 1;
    await wait(Math.max(left + 1, PAUSE));
  }
  return !refused && misses < MISSES;
}

/**
 * Finds preorders opened since last time, so ones with nothing saved here are followed too. Without
 * that, a shop nobody was watching could open only the answers it likes and wait for the rest to be dropped.
 */
export async function findNew({ market, shelf }: { market: Pick<Market, "look">; shelf: Shelf }, until: number, now = clock) {
  const AT_ONCE = 10;
  for (let last = await shelf.lookedTo(); now() < until; ) {
    const ids = Array.from({ length: AT_ONCE }, (_, i) => last + BigInt(i + 1));
    const looks = await Promise.all(ids.map((id) => market.look(id)));
    const end = looks.findIndex((l) => !l.there);
    const real = (end < 0 ? looks : looks.slice(0, end)).map((l) => l.preorder);
    // Practice ones are too quick for this, and the app won't let anyone buy from the rest.
    const open = real.filter((p) => p && p.status !== "Paid" && p.status !== "Refunded" && p.terms.answer_secs >= SAFE_SECS);
    last += BigInt(real.length);
    if (real.length) await shelf.found(open.map((p) => p!.id), last);
    if (end >= 0) return;
  }
}

/** How early the shop said it was delivered. After a second draw, only the first group still has when. */
const howEarly = async (market: Pick<Market, "batch">, p: Preorder) =>
  daysEarly(p, p.batches > 1 ? (await market.batch(p.id, 1))?.round : undefined);

/** Notifies one person of one thing, once. */
async function tap({ shelf, ring }: Bells, p: Preorder, to: Reach | undefined, who: string, { once, write }: Due, now: number) {
  const mark = `rang:${once}:${who}`;
  if (!to || !(await shelf.claimSend(p, mark))) return;
  try {
    if ((await ring(to, write(to.zone), now)) === "gone") await shelf.removeBell(p.id, who);
  } catch (e) {
    await shelf.unclaimSend(p.id, mark);
    throw e;
  }
}
type Bells = Pick<Server, "shelf" | "ring">;

/** Notifies these people of one thing. Trouble here mustn't hold up anything else. */
export async function tapEach(server: Bells, p: Preorder, who: string[], due: Due, now: number) {
  const bells = await server.shelf.bells(p.id);
  const all = await Promise.allSettled(who.map((w) => tap(server, p, bells.get(w), w, due, now)));
  const failed = all.filter((r) => r.status === "rejected").length;
  if (failed) console.warn(`${failed} notifications for preorder ${p.id} didn’t go`);
}

/**
 * What the shop should hear now. "See who to send them to" waits until its list has opened. Until then
 * it's only told that orders have closed.
 */
async function shopHears(shelf: Shelf, p: Preorder, now: number, spoke?: number): Promise<Due | null> {
  const due = forShop(p, now, spoke);
  if (due?.once !== "shop:closed" || now >= ((await shelf.opensAt(p, now)) ?? Infinity)) return due;
  return { once: "shop:closing", write: (zone) => ({ ...due.write(zone), body: "You’ll get the addresses within the hour." }) };
}

/** Tells the shop what it hasn't heard. */
export async function ringShop(server: Bells, p: Preorder, now: number) {
  const [last] = p.status === "Open" ? await server.shelf.news(p.id) : [];
  const due = await shopHears(server.shelf, p, now, last && Math.floor(last.at / 1000));
  if (due) await tapEach(server, p, [SELLER], due, now);
}

/** Someone who's just turned notifications on is looking at the page, so they know this much. */
export async function alreadyKnows(shelf: Shelf, p: Preorder, who: string, now: number) {
  const due = who === SELLER ? await shopHears(shelf, p, now) : forBuyers(p, now);
  if (due) await shelf.claimSend(p, `rang:${due.once}:${who}`);
}

/** Notifies the shop, every buyer, and whoever's been picked and hasn't answered, of what they haven't heard. */
async function ringAll(server: Server, p: Preorder, now: number) {
  const { market, shelf } = server;
  try {
    const bells = await shelf.bells(p.id);
    if (!bells.size) return;
    await ringShop(server, p, now);
    const buyers = forBuyers(p, now);
    if (buyers) await tapEach(server, p, [...bells.keys()].filter((who) => who !== SELLER), buyers, now);
    if (p.status !== "Asking" || now >= Number(p.closes)) return;
    const [batch, early] = await Promise.all([market.batch(p.id, p.batches), howEarly(market, p)]);
    const waiting = await Promise.all(
      (batch?.places ?? []).map(async (n) => {
        const [place, answer] = await Promise.all([market.place(p.id, n), market.answer(p.id, n)]);
        return place && !answer ? place.buyer : null;
      }),
    );
    await tapEach(server, p, waiting.filter((w) => w !== null), picked(p, now, early), now);
    const asked = new Set((await Promise.all(p.asked.map((n) => market.place(p.id, n)))).map((place) => place?.buyer));
    const others = [...bells.keys()].filter((who) => who !== SELLER && !asked.has(who));
    await tapEach(server, p, others, passedOver(p, now, early), now);
  } catch (e) {
    console.warn(`Notifications for preorder ${p.id} didn’t go: ${(e as Error).name}`);
  }
}

/** Emails everyone who's due one, once. Says whether they all went. Trouble here mustn't hold up money. */
function tell(server: Server, p: Preorder, now: number) {
  return write(server, p, now).catch((e: Error) => {
    console.warn(`Emails for preorder ${p.id} didn’t go: ${e.name}`);
    return false;
  });
}

async function write({ market, shelf, send, site }: Server, p: Preorder, now: number) {
  if (!send) return true;
  const { seller, buyers } = await shelf.people(p.id);
  const link = `${site}/p/${p.id}`;
  const due: (mail.Letter & { once: string })[] = [];
  const add = (to: string | null | undefined, once: string, letter: typeof mail.askedLetter, early = 0) => {
    if (to) due.push({ to, once, ...letter(p, link, early) });
  };

  const ended = { Paid: [mail.sellerPaidLetter, mail.paidLetter], Refunded: [mail.sellerRefundedLetter, mail.refundedLetter] }[
    p.status as string
  ];
  if (ended) {
    add(seller, "ended", ended[0]);
    for (const [address, { email }] of buyers) add(email, `ended:${address}`, ended[1]);
  } else if (p.status === "Open" && p.orders >= p.terms.minimum) {
    add(seller, "going-ahead", mail.goingAheadLetter);
  } else if (p.status === "Asking" && now < Number(p.closes)) {
    const [batch, early] = await Promise.all([market.batch(p.id, p.batches), howEarly(market, p)]);
    for (const n of batch?.places ?? []) {
      const [place, answer] = await Promise.all([market.place(p.id, n), market.answer(p.id, n)]);
      if (place && !answer) add(buyers.get(place.buyer)?.email, `asked:${place.buyer}`, mail.askedLetter, early);
    }
  }

  const before = await shelf.sent(p.id);
  const fresh = [];
  for (const letter of due) {
    if (!before.has(letter.once) && (await shelf.claimSend(p, letter.once))) fresh.push(letter);
  }
  let all = true;
  for (let i = 0; i < fresh.length; i += mail.LETTERS_PER_SEND) {
    const some = fresh.slice(i, i + mail.LETTERS_PER_SEND);
    const key = createHash("sha256").update(`${link}|${some.map((s) => s.once)}`).digest("hex");
    try {
      await send(some.map(({ once: _, ...letter }) => letter), key);
    } catch (e) {
      all = false;
      console.warn(`Emails for preorder ${p.id} didn’t go: ${(e as Error).message}`);
      for (const { once } of some) await shelf.unclaimSend(p.id, once);
    }
  }
  return all;
}
