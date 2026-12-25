"use client";

// Keeps the screens in step with Stellar, and keeps the preorder moving. Any
// browser looking at one does the next step when it's due, whether or not our server is there.
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { preconnect } from "react-dom";
import { EXAMPLE, type Goods, GOODS } from "./example";
import { findPasskey, newBrowserKey, newPasskey, signedBy } from "./account";
import { fromHex, toHex } from "./bytes";
import { addressOf, Chain, ContractError, type Person } from "./chain";
import { DOLLAR, Market, type Terms, type Preorder } from "./market";
import { now as clock } from "./clock";
import network from "./network.json";
import { type Opening, save, type Saved, saved, saveRun, sending, settled, STORIES, useSaved } from "./saved";
import { nudge } from "./shop";
import { keepWarnings, type Trail, traceSeller } from "./trail";

let one: Market | null = null;
export const market = () => (one ??= new Market(new Chain(network, saved().payer)));

const LOOK_EVERY = 3000;
// For screens that say when they can't load. The chain has already tried for half
// a minute by then, so going round again only keeps people waiting.
const SAY_SO = { retry: false, networkMode: "always" } as const;
const over = (p?: Preorder | null) => p?.status === "Paid" || p?.status === "Refunded";

export function usePreorder(id: bigint) {
  // Goes out with the page, so the line to Stellar is open before the code loads.
  preconnect(network.rpc, { crossOrigin: "anonymous" });
  return useQuery({
    queryKey: ["preorder", String(id)],
    queryFn: () => market().preorder(id),
    refetchInterval: (q) => (over(q.state.data) || q.state.data === null ? false : LOOK_EVERY),
    ...SAY_SO,
  });
}

const PAGE = 20;

function useMine(list: "orders" | "sales") {
  const { me } = useSaved();
  const q = useInfiniteQuery({
    queryKey: ["preorder", list, me?.address],
    queryFn: ({ pageParam }) => market()[list](me!.address, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
    enabled: !!me,
    ...SAY_SO,
  });
  return {
    // A new one pushes the rest along, so a later page can repeat the last one.
    ids: q.data && [...new Set(q.data.pages.flat())],
    failed: q.isError,
    more: () => void q.fetchNextPage(),
    hasMore: q.hasNextPage,
  };
}

/** The shop's other preorders, without its practice ones. `more` if there were too many to read. */
export function useRecord(p: Preorder) {
  const { seller } = p.terms;
  return useQuery({
    queryKey: ["record", seller, String(p.id)],
    queryFn: async () => {
      const ids = await market().sales(seller);
      const all = await Promise.all(ids.filter((id) => id !== p.id).map((id) => market().preorder(id)));
      const others = all.filter((o) => !!o && o.terms.answer_secs > PRACTICE_ANSWER_SECS) as Preorder[];
      return { others, more: ids.length === PAGE };
    },
    staleTime: 60_000,
    ...SAY_SO,
  });
}

/** What the person here has bought, newest first. */
export const useOrders = () => useMine("orders");
/** What the person here is selling, newest first. */
export const useSales = () => useMine("sales");

/** Stellar won't take a payment after a minute, so by now one either landed or never will. */
const LANDS_WITHIN = 90;
/** Whether a payment sent then could still land. `looked` is when we last looked for their place. */
const inDoubt = (sent: number | undefined, looked: number) => !!sent && looked / 1000 < sent + LANDS_WITHIN;

export function usePlace(id: bigint, person: string | undefined, orders: number) {
  const sent = useSaved().paying[String(id)];
  return useQuery({
    queryKey: ["place", String(id), person],
    queryFn: async () => {
      const place = await market().placeOf(id, person!);
      if (place) settled(id, true);
      return place;
    },
    enabled: !!person && (orders > 0 || !!sent),
    refetchInterval: (q) => (!q.state.data && inDoubt(sent, q.state.dataUpdatedAt) ? LOOK_EVERY : false),
    // The page and the screen on it both ask this. A second one shouldn't start a failed look over.
    retryOnMount: false,
    ...SAY_SO,
  });
}

/** What became of a payment we lost sight of: still looking for it, or it never went through. */
export function usePayment(id: bigint, person: string | undefined, orders: number) {
  const { data: place, dataUpdatedAt } = usePlace(id, person, orders);
  const sent = useSaved().paying[String(id)];
  if (!sent || place) return null;
  if (inDoubt(sent, dataUpdatedAt)) return "looking";
  return Date.now() / 1000 - sent < 3600 ? "lost" : null;
}

/** Pays for a place, and keeps a note of it until it's known how that went. */
export async function payFor({ id, terms }: Preorder, me: Person) {
  const stillGoing = () => saved().paying[String(id)] && sending(id);
  sending(id);
  // In a crowd it can be sent again and again for minutes.
  const timer = setInterval(stillGoing, 10_000);
  try {
    const { place } = await market().order(id, me, terms.price);
    settled(id, true);
    return place;
  } catch (e) {
    if (tookNothing(e)) settled(id, false);
    else stillGoing();
    throw e;
  } finally {
    clearInterval(timer);
  }
}

/** Whether it's certain no money moved. Error 7 means they already have a place. */
const tookNothing = (e: unknown) =>
  e instanceof ContractError ? e.code !== 7 : e instanceof DOMException || (e instanceof Error && /^(HostError|Stellar didn’t take it)/.test(e.message));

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
    // Asking Stellar already tries for half a minute, and a refund or a payout can land while they're looking.
    ...SAY_SO,
    refetchInterval: 10_000,
  });

