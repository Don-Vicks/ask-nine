// The things that don't belong on a public network: photos, descriptions,
// delivery addresses and email. They go through this site's own server, which
// checks on Stellar who's asking. Everything about money works without it.
import { useQuery } from "@tanstack/react-query";
import { sign } from "./account.ts";
import { toHex } from "./bytes.ts";
import { now, setClock } from "./clock.ts";
import type { Person } from "./chain.ts";
import { proofOf } from "./server/proof.ts";

/** What a seller says about an item. Anyone can read it, except the email. */
export type Listing = { description: string; photo: boolean; /** Empty when it comes in one size. */ sizes: string[]; /** How buyers reach the shop: see contact.ts. Empty if it hasn't said. */ contact: string; /** What the sizes measure. */ guide: string; /** Null on ones opened before shops were asked. */ delivery: Delivers | null };
/** Who pays to get it to the buyer. `note` is where it goes, or roughly what a rider costs. */
export type Delivers = { included: boolean; note: string };
export const LONGEST_GUIDE = 160;
export const LONGEST_DELIVERS = 80;
export type NewListing = {
  description: string;
  /** A JPEG data URL, up to 300 KB. Leave it out to keep the one that's there. */
  photo?: string;
  /** Leave them out to keep the ones that are there. */
  sizes?: string[];
  /** Leave these out to keep the ones that are there. Empty takes them away. */
  contact?: string;
  guide?: string;
  delivery?: Delivers;
  email?: string;
};
/** Where to send it. Only that preorder's seller can read these. */
export type Delivery = { name: string; address: string; phone?: string; email?: string; size?: string };
/**
 * One line of the shop's list. `ref` stands in for the buyer: it lets the shop tick
 * a parcel off without learning which account, and so which place, it belongs to.
 */
export type Parcel = Omit<Delivery, "email"> & { ref: string; /** When the shop sent it, as a unix time. */ sent: number | null; /** The buyer says it's sent and hasn't come. */ late: boolean };
/** The shop's whole list. `here` is how many say theirs has come: only a total, without names. */
export type Parcels = { parcels: Parcel[]; here: number };
/** What a buyer gave, when theirs was sent, and what they've told the shop about it since. */
export type MyDelivery = Delivery & Pick<Parcel, "sent"> & { arrived: boolean | null };
/** What the server has been set up to do. */
export type Ready = { store: boolean; email: boolean; /** The key notifications come from. Null when they can't be sent. */ bell: string | null };

export const photoUrl = (id: bigint) => `/api/preorders/${id}/photo`;
/** The photo on one update. */
export const newsPhotoUrl = (id: bigint, { at }: Pick<News, "at">) => `${photoUrl(id)}?news=${at}`;
/** A reminder for a phone's own calendar. */
export const calendarUrl = (id: bigint) => `/api/preorders/${id}/calendar`;

export { proofOf };

const KEY = "ask-nine:session";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  // A slow answer should end in "try again", not an endless wait.
  const answer = await fetch(`/api${path}`, { signal: AbortSignal.timeout(30_000), ...init }).catch(() => {
    throw new Error("That took too long, or the connection dropped. Try again.");
  });
  setClock(answer.headers.get("date"));
  const body = await answer.json().catch(() => null);
  if (!answer.ok) throw Object.assign(new Error(body?.error ?? "That didn’t work. Try again."), { status: answer.status });
  return body as T;
}

const asking = new Map<string, Promise<string>>();
/**
 * One fingerprint, then a month without another. Two requests at once share it.
 * Call it early to get the fingerprint out of the way.
 */
export async function session(me: Person) {
  const already = kept(me) ?? asking.get(me.address);
  if (already) return already;
  const next = ask(me).finally(() => asking.delete(me.address));
  asking.set(me.address, next);
  return next;
}

function kept(me: Person) {
  try {
    const last = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (last?.address === me.address && last.until > now() + 60) return last.token as string;
  } catch {
    // Ask for a new one.
  }
  return null;
}

