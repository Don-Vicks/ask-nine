// Moves a preorder on when it's due, and tells the people it changes things for.
import { createHash } from "node:crypto";
import { ContractError } from "../chain.ts";
import { timeOf } from "../drand.ts";
import type { Market, Preorder } from "../market.ts";
import * as mail from "./mail.ts";
import type { Ring } from "./push.ts";
import type { Shelf } from "./shelf.ts";

export type Server = {
  market: Pick<Market, "preorder" | "batch" | "place" | "answer" | "moveOn" | "refundNext">;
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

/** Follows one preorder until nothing's due soon, or `until` comes. */
export async function follow(server: Server, id: bigint, until: number, now = clock, wait = pause) {
  const { market, shelf } = server;
  for (let misses = 0; misses < MISSES && now() < until; ) {
    const p = await market.preorder(id);
    if (!p) return;
    let moved: string | number | null = null;
    try {
      if (p.status === "Paid" || p.status === "Refunded") {
        const left = p.status === "Refunded" ? await shelf.turn(() => market.refundNext(p)) : 0;
        if (left === null) return;
        if (!left) {
          if (await tell(server, p, now())) await shelf.finish(id, now());
          return;
        }
        moved = left;
      } else {
        await Promise.all([tell(server, p, now()), ringPicked(server, p, now())]);
        // Someone's browser may have moved it on while this waited for a turn.
        moved = await shelf.turn(async () => market.moveOn((await market.preorder(id)) ?? p, Math.floor(now())));
      }
    } catch (e) {
      // Usually somebody's browser got there first. Look again.
      console.warn(`Preorder ${id} didn’t move on: ${e instanceof ContractError ? `the contract said ${e.code}` : (e as Error).name}`);
    }
    if (moved) {
      misses = 0;
      continue;
    }
    const due = { Drawing: timeOf(Number(p.round)), Asking: Number(p.closes) }[p.status as string];
    const left = due === undefined ? Infinity : due - now();
    if (left > WORTH_WAITING || now() + left > until) return;
    misses += 1;
    await wait(Math.max(left + 1, PAUSE));
  }
}

/** Notifies everyone who's been picked and hasn't answered, once. */
async function ringPicked({ market, shelf, ring }: Server, p: Preorder, now: number) {
  if (p.status !== "Asking" || now >= Number(p.closes)) return;
  const batch = await market.batch(p.id, p.batches);
  await Promise.all(
    (batch?.places ?? []).map(async (n) => {
      const [place, answer] = await Promise.all([market.place(p.id, n), market.answer(p.id, n)]);
      if (!place || answer) return;
      const to = await shelf.bell(p.id, place.buyer);
      const once = `rang:${place.buyer}`;
      if (!to || !(await shelf.claimSend(p, once))) return;
      try {
        if ((await ring(to, now)) === "gone") await shelf.removeBell(p.id, place.buyer);
      } catch (e) {
        await shelf.unclaimSend(p.id, once);
        throw e;
      }
    }),
  ).catch((e: Error) => console.warn(`Notifications for preorder ${p.id} didn’t all go: ${e.message}`));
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
  const add = (to: string | null | undefined, once: string, letter: typeof mail.askedLetter) => {
    if (to) due.push({ to, once, ...letter(p, link) });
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
    const batch = await market.batch(p.id, p.batches);
    for (const n of batch?.places ?? []) {
      const [place, answer] = await Promise.all([market.place(p.id, n), market.answer(p.id, n)]);
      if (place && !answer) add(buyers.get(place.buyer)?.email, `asked:${place.buyer}`, mail.askedLetter);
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