/**
 * Opens an account for the person here. If that fails, trying again picks up where it stopped.
 * `quick` is one we open without asking, to practise with. Choosing to carry on without a fingerprint keeps it.
 */
export async function openMine(how: "passkey" | "browser", quick = false): Promise<Person> {
  if (how === "passkey") return finish(saved().opening ?? (await begin()));
  const { me: practised, quick: wasQuick } = saved();
  const me = practised && wasQuick ? practised : await market().chain.openAccount(newBrowserKey());
  save({ me, quick });
  return me;
}

/** Whether they still have to choose how to open their account: they have none, or only one for practice. */
export const mustChoose = ({ me, quick }: Pick<Saved, "me" | "quick">, practice: boolean) => !me || (quick && !practice);

/** Makes the passkey, with the address its account is going to have inside. */
async function begin(): Promise<Opening> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const when = new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const key = await newPasskey(`Ask Nine, ${when}`, market().chain.accountId(salt));
  const opening = { key, salt: toHex(salt) };
  save({ opening });
  return opening;
}

async function finish({ key, salt }: Opening) {
  const me = await market().chain.openAccount(key, fromHex(salt));
  save({ me, quick: false, opening: null });
  return me;
}

/** Finds the account behind a passkey made earlier, on this device or another. */
export async function signIn(): Promise<Person> {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const { credential, inside, signed } = await findPasskey(challenge);
  const { opening } = saved();
  if (opening?.key.kind === "passkey" && opening.key.credential === credential) return finish(opening);

  const address = addressOf(inside);
  const publicKey = address && (await market().chain.accountKey(address));
  if (!publicKey) {
    throw new Error(
      "We can’t find an account for that fingerprint. Finish it on the device you started on, or make a new one.",
    );
  }
  if (!signedBy(publicKey, challenge, signed)) throw new Error("That fingerprint doesn’t open this account.");
  const me: Person = { address, key: { kind: "passkey", credential, publicKey } };
  save({ me, quick: false });
  return me;
}

/** True if signing out would lose this account for good. Ask first. */
export const onlyHere = (me: Person) => me.key.kind === "browser";

/** Forgets who's here. Their passkey stays on the device, so they can come back. */
export function signOut() {
  save({ me: null, quick: false, left: true, runs: {}, paying: {}, paid: {} });
  try {
    // Lets this browser act for them on our server. A copy of it stops working too, if we can say so.
    const token = JSON.parse(localStorage.getItem("ask-nine:session") ?? "null")?.token;
    localStorage.removeItem("ask-nine:session");
    if (token) {
      const headers = { authorization: `Bearer ${token}` };
      fetch("/api/session", { method: "DELETE", headers, keepalive: true }).catch(() => {});
    }
  } catch {
    // Nothing could be kept, so there's nothing to forget.
  }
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
  if ((await market().balance(person.address)) < price) {
    const usual = 120n * DOLLAR;
    await market().money(person.address, price > usual ? price : usual);
  }
}

/** How much one tap adds. */
export const ADD = 100n * DOLLAR;
export const addMoney = (person: Person) => market().money(person.address, ADD);

const OPENING = `ask-nine:${network.market}:opening-preorder`;
/**
 * Opens a preorder once. If the last try never said whether it worked, this looks for what it
 * made before making another, even if they've changed something since: a second one would hold a
 * second bond. One that's been ordered from or called off is one they already know about.
 */
export async function openOnce(me: Person, terms: Terms): Promise<{ id: bigint; before: Preorder | null }> {
  const recent = await market().sales(me.address);
  const last = JSON.parse(localStorage.getItem(OPENING) ?? "null") as { me: string; after: string } | null;
  if (last?.me === me.address) {
    for (const id of recent.filter((id) => id > BigInt(last.after))) {
      const p = await market().preorder(id);
      if (p?.status === "Open" && !p.orders && p.terms.answer_secs > BigInt(PRACTICE_ANSWER_SECS)) {
        localStorage.removeItem(OPENING);
        return { id, before: p };
      }
    }
  }
  const newest = recent.reduce((a, b) => (a > b ? a : b), 0n);
  localStorage.setItem(OPENING, JSON.stringify({ me: me.address, after: String(newest) }));
  const { id } = await market()
    .create(me, terms)
    .catch((e) => {
      if (tookNothing(e)) localStorage.removeItem(OPENING);
      throw e;
    });
  localStorage.removeItem(OPENING);
  return { id, before: null };
}

