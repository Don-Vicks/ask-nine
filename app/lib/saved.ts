// What this browser remembers: its keys, and the practice preorders it's running.
// Nothing here leaves the browser.
import { useSyncExternalStore } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import type { SavedKey } from "./account";
import type { Person } from "./chain";
import type { Sending } from "./send";
import type { News } from "./shop";
import network from "./network.json";

/** How much of a practice delivery turned up: the share of buyers who say yes. */
export const STORIES = {
  most: { share: 0.9, label: "Nearly all" },
  some: { share: 0.6, label: "About half" },
  few: { share: 0.15, label: "Hardly any" },
};
export type Story = keyof typeof STORIES;

export type Run = {
  /** Pretend people do the rest. False for a real preorder with real people. */
  practice: boolean;
  /** Who sells: the person here, or a shop. In practice, that's the one this browser plays. */
  seller: "me" | "shop";
  /** Keep adding practice buyers until there are this many orders. */
  fillTo: number;
  story: Story;
  /** Groups the practice buyers have already answered in. */
  answered: number[];
  /** A practice buyer the person here is standing in for, while it's being asked. */
  playing?: number;
  /** What the person here said, by group. */
  said: Record<number, boolean>;
  /** What the practice shop told its buyers, and when it sent each parcel, by its stand-in. */
  news?: News[];
  sent?: Record<string, number>;
  /** The size the person here picked when practising. */
  size?: string;
};

/** A passkey that's been made, for an account that isn't open yet. */
export type Opening = { key: SavedKey; salt: string };

export type Saved = {
  payer: string;
  me: Person | null;
  /** `me` was opened by itself to practise with, so ask before using it for a real order or shop. */
  quick: boolean;
  /** Someone has signed out here, so whoever's next may be coming back. */
  left: boolean;
  opening: Opening | null;
  shop: Person | null;
  runs: Record<string, Run>;
  /** When this account last sent a payment we haven't seen land, by preorder. Unix times. */
  paying: Record<string, number>;
  /** When each of its payments went through. */
  paid: Record<string, number>;
  /** Test USDC on its way to a wallet of theirs, until we know it got there. */
  sendingOut: Sending | null;
};

// Everything belongs to one set of contracts. Test networks get wiped, and the app
// can move to another one: accounts from before wouldn't exist there.
const ACCOUNT = `ask-nine:${network.market}:account`;
const PREORDERS = `ask-nine:${network.market}`;
const EMPTY: Saved = { payer: "", me: null, quick: false, left: false, opening: null, shop: null, runs: {}, paying: {}, paid: {}, sendingOut: null };
const listeners = new Set<() => void>();
let cache: Saved | null = null;

export function saved(): Saved {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  cache = load();
  if (!cache.payer) {
    cache = { ...cache, payer: Keypair.random().secret() };
    keep();
  }
  return cache;
}

function load(): Saved {
  const read = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}");
    } catch {
      return {};
    }
  };
  return { ...EMPTY, ...read(PREORDERS), ...read(ACCOUNT) };
}

function keep() {
  const { payer, me, quick, left, opening, shop, runs, paying, paid, sendingOut } = cache!;
  try {
    localStorage.setItem(ACCOUNT, JSON.stringify({ payer, me, quick, left, opening, paying, paid, sendingOut }));
    localStorage.setItem(PREORDERS, JSON.stringify({ shop, runs }));
  } catch {
    // A private window may refuse. It still works until it's closed.
  }
}

export function save(change: Partial<Saved>) {
  cache = { ...saved(), ...change };
  keep();
  for (const tell of listeners) tell();
}

export function saveRun(id: bigint, change: Partial<Run>) {
  const { runs } = saved();
  const before = runs[String(id)] ?? { practice: false, seller: "shop", fillTo: 0, story: "most", answered: [], said: {} };
  save({ runs: { ...runs, [String(id)]: { ...before, ...change } } });
}

/** Notes that a payment is on its way, so a reload or a dropped connection isn't taken for never having paid. */
export const sending = (id: bigint) => save({ paying: { ...saved().paying, [String(id)]: Date.now() / 1000 } });

/** It isn't on its way any more. `landed` if it went through. */
export function settled(id: bigint, landed: boolean) {
  const { paying, paid } = saved();
  const { [String(id)]: sent, ...rest } = paying;
  if (sent) save({ paying: rest, paid: landed ? { ...paid, [String(id)]: sent } : paid });
}

// Another tab may have just made an account. Saving over it would lose it.
if (typeof window !== "undefined") {
  window.addEventListener("storage", ({ key }) => {
    if (!cache || (key !== null && key !== ACCOUNT && key !== PREORDERS)) return;
    const now = load();
    cache = { ...now, payer: now.payer || cache.payer };
    for (const tell of listeners) tell();
  });
}

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const useSaved = () => useSyncExternalStore(listen, saved, () => EMPTY);
