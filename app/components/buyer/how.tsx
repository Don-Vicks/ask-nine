"use client";

import type { ReactNode } from "react";
import { dollars, secondAsk, type Terms } from "@/lib/market";
import { Parcel } from "../parcels";
import { left, Note, Screen } from "../ui";

/** What each answer from the nine means for the money. */
export function HowDecided({ t, practice, back, actions }: { t: Terms; practice: boolean; back: () => void; actions: ReactNode }) {
  const locked = t.price - t.upfront;
  return (
    <Screen back={back} actions={actions}>
      <h1 className="text-[32px]">How is it decided?</h1>
      <p>
        When the shop says it’s delivered, nine random buyers are asked if theirs came.
        {!practice && ` You’d get ${left(Number(t.answer_secs), 0)} to answer.`}
      </p>
      <div className="grid grid-cols-[60px_1fr] items-center gap-x-4.5 gap-y-5 py-2">
        <Parcel state="came" />
        <Case title="7 or more say yes">The shop gets the held money.</Case>
        <Parcel state="missing" />
        <Case title="3 or fewer say yes">Everyone gets {dollars(locked + t.bond)} back.</Case>
        <Parcel state="asked" />
        <Case title="In between">{secondAsk(t.places)} more buyers are asked.</Case>
      </div>
      <p>
        If only yours goes missing, the shop is still paid. You’d have to sort it out with {t.shop}.
      </p>
      {t.upfront > 0n && t.bond >= t.upfront && (
        <Note>
          <p>
            <b>The {dollars(t.upfront)} is covered.</b> The shop spends it on making your order, but it put up a
            bond of {dollars(t.bond)} a place. If buyers are refunded after it goes ahead, you get that too.
          </p>
        </Note>
      )}
      {t.upfront > t.bond && (
        <Note>
          <p>
            <b>You won’t get {t.bond > 0n ? `all of the ${dollars(t.upfront)}` : `the ${dollars(t.upfront)}`} back.</b>{" "}
            The shop spends it on making your order, and keeps it even if it cancels after going ahead.
            {t.bond > 0n && ` Its bond pays back ${dollars(t.bond)} of it if buyers are refunded.`}
          </p>
        </Note>
      )}
    </Screen>
  );
}

const Case = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h2 className="text-[22px]">{title}</h2>
    <p className="mt-1 text-base text-soft">{children}</p>
  </div>
);
