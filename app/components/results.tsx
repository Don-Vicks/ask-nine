"use client";

// Screens both sides see once nine buyers are being asked.
import { type ReactNode, useState } from "react";
import { type Asked, useAsked } from "@/lib/live";
import { needed, type Preorder } from "@/lib/market";
import { timeOf } from "@/lib/drand";
import { Doors, type DoorState } from "./doors";
import { left, Screen, useNow, when } from "./ui";

export const answers = (p: Preorder) => p.yes + p.no;

const inOrder = (asked: Asked[]) => [...asked].sort((a, b) => a.place - b.place);
const asks = (n: number) =>
  n > 9 ? { columns: n > 12 ? 7 : 6, width: "w-[88%]" } : { columns: Math.min(Math.max(n, 1), 5), width: "w-[76%]" };

/** The rule, said the same way wherever the nine are shown. */
export function Rule({ p, seller = false }: { p: Preorder; seller?: boolean }) {
  const who = seller ? "you" : "the shop";
  return (
    <p className="text-[14px] text-soft">
      {p.split || p.batches > 1
        ? `Two in three yes answers pays ${who}. Otherwise buyers get their money back.`
        : `7 yes pays ${who}. 3 or fewer, and buyers get their money back. In between, 12 more are asked.`}
    </p>
  );
}

/** The doors that answered: open if it came, shut if it didn't. */
export function Result({ p, onLight }: { p: Preorder; onLight?: boolean }) {
  const { data: asked = [] } = useAsked(p);
  const said = inOrder(asked).filter((a) => a.came !== null);
  if (!said.length) return null;
  const { columns, width } = asks(said.length);
  return (
    <Doors
      className={`mx-auto pt-2 ${width}`}
      onLight={onLight}
      columns={columns}
      alt={`${p.yes} said it came, ${p.no} said it didn’t`}
      doors={said.map((a) => ({ n: a.place, state: a.came ? "open" : "no" }))}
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

/** The group being asked right now, porch lights on. */
export function AskedNow({ p }: { p: Preorder }) {
  const { places: group } = useGroup(p);
  const { columns, width } = asks(group.length);
  return (
    <Doors
      className={`mx-auto pt-1 ${width}`}
      columns={columns}
      alt={`${group.length} buyers being asked`}
      doors={group.map((n) => ({ n, state: "asked" }))}
    />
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
  // Empty seats: the pick isn't made until the random number is out.
  const seats = p.split ? 12 : 9;
  const doors = Array.from({ length: seats }, (_, i) => ({ n: i + 1, state: "empty" as DoorState }));
  return (
    <Screen
      ground="wall"
      top={top}
      actions={actions}
      picture={
        <Doors
          className={`mx-auto pt-3 ${asks(seats).width}`}
          columns={asks(seats).columns}
          alt={`${seats} empty seats, waiting for buyers to be picked`}
          doors={doors}
        />
      }
    >
      <h1 className="text-[32px]">Picking {p.batches ? "more" : "nine"} buyers</h1>
      <p>
        {p.split
          ? `${p.yes} of ${answers(p)} said it came. That’s short of 7 but more than 3, so up to 12 more buyers will be asked.`
          : p.batches > 0
            ? "Not everyone replied, so others are being picked."
            : seller
              ? "You said they’re delivered. Nine random buyers will be asked if theirs came."
              : "The shop says it’s delivered. Nine random buyers will be asked if theirs came."}
      </p>
      <Rule p={p} seller={seller} />
      <p className="font-mono text-[15px] font-medium">
        {now < out ? `Ready in ${left(out, now)}` : late < 20 ? "Any second now" : `The random number is late. ${LATE}`}
      </p>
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
    <Screen ground="wall" top={top} picture={<AskedNow p={p} />} actions={actions}>
      <h1 className="text-[32px]">Opening the answers</h1>
      <Rule p={p} />
      <p>
        {stuck ? `This usually takes seconds. Any that won’t open are left out after ${when(last)}. ${LATE}` : late < 20 ? "A few seconds." : `This is taking longer than usual. ${LATE}`}
      </p>
    </Screen>
  );
}

/** The count, in one line above the verdict. */
export const Tally = ({ p }: { p: Preorder }) => (
  <div className="flex items-center justify-between gap-3">
    <p className="font-mono text-[12px] tracking-[0.08em] text-soft">
      {p.yes} YES · {p.no} NO · {needed(answers(p), p.split)} NEEDED
    </p>
    {(p.status === "Paid" || p.status === "Refunded") && (
      <span
        aria-hidden
        className="stamp rotate-[-8deg] rounded-[6px] border-[2.5px] border-tom px-2 py-0.5 font-mono text-[14px] font-bold tracking-[0.12em] text-tom"
      >
        {p.status === "Paid" ? "PAID" : "REFUNDED"}
      </span>
    )}
  </div>
);

/** Where the money ended up, as a receipt. */
export const Went = ({ children }: { children: ReactNode }) => (
  <div className="rounded-box border border-rule bg-white px-4 py-1">
    <div className="pt-3 font-mono text-[12px] tracking-[0.08em] text-soft">
      WHERE THE MONEY WENT
    </div>
    <dl>{children}</dl>
  </div>
);

