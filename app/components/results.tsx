"use client";

// Screens both sides see once nine buyers are being asked.
import { type ReactNode, useState } from "react";
import { type Asked, useAsked } from "@/lib/live";
import { needed, type Preorder, secondAsk } from "@/lib/market";
import { timeOf } from "@/lib/drand";
import { Parcels } from "./parcels";
import { left, Screen, useNow, when } from "./ui";

export const answers = (p: Preorder) => p.yes + p.no;

const inOrder = (asked: Asked[]) => [...asked].sort((a, b) => a.place - b.place);

/** The rule, said the same way wherever the nine are shown. */
export function Rule({ p, seller = false }: { p: Preorder; seller?: boolean }) {
  const who = seller ? "you" : "the shop";
  return (
    <p className="text-[15px] text-soft">
      {p.split || p.batches > 1
        ? `Two in three yes answers pays ${who}. Otherwise buyers get their money back.`
        : `7 yes pays ${who}. 3 or fewer, and buyers get their money back. In between, ${secondAsk(p.orders)} more are asked.`}
    </p>
  );
}

/** What each buyer who answered said. */
export function Result({ p }: { p: Preorder }) {
  const { data: asked = [] } = useAsked(p);
  const said = inOrder(asked).filter((a) => a.came !== null);
  if (!said.length) return null;
  return (
    <Parcels
      alt={`${p.yes} said it came, ${p.no} said it didn’t`}
      parcels={said.map((a) => ({ n: a.place, state: a.came ? "came" : "missing" }))}
    />
  );
}

/** The group being asked right now. `sure` once it's been looked up properly. */
export function useGroup(p: Preorder) {
  const { data: asked = [] } = useAsked(p);
  const group = asked.filter((a) => a.group === p.batches).map((a) => a.place);
  const sure = group.length > 0;
  // Until then: everyone on the list who isn't in a group we know about.
  const places = sure ? group : p.asked.slice(asked.length);
  return { sure, places: places.sort((a, b) => a - b) };
}

/** Where one buyer stands in the asking. Null until it's been looked up. */
export function usePart(p: Preorder, place: number | null) {
  const { data: asked = [] } = useAsked(p);
  if (!place) return null;
  const mine = asked.find((a) => a.place === place);
  if (!mine) return p.asked.includes(place) ? null : "not picked";
  if (mine.answered) return mine.came === null ? "answered" : mine.came ? "yes" : "no";
  return p.status === "Asking" && mine.group === p.batches ? "picked" : "missed";
}

/** A short time is a countdown. A long one is a date to come back on. */
export const isSoon = (time: bigint | number, now: number) => Number(time) - now < 90 * 60;

/** The group being asked right now. */
export function AskedNow({ p }: { p: Preorder }) {
  const { places: group } = useGroup(p);
  return (
    <Parcels alt={`${group.length} buyers being asked`} parcels={group.map((n) => ({ n, state: "asked" }))} />
  );
}

const LATE = "Your money is safe, and this carries on by itself.";

/** How long we've been waiting for something due at `time`, with this page open. */
function useWait(time: number) {
  const now = useNow();
  const [since] = useState(now);
  return { now, late: now - Math.max(time, since) };
}

/** Between "delivered" and the random number coming out. */
export function Drawing({
  p,
  top,
  actions,
  children,
  seller = false,
}: {
  p: Preorder;
  top: [ReactNode, ReactNode?];
  actions?: ReactNode;
  children?: ReactNode;
  seller?: boolean;
}) {
  const out = timeOf(Number(p.round));
  const { now, late } = useWait(out);
  // Empty places: the pick isn't made until the random number is out.
  const seats = p.split ? secondAsk(p.orders) : 9;
  return (
    <Screen top={top} actions={actions}>
      <h1 className="text-[32px]">Picking {p.batches ? "more" : "nine"} buyers</h1>
      <p>
        {p.split
          ? `${p.yes} of ${answers(p)} said it came. That’s short of 7 but more than 3, so ${secondAsk(p.orders)} more buyers will be asked.`
          : p.batches > 0
            ? "Not everyone replied, so others are being picked."
            : seller
              ? "You said they’re delivered. Nine random buyers will be asked if theirs came."
              : "The shop says it’s delivered. Nine random buyers will be asked if theirs came."}
      </p>
      <Rule p={p} seller={seller} />
      <p className="font-semibold">
        {now < out ? `Ready in ${left(out, now)}` : late < 20 ? "Any second now" : `The random number is late. ${LATE}`}
      </p>
      <Parcels
        alt={`${seats} empty places, waiting for buyers to be picked`}
        parcels={Array.from({ length: seats }, (_, i) => ({ n: i + 1, state: "empty" }))}
      />
      {children}
    </Screen>
  );
}

export function Counting({
  p,
  top,
  actions,
}: {
  p: Preorder;
  top: [ReactNode, ReactNode?];
  actions?: ReactNode;
}) {
  const { now, late } = useWait(Number(p.closes));
  // An answer that won't open holds things up until the contract gives up on it.
  const last = Number(p.closes + p.terms.answer_secs);
  const stuck = p.sealed > 0 && late > 60 && now < last;
  return (
    <Screen top={top} actions={actions}>
      <h1 className="text-[32px]">Opening the answers</h1>
      <Rule p={p} />
      <p>
        {stuck ? `This usually takes seconds. Any that won’t open are left out after ${when(last)}. ${LATE}` : late < 20 ? "A few seconds." : `This is taking longer than usual. ${LATE}`}
      </p>
      <AskedNow p={p} />
    </Screen>
  );
}

/** How it ended and the count, above the headline. */
export const Tally = ({ p }: { p: Preorder }) => (
  <p className="flex items-center gap-3 text-[15px] text-soft">
    <span className={`pop rounded-full px-3 py-1 font-semibold text-white ${p.status === "Paid" ? "bg-yes" : "bg-ink"}`}>
      {p.status === "Paid" ? "Paid" : "Refunded"}
    </span>
    {p.yes} yes, {p.no} no. It needed {needed(answers(p), p.split)}.
  </p>
);

/** Where the money ended up. */
export const Went = ({ children }: { children: ReactNode }) => (
  <div>
    <h2 className="pt-3 text-[20px]">Where the money went</h2>
    <dl>{children}</dl>
  </div>
);
