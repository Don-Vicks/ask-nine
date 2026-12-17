// What this browser remembers: its keys, and the practice preorders it's running.
// Nothing here leaves the browser.
import { useSyncExternalStore } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import type { Person } from "./chain";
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
  /** Who sells: the person here, or the practice shop this browser plays. */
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
};

export type Saved = {
  payer: string;
  me: Person | null;
  shop: Person | null;
  runs: Record<string, Run>;
};

// A new set of contracts starts a clean slate.
const KEY = `ask-nine:${network.market}`;
const EMPTY: Saved = { payer: "", me: null, shop: null, runs: {} };
const listeners = new Set<() => void>();
let cache: Saved | null = null;

export function saved(): Saved {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    // Start again below.
  }
  if (!cache?.payer) {
    cache = { ...EMPTY, payer: Keypair.random().secret() };
    keep();
  }
  return cache!;
}

function keep() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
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
  const before = runs[String(id)] ?? { practice: false, seller: "me", fillTo: 0, story: "most", answered: [], said: {} };
  save({ runs: { ...runs, [String(id)]: { ...before, ...change } } });
}

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const useSaved = () => useSyncExternalStore(listen, saved, () => EMPTY);
