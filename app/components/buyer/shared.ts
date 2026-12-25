// What the buyer's screens hand to each other.
import type { ReactNode } from "react";
import type { Person } from "@/lib/chain";
import type { Preorder } from "@/lib/market";
import { saveDelivery } from "@/lib/shop";
import { type Draft, keepTold, tidy } from "../delivery-form";

export type Props = {
  p: Preorder;
  me: Person | null;
  place: number | null;
  /** Still finding out if they have a place. */
  looking: boolean;
  selling: boolean;
  practice: boolean;
};
export type Top = [ReactNode, ReactNode?];
/** What they've typed about delivery. BuyerScreen keeps it, so it outlives each step. `going` while they pay and it's sent. */
export type Details = { draft: Draft; change: (draft: Draft) => void; clear: () => void; going: boolean; setGoing: (going: boolean) => void };
/** For someone we can't match to an order: a way to sign in, or word that it didn't help. */
export type Ways = { foot: ReactNode; signIn?: () => void };

/** Sends the shop their address. It's kept until it has gone, so it can be sent again. */
export async function send(id: bigint, me: Person, { draft, clear }: Details) {
  const to = tidy(draft);
  await saveDelivery(me, id, to);
  keepTold(id, me.address, to.email ? "email" : "address");
  clear();
}
