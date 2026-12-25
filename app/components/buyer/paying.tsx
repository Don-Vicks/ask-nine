"use client";

// Checking what they're about to buy, and paying for it.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { onlyHere, payFor, sorry, topUp, useBalance, usePayment } from "@/lib/live";
import { dollars, type Preorder } from "@/lib/market";
import { naira } from "@/lib/naira";
import { saveRun, useSaved } from "@/lib/saved";
import { nudge, useListing } from "@/lib/shop";
import { keepTold } from "../delivery-form";
import { ItemThumb } from "../item";
import { Button, day, left, Note, Oops, Row, Screen, Small } from "../ui";
import { type Details, send } from "./shared";

export function Pay({
  p,
  me,
  stop,
  practice,
  details,
  back,
}: {
  p: Preorder;
  me: Person;
  stop: string | null;
  practice: boolean;
  details: Details | null;
  back: () => void;
}) {
  const client = useQueryClient();
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const { data: balance } = useBalance(me.address);
  const run = useSaved().runs[String(p.id)];
  const listing = useListing(p.id);
  const payment = usePayment(p.id, me.address, p.orders);
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const size = practice ? run?.size : details?.draft.size;

  async function pay() {
    let crowd: ReturnType<typeof setTimeout> | undefined;
    setProblem("");
    try {
      setBusy("Getting your practice money…");
      await topUp(me, t.price);
      setBusy("Paying…");
      crowd = setTimeout(() => setBusy("Others are ordering too. Hold on…"), 15_000);
      // Until it's saved, the order screen asks for it again. That covers a
      // closed tab, and a payment that went through after we lost touch.
      if (!practice) keepTold(p.id, me.address, "nothing");
      details?.setGoing(true);
      const place = await payFor(p, me);
      clearTimeout(crowd);
      if (details) {
        setBusy("Paid. Sending the shop your address…");
        await send(p.id, me, details).catch(() => {});
      }
      details?.setGoing(false);
      if (!practice) nudge(p.id, place);
      client.setQueryData(["place", String(p.id), me.address], place);
      if (run?.practice) saveRun(p.id, { fillTo: t.places });
    } catch (e) {
      clearTimeout(crowd);
      details?.setGoing(false);
      setProblem(sorry(e));
      setBusy("");
    }
    await client.invalidateQueries();
  }

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      next={
        <>
          {payment === "looking" && !busy ? (
            <Checking />
          ) : (
            <>
              {payment === "lost" && !busy ? <Lost /> : problem && <Oops>{problem}</Oops>}
              <Small>You can’t change your mind once you pay. If only yours goes missing, the shop is still paid.</Small>
              <Button icon={onlyHere(me) ? undefined : "finger"} onClick={pay} disabled={!!busy || !!stop}>
                {busy || stop || `Pay ${dollars(t.price)}`}
              </Button>
            </>
          )}
        </>
      }
    >
      <h1 className="text-[32px]">Check and pay</h1>
      <div className="flex items-center gap-4">
        <ItemThumb p={p} />
        <p className="min-w-0 leading-snug">
          <b className="block break-words text-[20px] font-semibold tracking-[-0.02em]">{t.item}</b>
          {size && <span className="block">Size {size}</span>}
          <span className="block break-words text-[15px] text-soft">{t.shop}</span>
        </p>
      </div>
      <dl>
        <Row big label="You pay" value={dollars(t.price)} note={`About ${naira(t.price)}`} />
        <Row
          label="In your Stellar account"
          value={balance === undefined ? "…" : dollars(balance)}
          note={
            balance === undefined || balance >= t.price
              ? `Practice money.${balance === undefined ? "" : ` ${dollars(balance - t.price)} left after this.`}`
              : `${practice && onlyHere(me) ? "We opened this for you, in this browser. " : ""}We’ll add practice money when you pay.`
          }
        />
        {listing?.delivery && (
          <Row
            label="Delivery"
            value={listing.delivery.included ? "Included" : "Not included"}
            note={listing.delivery.included ? listing.delivery.note : `You pay for it: ${listing.delivery.note}`}
          />
        )}
        {t.upfront > 0n && (
          <Row
            label="To the shop"
            value={dollars(t.upfront)}
            note={
              t.bond >= t.upfront
                ? "The shop’s bond pays this back if buyers are refunded."
                : "You won’t get this back once it goes ahead, even if the shop cancels."
            }
          />
        )}
        <Row label="Held until buyers confirm" value={dollars(locked)} note="Yours back if buyers say it didn’t come" />
        <Row label="Arrives by" value={day(t.deliver_by)} />
        {!practice && (
          <Row
            label="Time to answer"
            value={left(Number(t.answer_secs), 0)}
            note={`You may be asked if it came, around ${day(t.deliver_by)}`}
          />
        )}
      </dl>
      <Note>
        <p>
          If fewer than {t.minimum} people order by {day(t.order_by)}, you get all {dollars(t.price)} back.
        </p>
      </Note>
    </Screen>
  );
}

/** In place of the button, while a payment could still turn up. */
export const Checking = () => (
  <>
    <Button disabled>Checking your payment…</Button>
    <Small>This can take a minute or two. You won’t be charged twice.</Small>
  </>
);

export const Lost = () => <Oops>Your payment didn’t go through, and no money was taken. You can try again.</Oops>;
