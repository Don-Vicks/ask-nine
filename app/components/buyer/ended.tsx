"use client";

// How it ended, and where the money went.
import Link from "next/link";
import type { ReactNode } from "react";
import type { Person } from "@/lib/chain";
import { inUsdc, useRefunded } from "@/lib/live";
import { dollars, needed, type Preorder } from "@/lib/market";
import { FEWEST_ANSWERS } from "@/lib/rules";
import { withoutBond } from "@/lib/words";
import { AccountLine } from "../account";
import { Board } from "../board";
import { MessageShop, pill } from "../contact";
import { News } from "../news";
import { WhatsNext } from "../record";
import { answers, Tally, useEarly, usePart, Went } from "../results";
import { ShopMoney } from "../trail";
import { ButtonLink, day, quietLink, Row, Screen } from "../ui";
import type { Top } from "./shared";

export function Ended({
  p,
  me,
  place,
  top,
  now,
  practice,
  foot,
}: {
  p: Preorder;
  me: Person | null;
  place: number | null;
  top: Top;
  now: number;
  practice: boolean;
  foot: ReactNode;
}) {
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const check = (
    <>
      {!place && !practice && <ButtonLink href="/try">Try a practice preorder</ButtonLink>}
      <Link href={`/p/${p.id}/draw`} className={quietLink}>
        Check who was picked
      </Link>
      {!practice && <WhatsNext p={p} now={now} />}
      {foot}
    </>
  );
  const landed = useRefunded(p, place);
  const early = useEarly(p);
  const bondless = practice && place && withoutBond(p);
  const part = usePart(p, place);
  const own = !practice && place && part && SAID[part];

  if (p.status === "Paid") {
    return (
      <Screen top={top} actions={check}>
        <Tally p={p} />
        <h1 className="text-[32px]">The shop’s been paid</h1>
        <p>
          {p.yes} of {answers(p)} buyers said it came. {needed(answers(p), p.split)} were needed, so {t.shop} got
          the held {dollars(locked * BigInt(p.orders))}.
        </p>
        {early > 0 && <p>The shop said it was delivered {early} days early.</p>}
        <Board p={p} you={place} />
        <Went>
          <Row label="Paid up front, to make them" value={dollars(t.upfront * BigInt(p.orders))} />
          <Row big label="Released when buyers said yes" value={dollars(locked * BigInt(p.orders))} />
          {t.bond > 0n && <Row label="The shop’s bond, given back" value={dollars(t.bond * BigInt(t.places))} />}
        </Went>
        {own && <p>{own}</p>}
        {!practice && place && part !== "yes" && (
          <div className="space-y-2.5">
            <p>Didn’t get yours? Ask {t.shop} about it. This can’t be undone.</p>
            <MessageShop p={p} look={pill} />
          </div>
        )}
        {place && <News p={p} />}
        <ShopMoney p={p} />
      </Screen>
    );
  }

  const back = dollars(p.refund);
  const spent = p.refund < t.price && (
    <Row label="Kept by the shop" value={dollars(t.price - p.refund)} note="You don’t get this part back" />
  );
  if (!p.batches) {
    return (
      <Screen
        top={top}
        actions={
          !practice && (
            <>
              <WhatsNext p={p} now={now} />
              {foot}
            </>
          )
        }
      >
        <h1 className="text-[34px]">
          {place
            ? `${p.refund === t.price ? "All" : "Your"} ${back} is ${landed ? "back with you" : "on its way back"}`
            : `Buyers get ${back} back`}
        </h1>
        <p>{whyOff(p, now)}</p>
        <Board p={p} you={place} />
        {place && spent && <dl>{spent}</dl>}
        {bondless && <p>{bondless}</p>}
        {me && place && <AccountLine me={me} usdc={inUsdc(p)}>{landed ? LANDED : COMING}</AccountLine>}
        {place && <News p={p} />}
      </Screen>
    );
  }
  return (
    <Screen top={top} actions={check}>
      <Tally p={p} />
      <h1 className="text-[34px]">
        {place ? `Your ${back} is ${landed ? "back" : "on its way back"}` : "Buyers got their money back"}
      </h1>
      <p>
        {answers(p) < FEWEST_ANSWERS
          ? `Only ${answers(p)} of the buyers asked gave an answer. That’s too few to pay the shop.`
          : `${p.yes ? `Only ${p.yes} of ${answers(p)}` : `None of the ${answers(p)}`} buyers said it came. The shop needed ${needed(answers(p), p.split)}, so it wasn’t paid.`}
      </p>
      <Board p={p} you={place} />
      {own && <p>{own}</p>}
      {place ? (
        <>
          <dl>
            <Row big label={landed ? "Back in your account" : "Coming back to your account"} value={back} />
            {spent}
          </dl>
          {bondless && <p>{bondless}</p>}
          {me && <AccountLine me={me} usdc={inUsdc(p)}>{landed ? LANDED : COMING}</AccountLine>}
        </>
      ) : (
        <Went>
          <Row
            big
            label="Back to each buyer"
            value={back}
            note={p.refund > locked ? "Includes a share of the shop’s bond" : undefined}
          />
          {p.refund < t.price && <Row label="Kept by the shop, per order" value={dollars(t.price - p.refund)} />}
          <Row label={`Back to all ${p.orders} buyers`} value={dollars(p.refund * BigInt(p.orders))} />
        </Went>
      )}
      {place && <News p={p} />}
    </Screen>
  );
}

const LANDED = "Your refund came back to it.";
const COMING = "Your refund is on its way back to it.";

const SAID: Record<string, string> = {
  yes: "You said yours came.",
  no: "You said yours didn’t come.",
  answered: "Your answer couldn’t be opened, so it wasn’t counted.",
  missed: "You were asked, but your time ran out, so you weren’t counted.",
};

/** It ended before anyone was asked. Stellar doesn't say why, but the dates do. */
function whyOff({ terms: t, orders, round }: Preorder, now: number) {
  if (orders < t.minimum) {
    return now < Number(t.order_by)
      ? `${t.shop} called it off before enough people had ordered.`
      : `${orders} ${orders === 1 ? "person" : "people"} ordered and ${t.shop} needed ${t.minimum}, so it isn’t going ahead.`;
  }
  if (round) return "Nobody could be picked to ask, so everyone gets their held money back.";
  return now < Number(t.deliver_by + t.grace)
    ? `${t.shop} isn’t going ahead with it, so everyone gets their held money back.`
    : `${t.shop} didn’t deliver by ${day(t.deliver_by + t.grace)}, so everyone gets their held money back.`;
}
