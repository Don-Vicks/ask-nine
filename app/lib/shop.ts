// The things that don't belong on a public network: photos, descriptions,
// delivery addresses and email. They go through this site's own server, which
// checks on Stellar who's asking. Everything about money works without it.
import { useQuery } from "@tanstack/react-query";
import { sign } from "./account";
import { text, toHex } from "./bytes";
import type { Person } from "./chain";
import { sha256 } from "@noble/hashes/sha2.js";

/** What a seller says about an item. Anyone can read it, except the email. */
export type Listing = { description: string; photo: boolean };
export type NewListing = { description: string; /** A JPEG data URL, up to 300 KB. */ photo?: string; email?: string };
/** Where to send it. Only that preorder's seller can read these. */
export type Delivery = { name: string; address: string; phone?: string; email?: string };
/** What the server has been set up to do. */
export type Ready = { store: boolean; email: boolean };

export const photoUrl = (id: bigint) => `/api/preorders/${id}/photo`;

/** What someone signs to prove who they are to the server, good for 5 minutes. */
export const proofOf = (address: string, at: number) => sha256(text(`ask-nine:server|${address}|${at}`));

const KEY = "ask-nine:session";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const answer = await fetch(`/api${path}`, init);
  const body = await answer.json().catch(() => null);
  if (!answer.ok) throw Object.assign(new Error(body?.error ?? "That didn’t save. Try again."), { status: answer.status });
  return body as T;
}

/** One fingerprint, then a month without another. */
async function session(me: Person) {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (kept?.address === me.address && kept.until > Date.now() / 1000 + 60) return kept.token as string;
  } catch {
    // Ask for a new one.
  }
  const at = Math.floor(Date.now() / 1000);
  const signed = await sign(me.key, proofOf(me.address, at));
  const proof = Object.fromEntries(Object.entries(signed).map(([k, v]) => [k, toHex(v)]));
  const made = await call<{ token: string; until: number }>("/session", {
    method: "POST",
    body: JSON.stringify({ address: me.address, at, ...proof }),
  });
  localStorage.setItem(KEY, JSON.stringify({ address: me.address, ...made }));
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
export const myDelivery = (me: Person, id: bigint) => as<Delivery | null>(me, `/preorders/${id}/delivery`);
/** Seller only. In name order, never by place number, so nobody learns who was picked. */
export const getDeliveries = (me: Person, id: bigint) => as<Delivery[]>(me, `/preorders/${id}/deliveries`);
/** Tells the server something may have changed. It looks on Stellar itself, then emails whoever's waiting. */
export const nudge = (id: bigint) => call<{ ok: true }>(`/preorders/${id}/nudge`, { method: "POST" }).catch(() => null);

export const useReady = () =>
  useQuery({ queryKey: ["ready"], queryFn: ready, staleTime: Infinity, retry: false }).data ?? { store: false, email: false };
export const useListing = (id: bigint) =>
  useQuery({ queryKey: ["listing", String(id)], queryFn: () => getListing(id), staleTime: 60_000, retry: false }).data ?? null;
