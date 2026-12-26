"use client";

// What the shop sees. This picks the screen, and each stage has its own file.
import { type ReactNode, useState } from "react";
import type { Person } from "@/lib/chain";
import { PRACTICE_ANSWER_SECS } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { useReady } from "@/lib/shop";
import { ItemLine } from "./item";
import { Counting, Drawing } from "./results";
import { Asking } from "./seller/asked";
import { Ended, NotGoingAhead } from "./seller/ended";
import { Making } from "./seller/making";
import { Selling } from "./seller/selling";
import { useParcels } from "./seller/shared";
import { ToSend } from "./to-send";
import { Held, Oops, quietLink, useNow, useTop } from "./ui";

export function SellerScreen({ p, me }: { p: Preorder; me: Person }) {
  const now = useNow();
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const top: [ReactNode, ReactNode] = [<ItemLine key="item" p={p} />, <Held key="held" amount={locked * BigInt(p.orders)} />];
  const { runs } = useSaved();
  const practice = runs[String(p.id)]?.practice || t.answer_secs <= PRACTICE_ANSWER_SECS;
  const { store } = useReady();
  const parcels = useParcels(p, me, practice);
  const [looking, setLooking] = useState(false);
  useTop(looking);
  const orders = (store || practice) && (
    <>
      {parcels.problem && <Oops>{parcels.problem}</Oops>}
      {parcels.notYet && <p role="status">{parcels.notYet}</p>}
      <button type="button" className={quietLink} disabled={parcels.busy} onClick={async () => setLooking(await parcels.load())}>
        {parcels.busy ? "One moment…" : "See who ordered"}
      </button>
    </>
  );
  if (looking && parcels.list && (p.status === "Asking" || p.status === "Paid")) {
    return <ToSend p={p} parcels={parcels} practice={practice} back={() => setLooking(false)} />;
  }

  if (p.status === "Open") {
    const closed = p.orders === t.places || now > Number(t.order_by);
    if (!closed) return <Selling p={p} me={me} practice={practice} />;
    if (p.orders < t.minimum || now > Number(t.deliver_by + t.grace)) return <NotGoingAhead p={p} practice={practice} />;
    return <Making p={p} me={me} practice={practice} parcels={parcels} />;
  }
  if (p.status === "Drawing") return <Drawing p={p} top={top} seller />;
  if (p.status === "Asking") {
    if (now > Number(p.closes)) return <Counting p={p} top={top} />;
    return <Asking p={p} top={top} now={now} practice={practice} orders={orders} />;
  }
  return <Ended p={p} practice={practice} orders={orders} />;
}
