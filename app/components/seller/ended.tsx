"use client";

// How it ended, and where the money went.
import Link from "next/link";
import type { ReactNode } from "react";
import { dollars, needed, type Preorder } from "@/lib/market";
import { FEWEST_ANSWERS } from "@/lib/rules";
import { Board } from "../board";
import { ItemLine } from "../item";
import { answers, Tally, Went } from "../results";
import { ButtonLink, quietLink, Row, Screen, useNow, when } from "../ui";
import { bondBack, bondLine, shared } from "./bond";
import { Money } from "./shared";

export function Ended({ p, practice, orders }: { p: Preorder; practice: boolean; orders: ReactNode }) {
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const all = dollars(locked * BigInt(p.orders));
  const first = dollars(t.upfront * BigInt(p.orders));
  if (p.status === "Paid") {
    return (
      <Screen
        top={[<ItemLine key="item" p={p} />]}
        actions={
          <>
            {!practice && <SellAgain p={p} />}
            <Link href={`/p/${p.id}/draw`} className={quietLink}>
              Check who was picked
            </Link>
            {orders}
          </>
        }
      >
        <Tally p={p} />
        <h1 className="text-[34px]">You’ve been paid {all}</h1>
        <p>
          {p.yes} of {answers(p)} buyers said it came, so the held money is yours.
        </p>
        <Board p={p} />
        <Went>
          <Row label="At the start, to make them" value={first} />
          <Row label="Once buyers said it came" value={all} />
          <Row big label="Paid for the orders" value={dollars(t.price * BigInt(p.orders))} />
          {t.bond > 0n && <Row label="And your bond, back to you" value={dollars(t.bond * BigInt(t.places))} />}
        </Went>
        <Money p={p} />
      </Screen>
    );
  }
  if (!p.asked.length) return <NotGoingAhead p={p} practice={practice} />;
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      actions={
        <>
          {!practice && <SellAgain p={p} />}
          <Link href={`/p/${p.id}/draw`} className={quietLink}>
            Check who was picked
          </Link>
        </>
      }
    >
      <Tally p={p} />
      <h1 className="text-[34px]">
        {answers(p) < FEWEST_ANSWERS ? "Too few buyers answered" : `${p.yes ? `Only ${p.yes}` : "None"} of ${answers(p)} said it came`}
      </h1>
      <p>
        {answers(p) < FEWEST_ANSWERS
          ? `${answers(p)} answered and it takes ${FEWEST_ANSWERS}`
          : `You needed ${needed(answers(p), p.split)}`}
        , so the held {all} goes back to your buyers.
      </p>
      <Board p={p} />
      <Went>
        <Row big label="Back to each buyer" value={dollars(p.refund)} />
        {t.upfront > 0n && <Row label="Yours to keep, from the start" value={first} />}
        {shared(p) ? (
          <Row
            label="Your bond, shared among buyers"
            value={dollars(t.bond * BigInt(p.orders))}
            note={t.places > p.orders ? `The other ${dollars(bondBack(p))}, for places nobody took, came back to you` : undefined}
          />
        ) : (
          t.bond > 0n && <Row label="Your bond, back to you" value={dollars(bondBack(p))} />
        )}
      </Went>
      <Money p={p} />
    </Screen>
  );
}

const SellAgain = ({ p }: { p: Preorder }) => (
  <>
    <ButtonLink href={`/sell?again=${p.id}`}>Sell this again</ButtonLink>
    <Link href="/sell" className={quietLink}>
      Start a different preorder
    </Link>
  </>
);

/** Called off, or about to be: too few orders, the shop gave up, or time ran out. */
export function NotGoingAhead({ p, practice }: { p: Preorder; practice: boolean }) {
  const now = useNow();
  const { terms: t } = p;
  const ahead = p.orders >= t.minimum;
  const bond = bondLine(p);
  const each = dollars(p.status === "Refunded" ? p.refund : ahead ? t.price - t.upfront + t.bond : t.price);
  const buyers = p.orders === 1 ? "Your one buyer gets" : `Your ${p.orders} buyers each get`;
  const late = p.status === "Open" && ahead;
  // Stellar doesn't say it was called off, but only the shop can end it before orders close.
  const off = p.status === "Refunded" && !ahead && now < Number(t.order_by);
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      actions={!practice && <SellAgain p={p} />}
    >
      <h1 className="text-[34px]">
        {late ? "Time ran out" : p.status === "Open" && now > Number(t.order_by) ? "Not enough people ordered" : off ? "You called it off" : "It isn’t going ahead"}
      </h1>
      {late && <p>You had until {when(t.deliver_by + t.grace)} to say they’d been delivered.</p>}
      {!ahead && !off && p.orders > 0 && (
        <p>
          It needed {t.minimum} orders and got {p.orders}.
        </p>
      )}
      <p>
        {p.orders === 0
          ? "Nobody had ordered, so there’s no money to give back."
          : ahead
            ? `${buyers} ${each} back${shared(p) ? ": the held part and your bond" : ", the held part"}.`
            : `${buyers} all ${each} back.`}
      </p>
      {bond && <p>{bond}</p>}
      {ahead && t.upfront > t.bond && (
        <p>The {dollars(t.upfront * BigInt(p.orders))} you got at the start isn’t part of that. Ask Nine can’t take it back from you.</p>
      )}
      <Money p={p} />
    </Screen>
  );
}