const DAY = 86_400;
/** Practice buyers get this long to answer. Real ones get days. */
export const PRACTICE_ANSWER_SECS = 90;

export function dates(orderDays: number, deliverDays: number, answerSecs: number) {
  const now = clock();
  return {
    order_by: BigInt(now + orderDays * DAY),
    deliver_by: BigInt(now + deliverDays * DAY),
    grace: BigInt(14 * DAY),
    answer_secs: BigInt(answerSecs),
  };
}

/** What has to happen before someone can practise, in order. */
export const SETTING_UP = ["Opening the shop’s account", "Getting it practice money", "Opening the preorder, with its bond"];

/**
 * A preorder for someone to try buying from. This browser plays the shop. `reached` hears which
 * of SETTING_UP is happening now.
 */
export async function practicePreorder(goods: Goods = GOODS[0], reached: (step: number) => void = () => {}) {
  reached(0);
  const shop = await openShop();
  reached(1);
  const upfront = (goods.price * 3n) / 10n;
  await topUp(shop, 20n * upfront);
  reached(2);
  const { id } = await market().create(shop, {
    item: goods.item,
    shop: EXAMPLE.shop,
    price: goods.price,
    upfront,
    bond: upfront,
    places: 20,
    minimum: 20,
    ...dates(14, 42, PRACTICE_ANSWER_SECS),
  });
  saveRun(id, { practice: true, seller: "shop", fillTo: 10 });
  return id;
}

/**
 * Does whatever is due next, quietly, for as long as the page is open. Plays
 * the other people too, but only in practice.
 */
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
      const { me, runs } = saved();
      const run = runs[String(p.id)]?.practice ? runs[String(p.id)] : null;
      if (p.status === "Refunded") {
        if (refunded || !(run || mine || p.terms.seller === me?.address)) return false;
        refunded = (await market().refundNext(p, mine)) === 0;
        return !refunded;
      }
      if (p.status === "Open" && run && p.orders < Math.min(run.fillTo, p.terms.places)) {
        await market().fill(p, run.fillTo);
        return true;
      }
      if (p.status === "Asking" && run && !run.answered.includes(p.batches)) {
        await market().practiceReplies(p, STORIES[run.story].share, me ? [me.address] : []);
        saveRun(p.id, { answered: [...run.answered, p.batches] });
        return true;
      }
      const moved = await market().moveOn(p, clock());
      if (moved) nudge(p.id);
      return !!moved;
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
  if (e instanceof Error && e.message.startsWith("HostError")) return "That can’t be done right now. Try again.";
  if (e instanceof Error && !("isAxiosError" in e)) return e.message;
  return "The connection dropped. Try again.";
}

/** Who bought each place, read straight from the contract. */
async function buyersOf(p: Preorder) {
  const buyers = new Map<string, number>();
  const places = Array.from({ length: p.orders }, (_, i) => i + 1);
  for (let i = 0; i < places.length; i += 10) {
    const got = await Promise.all(places.slice(i, i + 10).map((n) => market().place(p.id, n)));
    got.forEach((place, j) => place && buyers.set(place.buyer, places[i + j]));
  }
  return buyers;
}

/** Whether the shop's own money paid for any orders. See lib/trail.ts. */
export const useTrail = (p: Preorder | null | undefined) =>
  useQuery({
    queryKey: ["trail", String(p?.id), p?.orders],
    // The site's own record goes back further and one step further. Without a database,
    // the browser reads what the network still keeps.
    queryFn: async ({ client, queryKey }): Promise<Trail> => {
      const before = client.getQueryData<Trail>(queryKey);
      const kept = await fetch(`/api/preorders/${p!.id}/trail`, { signal: AbortSignal.timeout(30_000) })
        .then((r) => (r.ok ? (r.json() as Promise<Trail>) : null))
        .catch(() => null);
      if (kept?.kept) return keepWarnings(before, kept);
      const found = await traceSeller(
        { url: network.rpc, token: network.token },
        p!.terms.seller,
        await buyersOf(p!),
        new Set([network.market, network.practice]),
      );
      return keepWarnings(before, found);
    },
    // We only keep a record of payments in our own dollar.
    enabled: !!p && p.orders > 0 && p.terms.token === network.token,
    // One that couldn't look at everything is worth asking again.
    staleTime: (q) => (q.state.data?.partial ? 0 : 5 * 60_000),
    retry: 1,
  });
