"use client";

// Screens both sides see once nine buyers are being asked.
import { type ReactNode, useState } from "react";
import { type Asked, useAsked } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { timeOf } from "@/lib/drand";
import { Doors, type DoorState } from "./doors";
import { left, Screen, useNow, when } from "./ui";

export const answers = (p: Preorder) => p.yes + p.no;

const inOrder = (asked: Asked[]) => [...asked].sort((a, b) => a.place - b.place);
const asks = (n: number) => (n > 9 ? { columns: n > 12 ? 7 : 4, width: "w-[86%]" } : { columns: 3, width: "w-[54%]" });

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
      alt={`${p.yes} doors open, ${p.no} shut`}
      doors={said.map((a) => ({ n: a.place, state: a.came ? "open" : "shut" }))}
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
      alt={`${group.length} doors with their porch lights on`}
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
}: {
  p: Preorder;
  top: [ReactNode, ReactNode?];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const out = timeOf(Number(p.round));
  const { now, late } = useWait(out);
  // Lights wander along the street. It's only a picture: the pick isn't made yet.
  const doors = Array.from({ length: 10 }, (_, i) => {
    const n = Math.floor((i * p.orders) / 10) + 1;
    const state: DoorState = [3, 7].some((k) => (now * k) % 10 === i) ? "asked" : "shut";
    return { n, state };
  });
  return (
    <Screen
      ground="wall"
      top={top}
      actions={actions}
      picture={
        <Doors
          className="mx-auto w-[86%] pt-1"
          columns={5}
          alt="A street of doors, with lights going on and off"
          doors={doors}
        />
      }
    >
      <h1 className="text-[38px]">Picking {p.batches ? "more" : "nine"} buyers</h1>
      <p className="text-lg">
        {p.split
          ? `${p.yes} of ${answers(p)} said it came. That’s too close, so more buyers will be asked.`
          : p.batches > 0
            ? "Not everyone replied, so others are being picked."
            : "It’s been marked as delivered. Nine random buyers will be asked if it came."}
      </p>
      <p className="font-bold">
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
      <h1 className="text-[38px]">Opening the answers</h1>
      <p className="text-lg">
        {stuck ? `This usually takes seconds. Any that won’t open are left out after ${when(last)}. ${LATE}` : late < 20 ? "A few seconds." : `This is taking longer than usual. ${LATE}`}
      </p>
    </Screen>
  );
}
