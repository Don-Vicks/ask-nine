"use client";

// Keeps the screens in step with Stellar, and keeps the preorder moving. Any
// browser looking at one does the next step when it's due: there's no server.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { newBrowserKey, newPasskey } from "./account";
import { Chain, ContractError, type Person } from "./chain";
import { DOLLAR, Market, type Preorder } from "./market";
import network from "./network.json";
import { save, saved, saveRun, STORIES } from "./saved";

let one: Market | null = null;
export const market = () => (one ??= new Market(new Chain(network, saved().payer)));

const LOOK_EVERY = 3000;
const over = (p?: Preorder | null) => p?.status === "Paid" || p?.status === "Refunded";

export const usePreorder = (id: bigint) =>
  useQuery({
    queryKey: ["preorder", String(id)],
    queryFn: () => market().preorder(id),
    refetchInterval: (q) => (over(q.state.data) || q.state.data === null ? false : LOOK_EVERY),
  });

export const usePlace = (id: bigint, person: string | undefined, orders: number) =>
  useQuery({
    queryKey: ["place", String(id), person, orders > 0],
    queryFn: () => market().placeOf(id, person!),
    enabled: !!person && orders > 0,
  });

/** Whether a place's refund has actually landed, not just been decided. */
export const useRefunded = (p: Preorder, place: number | null) =>
  useQuery({
    queryKey: ["refunded", String(p.id), place],
    queryFn: async () => !!(await market().place(p.id, place!))?.refunded,
    enabled: !!place && p.status === "Refunded",
    refetchInterval: (q) => (q.state.data ? false : LOOK_EVERY),
  }).data ?? false;

export type Asked = { place: number; group: number; answered: boolean; came: boolean | null };

/** Everyone asked so far, with what they said once it's opened. */
export const useAsked = (p: Preorder | null | undefined) =>
  useQuery({
    queryKey: ["asked", String(p?.id), p?.batches, p?.sealed, p?.yes, p?.no, p?.status],
    queryFn: async (): Promise<Asked[]> => {
      const groups = await Promise.all(
        Array.from({ length: p!.batches }, (_, i) => market().batch(p!.id, i + 1)),
      );
      return Promise.all(
        groups.flatMap((g, i) =>
          (g?.places ?? []).map(async (place) => {
            const answer = await market().answer(p!.id, place);
            return { place, group: i + 1, answered: !!answer, came: answer?.came ?? null };
          }),
        ),
      );
    },
    enabled: !!p && p.batches > 0,
    placeholderData: (before) => before,
  });

export const useBalance = (person: string | undefined) =>
  useQuery({
    queryKey: ["balance", person],
    queryFn: () => market().balance(person!),
    enabled: !!person,
  });

/** Opens the person's account, then gives it practice money. */
export async function openMine(how: "passkey" | "browser") {
  const key = how === "passkey" ? await newPasskey("Ask Nine practice") : newBrowserKey();
  const me = await market().chain.openAccount(key);
  save({ me });
  return me;
}

/** Finds the account behind a passkey made earlier, on this device or another. */
export async function signIn(): Promise<Person> {
  throw new Error("Not built yet.");
}

/** Forgets who's here. Their passkey stays on the device, so they can come back. */
export function signOut() {
  save({ me: null, runs: {} });
}

export async function openShop(): Promise<Person> {
  const { shop } = saved();
  if (shop) return shop;
  const opened = await market().chain.openAccount(newBrowserKey());
  save({ shop: opened });
  return opened;
}

/** Practice money runs out, so top it up when it would fall short. */
export async function topUp(person: Person, price: bigint) {
  while ((await market().balance(person.address)) < price) await market().money(person.address);
}

const DAY = 86_400;
/** Practice buyers get this long to answer. Real ones get days. */
export const PRACTICE_ANSWER_SECS = 90;

export function dates(orderDays: number, deliverDays: number, answerSecs: number) {
  const now = Math.floor(Date.now() / 1000);
  return {
    order_by: BigInt(now + orderDays * DAY),
    deliver_by: BigInt(now + deliverDays * DAY),
    grace: BigInt(14 * DAY),
    answer_secs: BigInt(answerSecs),
  };
}

/** A preorder for someone to try buying from. This browser plays the shop. */
export async function practicePreorder() {
  const shop = await openShop();
  const { id } = await market().create(shop, {
    item: "Harbour rain jacket",
    shop: "Northgate Goods",
    price: 50n * DOLLAR,
    upfront: 15n * DOLLAR,
    places: 20,
    minimum: 20,
    ...dates(14, 56, PRACTICE_ANSWER_SECS),
  });
  saveRun(id, { practice: true, seller: "shop", fillTo: 10 });
  return id;
}

/** Does whatever is due next, quietly, for as long as the page is open. */
export function useAutopilot(p: Preorder | null | undefined, mine: number | null | undefined) {
  const client = useQueryClient();
  const latest = useRef({ p, mine });
  latest.current = { p, mine };
  const id = p?.id;
  useEffect(() => {
    if (id === undefined) return;
    let stop = false;
    let refunded = false;

    async function step() {
      const { p, mine } = latest.current;
      if (!p) return false;
      const run = saved().runs[String(p.id)];
      if (p.status === "Refunded") {
        if (refunded || !(run || mine)) return false;
        refunded = (await market().refundNext(p)) === 0;
        return !refunded;
      }
      if (p.status === "Open" && run && p.orders < Math.min(run.fillTo, p.terms.places)) {
        await market().fill(p, run.fillTo);
        return true;
      }
      if (p.status === "Asking" && run && !run.answered.includes(p.batches)) {
        const { me } = saved();
        await market().practiceReplies(p, STORIES[run.story].share, me ? [me.address] : []);
        saveRun(p.id, { answered: [...run.answered, p.batches] });
        return true;
      }
      return !!(await market().moveOn(p, Math.floor(Date.now() / 1000)));
    }

    (async () => {
      while (!stop) {
        try {
          if (await step()) {
            await client.invalidateQueries({ queryKey: ["preorder", String(id)] });
            await client.invalidateQueries({ queryKey: ["balance"] });
          }
        } catch (e) {
          // Usually somebody else's browser got there first. Look again.
          if (!(e instanceof ContractError)) console.warn(e);
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
    })();
    return () => {
      stop = true;
    };
  }, [id, client]);
}

const SAID: Record<number, string> = {
  5: "It’s not taking orders any more.",
  6: "The last place just went.",
  7: "You’ve already got a place.",
  9: "It’s still taking orders.",
  16: "Time’s up for answers.",
};

export function sorry(e: unknown) {
  if (e instanceof ContractError) return SAID[e.code] ?? "That can’t be done right now. Try again.";
  if (e instanceof DOMException) return "Your phone didn’t finish that. Try again.";
  if (e instanceof Error && !("isAxiosError" in e)) return e.message;
  return "The connection dropped. Try again.";
}