async function ask(me: Person) {
  // Our server's time, which it checks this against. A slow phone would look like an old proof.
  const at = now();
  const signed = await sign(me.key, proofOf(me.address, at));
  const proof = Object.fromEntries(Object.entries(signed).map(([k, v]) => [k, toHex(v)]));
  const made = await call<{ token: string; until: number }>("/session", {
    method: "POST",
    body: JSON.stringify({ address: me.address, at, ...proof }),
  });
  try {
    localStorage.setItem(KEY, JSON.stringify({ address: me.address, ...made }));
  } catch {
    // A private window may refuse. It'll ask for a fingerprint each time.
  }
  return made.token;
}

async function as<T>(me: Person, path: string, method = "GET", body?: unknown, again = true): Promise<T> {
  try {
    return await call<T>(path, {
      method,
      headers: { authorization: `Bearer ${await session(me)}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (!again || (e as { status?: number }).status !== 401) throw e;
    localStorage.removeItem(KEY);
    return as(me, path, method, body, false);
  }
}

export const ready = () => call<Ready>("/ready");
export const getListing = (id: bigint) => call<Listing | null>(`/preorders/${id}`);
export const saveListing = (me: Person, id: bigint, listing: NewListing) =>
  as<{ ok: true }>(me, `/preorders/${id}`, "PUT", listing);
export const saveDelivery = (me: Person, id: bigint, to: Delivery) =>
  as<{ ok: true }>(me, `/preorders/${id}/delivery`, "PUT", to);
/** What this buyer gave, so they can check or change it. */
export const myDelivery = (me: Person, id: bigint) => as<MyDelivery | null>(me, `/preorders/${id}/delivery`);
/** Tells the shop whether a parcel it sent has come. It isn't the vote, and it moves no money. */
export const sayArrived = (me: Person, id: bigint, arrived: boolean) =>
  as<{ ok: true }>(me, `/preorders/${id}/arrived`, "PUT", { arrived });
/** The same, but only if this browser can ask without a fingerprint. Null if it can't. */
export const peekDelivery = async (me: Person, id: bigint) => (kept(me) ? { mine: await myDelivery(me, id) } : null);
export const saveBell = (me: Person, id: bigint, reach: object) =>
  as<{ ok: true }>(me, `/preorders/${id}/bell`, "PUT", reach);

const bellKey = (id: bigint, me: Person) => `ask-nine:bell:${id}:${me.address}`;
/** What this browser can do about telling someone what happens to a preorder. */
export function bellState(id: bigint, me: Person): "on" | "off" | "blocked" | "home-screen" | "no" {
  if (!("PushManager" in window) || !("serviceWorker" in navigator)) {
    // An iPhone only allows it for sites added to the Home Screen.
    return /iPhone|iPad/.test(navigator.userAgent) ? "home-screen" : "no";
  }
  if (Notification.permission === "denied") return "blocked";
  try {
    return Notification.permission === "granted" && localStorage.getItem(bellKey(id, me)) ? "on" : "off";
  } catch {
    return "off";
  }
}
let turning: Promise<unknown> = Promise.resolve();
/**
 * Asks the person, then tells our server where this browser can be reached. One at a
 * time: two at once each get an address, and the browser drops the first.
 */
export function turnOnBell(me: Person, id: bigint, key: string) {
  const next = turning.catch(() => {}).then(() => (bellState(id, me) === "on" ? undefined : signUp(me, id, key)));
  turning = next;
  return next;
}
async function signUp(me: Person, id: bigint, key: string) {
  if ((await Notification.requestPermission()) !== "granted") return;
  // The browser asks its own maker for an address, which usually takes a few seconds and can take for ever.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_, no) => {
    timer = setTimeout(() => no(new Error("Your browser is taking too long to turn notifications on. Try again.")), 45_000);
  });
  const { endpoint, keys } = await Promise.race([address(key), tooLong]).finally(() => clearTimeout(timer));
  await saveBell(me, id, { endpoint, ...keys, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  try {
    localStorage.setItem(bellKey(id, me), "on");
  } catch {
    // It still works. This browser just won't remember that it does.
  }
}
/** Where this browser can be reached. */
async function address(key: string) {
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const from = { userVisibleOnly: true, applicationServerKey: key };
  // One made with an older key can't be reached any more.
  const reach = await pushManager.subscribe(from).catch(async () => {
    await (await pushManager.getSubscription())?.unsubscribe();
    return pushManager.subscribe(from);
  });
  return reach.toJSON();
}
/** Whether this person has said yes to notifications here before, and is still signed in. No need to ask twice. */
export const saidYes = (me: Person) => "Notification" in window && Notification.permission === "granted" && saidWho(me);
/** Whether our server can be asked things without another fingerprint. */
export const saidWho = (me: Person) => !!kept(me);
/**
 * Seller only. In name order, never by place number, so nobody learns who was picked. It opens once every
 * buyer has given an address, or an hour after orders close. Before that it's refused, with how long is left.
 */
export const getDeliveries = (me: Person, id: bigint) => as<Parcels>(me, `/preorders/${id}/deliveries`);
export const markSent = (me: Person, id: bigint, refs: string[], sent: boolean) =>
  as<{ ok: true }>(me, `/preorders/${id}/deliveries`, "PUT", { refs, sent });
export const LONGEST_NEWS = 280;
/** Something the shop told its buyers. `at` is in milliseconds. */
export type News = { at: number; words: string; photo?: boolean };
/** Updates, newest first, and how many parcels the shop has ticked off as sent. */
export type Latest = { news: News[]; sent: number };
export const getLatest = (id: bigint) => call<Latest>(`/preorders/${id}/news`);
/** `photo` is a JPEG data URL, like the item's. */
export const postNews = (me: Person, id: bigint, words: string, photo?: string) =>
  as<{ ok: true }>(me, `/preorders/${id}/news`, "POST", { words, photo });
/**
 * Tells the server something may have changed. It looks on Stellar itself, then tells whoever's
 * waiting. `orders` is how many it should see by now: parts of Stellar can be a few seconds behind.
 */
export const nudge = (id: bigint, orders = 0) =>
  call<{ ok: true }>(`/preorders/${id}/nudge`, { method: "POST", body: JSON.stringify({ orders }) }).catch(() => null);

/** What our server can do. `known` is false until it has answered, or failed to. `failed` isn't the same as not set up. */
export function useReady() {
  const q = useQuery({ queryKey: ["ready"], queryFn: ready, staleTime: Infinity, retry: 3, retryDelay: 1500 });
  return { ...(q.data ?? { store: false, email: false, bell: null }), known: !q.isPending, failed: q.isError, again: q.refetch };
}
function useListingQuery(id: bigint) {
  const { store, known } = useReady();
  const q = useQuery({
    queryKey: ["listing", String(id)],
    queryFn: () => getListing(id),
    enabled: store,
    staleTime: 60_000,
    retry: false,
  });
  return { listing: q.data ?? null, known: known && (!store || !q.isPending), failed: q.isLoadingError, looking: q.isFetching, again: q.refetch };
}
export const useListing = (id: bigint) => useListingQuery(id).listing;
/** The sizes to choose from. `known` is false until our server has said, or failed to. `failed` if it never has. */
export function useSizes(id: bigint) {
  const { listing, ...rest } = useListingQuery(id);
  return { sizes: listing?.sizes ?? NO_SIZES, ...rest };
}
const NO_SIZES: string[] = [];
export const useLatest = (id: bigint) =>
  useQuery({
    queryKey: ["news", String(id)],
    queryFn: () => getLatest(id),
    enabled: useReady().store,
    refetchInterval: 60_000,
    retry: false,
  }).data ?? NOTHING_YET;
const NOTHING_YET: Latest = { news: [], sent: 0 };
