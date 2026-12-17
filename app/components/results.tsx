"use client";

// Screens both sides see once nine buyers are being asked.
import type { ReactNode } from "react";
import { type Asked, useAsked } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { timeOf } from "@/lib/drand";
import { Doors, type DoorState } from "./doors";
import { left, Screen, useNow } from "./ui";

export const answers = (p: Preorder) => p.yes + p.no;

const inOrder = (asked: Asked[]) => [...asked].sort((a, b) => a.place - b.place);
const asks = (n: number) => (n > 9 ? { columns: n > 12 ? 7 : 4, width: "w-[86%]" } : { columns: 3, width: "w-[70%]" });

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

/** Between "delivered" and the random number coming out. */
export function Drawing({ p, top }: { p: Preorder; top: [ReactNode, ReactNode?] }) {
  const now = useNow();
  const out = timeOf(Number(p.round));
  // Lights wander along the street. It's only a picture: the pick isn't made yet.
  const doors = Array.from({ length: 20 }, (_, i) => {
    const n = Math.floor((i * p.orders) / 20) + 1;
    const state: DoorState = [7, 11, 13].some((k) => (now * k) % 20 === i) ? "asked" : "shut";
    return { n, state };
  });
  return (
    <Screen ground="wall" top={top} picture={
        <Doors
          className="mx-auto w-[86%] pt-1"
          columns={5}
          alt="A street of doors, with lights going on and off"
          doors={doors}
        />
      }>
      <h1 className="text-[38px]">
        {now < out ? `Picking in ${left(out, now)}` : "Picking now"}
      </h1>
      {p.split ? (
        <p>
          {p.yes} of {answers(p)} said it came. That’s too close to call, so we’re asking more buyers.
        </p>
      ) : p.batches > 0 ? (
        <p>Not everyone replied, so other buyers are being picked in their place.</p>
      ) : (
        <p>The seller says everyone has theirs. Nine buyers will be asked if that’s true.</p>
      )}
      <p>
        They’re picked by a public random number that doesn’t exist yet. Nobody can know who it’ll be: not
        the seller, and not us.
      </p>
    </Screen>
  );
}

export function Counting({ p, top }: { p: Preorder; top: [ReactNode, ReactNode?] }) {
  return (
    <Screen ground="wall" top={top} picture={<AskedNow p={p} />}>
      <h1 className="text-[38px]">Opening the answers</h1>
      <p>Time’s up. Every answer was sealed until now, so they’re all being opened together.</p>
    </Screen>
  );
}
