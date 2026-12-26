"use client";

import type { ReactNode } from "react";
import { Parcel } from "@/components/parcels";
import { Split } from "@/components/ui";
import { dollars } from "@/lib/market";
import { naira } from "@/lib/naira";
import { price as inBoth } from "@/lib/words";

export function Sum({ label, amount }: { label: string; amount: bigint }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="shrink-0 text-right font-semibold">
        {dollars(amount)}
        <span className="block text-[14px] font-normal text-soft">about {naira(amount)}</span>
      </dd>
    </div>
  );
}

/** What a shop has in hand on the day it goes ahead, and what its buyers are told. */
export function Start({ now, at, cash, spent, buyers }: { now: string; at: number; cash: bigint; spent: bigint; buyers: string }) {
  const hand = cash - spent;
  const lines: [string, ReactNode][] = [
    [
      `At order ${at}:`,
      hand > 0n ? (
        <>you get {dollars(cash)}, so you have <b>{inBoth(hand)}</b> to spend on fabric.</>
      ) : hand === 0n ? (
        <>you get {dollars(cash)}, the same as you put up. That leaves <b>$0</b> extra for fabric.</>
      ) : (
        <>you get {dollars(cash)}. That’s still <b>{inBoth(-hand)}</b> less than you put up.</>
      ),
    ],
    ["Buyers see:", buyers],
  ];
  return (
    <span className="mt-1 block space-y-1.5 text-[15px]">
      <span className="block">{now}</span>
      {lines.map(([when, what]) => (
        <span key={when} className="block">
          <span className="font-semibold">{when}</span> {what}
        </span>
      ))}
    </span>
  );
}

/** What buyers will see, filled in as it's typed. Only on a wide screen. */
export function Preview({
  item,
  shop,
  photo,
  own,
  money,
}: {
  item: string;
  shop: string;
  photo: string | null;
  own: boolean;
  money: { upfront: bigint; locked: bigint; usdc: boolean } | null;
}) {
  return (
    <div className="relative h-full bg-sun">
      {photo ? (
        <img src={photo} alt="" className={`h-full w-full ${own ? "bg-wall object-contain" : "object-cover object-top"}`} />
      ) : (
        <div className="flex h-[62%] items-center justify-center">
          <Parcel state="shut" className="h-52" />
        </div>
      )}
      <div className="absolute bottom-5 left-5 w-[400px] max-w-[calc(100%-40px)] rounded-[24px] bg-white p-6">
        <p className="text-[14px] text-soft">What buyers see</p>
        <div className="mt-1 flex items-baseline justify-between gap-3 text-[22px] font-semibold tracking-[-0.03em]">
          <span className="min-w-0 break-words">{item || "Your item"}</span>
          {money && <span>{dollars(money.upfront + money.locked)}</span>}
        </div>
        <div className="mb-4 flex justify-between gap-3 text-[15px] text-soft">
          <span className="min-w-0 break-words">{shop || "Your shop"}</span>
          {money && <span className="shrink-0">about {naira(money.upfront + money.locked)}</span>}
        </div>
        {money && <p className="-mt-2 mb-4 text-[15px]">Paid in {money.usdc ? "test USDC" : "practice money"}</p>}
        {money && money.upfront > 0n && <Split upfront={money.upfront} locked={money.locked} />}
      </div>
    </div>
  );
}
