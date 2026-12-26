"use client";

// Nine buyers are being asked if theirs came.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Preorder } from "@/lib/market";
import { FEWEST_ANSWERS } from "@/lib/rules";
import { Board } from "../board";
import { isSoon, Rule } from "../results";
import { ShopMoney } from "../trail";
import { left, quietLink, Screen, Small, when } from "../ui";
import { Share } from "./selling";
import { Money } from "./shared";

export function Asking({ p, top, now, practice, orders }: { p: Preorder; top: [ReactNode, ReactNode]; now: number; practice: boolean; orders: ReactNode }) {
  return (
    <Screen
      top={top}
      actions={
        <>
          {!practice && <Remind p={p} />}
          {orders}
          <Link href={`/p/${p.id}/draw`} className={quietLink}>
            See how they were picked
          </Link>
        </>
      }
    >
      <h1 className="text-[32px]">
        {p.batches > 1 ? "Asking more buyers: did it come?" : "Asking nine buyers: did it come?"}
      </h1>
      <p>
        {p.sealed} {p.sealed === 1 ? "has" : "have"} answered.{" "}
        {isSoon(p.closes, now) ? `Results in ${left(Number(p.closes), now)}.` : `They have until ${when(p.closes)}.`}
      </p>
      <Board p={p} />
      <Rule p={p} seller />
      <ShopMoney p={p} seller />
      {!practice && <p>You’re only paid if at least {FEWEST_ANSWERS} answer. A reminder helps.</p>}
      <Money p={p} />
    </Screen>
  );
}

/** For every buyer, because a shop mustn't seem to know who was picked. */
function Remind({ p }: { p: Preorder }) {
  const who = p.batches > 1 ? "more of you were" : "nine of you were";
  return (
    <>
      <Share p={p} words={`${p.terms.item}: ${who} picked to say if your order came. Check if it’s you:`}>
        Remind all your buyers
      </Share>
      <Small>Send it to everyone who ordered. Don’t ask who was picked.</Small>
    </>
  );
}
