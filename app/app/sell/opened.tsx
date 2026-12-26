"use client";

// After a preorder has opened, when there's still something to sort out.
import Link from "next/link";
import { Button, day, Oops, quietLink, Row, Screen, Small } from "@/components/ui";
import { inUsdc } from "@/lib/live";
import { dollars, type Terms } from "@/lib/market";
import { naira } from "@/lib/naira";
import { DAY } from "./form";
import { draft } from "./draft";

/** A try that seemed to fail had worked, and they've changed something since. */
export function FirstTry({ terms: t, go }: { terms: Terms; go: () => void }) {
  return (
    <Screen
      actions={
        <>
          <Button onClick={go}>Go to that one</Button>
          <Small>If it’s not what you want, call it off there and open another.</Small>
        </>
      }
    >
      <h1 className="pt-5 text-[32px]">Your first try did open</h1>
      <p>It has the terms you’d chosen then, and they can’t change now. We haven’t opened a second one.</p>
      <dl>
        <Row label="Item" value={<span className="break-words">{t.item}</span>} />
        <Row label="Price" value={dollars(t.price)} note={`In ${inUsdc({ terms: t }) ? "Circle’s test USDC" : "practice dollars"}. About ${naira(t.price)}`} />
        <Row label="How many" value={t.places} />
        <Row label="You get to make it" value={`${dollars(t.upfront)} each`} />
        <Row label="Your bond" value={t.bond > 0n ? dollars(t.bond * BigInt(t.places)) : "None"} />
        <Row label="Goes ahead at" value={`${t.minimum} orders`} />
        <Row label="Orders close" value={day(t.order_by)} />
        <Row label="Deliver by" value={day(t.deliver_by)} />
        <Row label="Buyers get to answer" value={Number(t.answer_secs) === DAY ? "1 day" : `${Number(t.answer_secs) / DAY} days`} />
      </dl>
    </Screen>
  );
}

/** It's open, and its details are being saved, or didn't save. */
export function SaveDetails({ id, busy, problem, again }: { id: bigint; busy: string; problem: string; again: () => void }) {
  return (
    <Screen
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button onClick={again} disabled={!!busy}>
            {busy || "Try again"}
          </Button>
          {!busy && (
            <Link href={`/p/${id}`} onClick={() => draft.clear()} className={quietLink}>
              Carry on without them
            </Link>
          )}
        </>
      }
    >
      <h1 className="pt-5 text-[32px]">Your preorder is open</h1>
      <p>
        {busy
          ? "Now adding your details to it."
          : "But your details didn’t save. That’s the photo, sizes, delivery, description and how to reach you. People can still order, and you can add these later."}
      </p>
    </Screen>
  );
}
