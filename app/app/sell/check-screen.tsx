"use client";

// Everything they're about to open with, and what can't change after.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { SendIn } from "@/components/buyer/usdc";
import { Button, day, Oops, Row, Screen, Small, useTop } from "@/components/ui";
import type { Person } from "@/lib/chain";
import { buyUsdc, sorry, useBalance } from "@/lib/live";
import { dollars } from "@/lib/market";
import { naira } from "@/lib/naira";
import { FEWEST_ANSWERS } from "@/lib/rules";
import type { NewListing } from "@/lib/shop";
import { short } from "@/lib/usdc";
import type { Form, NewTerms } from "./form";

export function CheckScreen({
  form,
  terms,
  listing,
  me,
  usdc,
  inDoubt,
  practice,
  noFinger,
  details,
  busy,
  problem,
  back,
  open,
}: {
  form: Form;
  terms: NewTerms;
  listing: NewListing;
  me: Person | null;
  /** The token, if it opens in Circle's test USDC. */
  usdc?: string;
  /** The last try may have opened, and taken the bond. Being short then isn't news. */
  inDoubt: boolean;
  practice: boolean;
  /** Nothing will ask for a fingerprint, so don't show one. */
  noFinger: boolean;
  /** Whether a photo and the rest go with it. */
  details: boolean;
  busy: string;
  problem: string;
  back: () => void;
  open: () => void;
}) {
  const locked = terms.price - terms.upfront;
  const { sizes = [] } = listing;
  const bond = terms.bond * BigInt(terms.places);
  // Practice money we hand out. Test USDC has to be bought, or sent in.
  const needs = !!usdc && bond > 0n && !inDoubt;
  const { data: balance, isError } = useBalance(needs ? me?.address : undefined, usdc);
  const lacks = balance === undefined ? 0n : short(bond, balance);
  const [sending, setSending] = useState(false);
  const client = useQueryClient();
  const [getting, setGetting] = useState("");
  const [stuck, setStuck] = useState("");
  /** They've started getting some, so say when it's here. */
  const [fetched, setFetched] = useState(false);
  // Phones only ask for a fingerprint soon after a tap. Buying takes too long for that, so it has a button of its own.
  async function get() {
    setStuck("");
    setFetched(true);
    setGetting("Buying it on the test exchange…");
    try {
      await buyUsdc(me!, bond, (step) => step === "moving" && setGetting("Moving it to your account…"));
    } catch (e) {
      setStuck(sorry(e));
    }
    await client.invalidateQueries({ queryKey: ["balance", me!.address] });
    setGetting("");
  }
  useTop(sending && lacks > 0n);
  if (me && sending && lacks > 0n && !busy) return <SendIn me={me} balance={balance ?? 0n} lacks={lacks} back={() => setSending(false)} />;
  return (
    <Screen
      back={busy || getting ? undefined : back}
      top={practice ? ["Practice"] : busy || getting ? [""] : undefined}
      actions={
        <>
          {(stuck || problem) && <Oops>{stuck || problem}</Oops>}
          {lacks > 0n && !busy ? (
            <>
              <Button onClick={get} disabled={!!getting}>
                {getting || `Get ${dollars(lacks)} of test USDC for the bond`}
              </Button>
              {!getting && (
                <Button
                  look="line"
                  onClick={() => {
                    setStuck("");
                    setFetched(true);
                    setSending(true);
                  }}
                >
                  Send it from your own wallet
                </Button>
              )}
            </>
          ) : (
            <>
              {fetched && needs && !busy && !problem && balance !== undefined && (
                <p role="status" className="font-semibold">
                  Your bond is ready. Now you can open.
                </p>
              )}
              {needs && isError && balance === undefined && <Oops>We can’t reach Stellar to check your balance. Trying again.</Oops>}
              <Button
                icon={noFinger ? undefined : "finger"}
                onClick={() => {
                  setSending(false);
                  open();
                }}
                disabled={!!busy || (needs && balance === undefined)}
              >
                {busy || (needs && balance === undefined ? "Checking your balance…" : "Open for orders")}
              </Button>
            </>
          )}
          <Small>
            {practice
              ? "This is practice. Pretend buyers will order."
              : usdc
                ? "Ask Nine is still being tested. The dollars are Circle’s test USDC, which is free and worth nothing."
                : "Ask Nine is still being tested, so the dollars are practice money for now."}
          </Small>
        </>
      }
    >
      <h1 className="text-[32px]">Look right?</h1>
      <section aria-labelledby="fixed">
        <h2 id="fixed" className="text-[20px]">Fixed once you open</h2>
        <dl>
          <Row
            big
            label={<span className="break-words">{terms.item}</span>}
            note={<span className="break-words">From {terms.shop}</span>}
            value={
              <span className="block text-right">
                {dollars(terms.price)}
                <span className="block text-[14px] font-normal tracking-normal text-soft">about {naira(terms.price)}</span>
              </span>
            }
          />
          {!practice && (
            <Row label="Paid in" value={usdc ? "Test USDC" : "Practice dollars"} note={usdc && "From Circle. Practice money can’t pay for it"} />
          )}
          <Row
            label="How many"
            value={terms.places}
            note={`Goes ahead at ${terms.minimum}. Orders close ${day(terms.order_by)}`}
          />
          {terms.upfront > 0n && (
            <Row
              label="You get to make it"
              value={`${dollars(terms.upfront)} each`}
              note={`Once ${terms.minimum} people order`}
            />
          )}
          <Row label="You get when buyers confirm" value={`${dollars(locked)} each`} note="Once 7 of the 9 asked say it came. If it’s close, more are asked and two in three decide" />
          {terms.bond > 0n ? (
            <Row
              label="Your bond"
              value={dollars(bond)}
              note={`${dollars(terms.bond)} a place, held from now. Back to you when you’re paid, or if too few people order. If it goes ahead and you don’t deliver, or buyers don’t confirm, each buyer gets ${dollars(terms.bond)} of it. That includes when fewer than ${FEWEST_ANSWERS} answer.`}
            />
          ) : (
            terms.upfront > 0n && (
              <Row label="Your bond" value="None" note={`Buyers see that ${dollars(terms.upfront)} of what they pay isn’t covered`} />
            )
          )}
          {balance !== undefined && (
            <Row
              label="In your Stellar account"
              value={dollars(balance)}
              note={`Test USDC. ${lacks > 0n ? `You need ${dollars(lacks)} more for the bond. It’s free, and this browser can get it for you.` : "Enough for the bond."}`}
            />
          )}
          <Row
            label="Deliver by"
            value={day(terms.deliver_by)}
            note={`After ${day(terms.deliver_by + terms.grace)}, buyers get ${dollars(locked + terms.bond)} back`}
          />
          {!practice && (
            <Row
              label="Buyers get to answer"
              value={form.answerDays === "1" ? "1 day" : `${Number(form.answerDays)} days`}
            />
          )}
        </dl>
      </section>
      {details && (
        <section aria-labelledby="changes" className="pt-3">
          <h2 id="changes" className="text-[20px]">You can change until someone orders</h2>
          <dl>
            <Row label="Photo" value={<img src={form.photo} alt="Your photo" className="h-28 w-24 rounded-[12px] bg-wall object-contain" />} />
            {sizes.length > 0 && (
              <Row label="Sizes" value="" note={<span className="break-words">{sizes.join(", ")}{listing.guide && `. ${listing.guide}`}</span>} />
            )}
            <Row
              label="Delivery"
              value=""
              note={
                <span className="break-words">
                  {form.delivers.included ? "Included in the price" : "Buyer pays the rider"}
                  {form.delivers.note.trim() && `: ${form.delivers.note.trim()}`}
                </span>
              }
            />
            {listing.description && (
              <Row label="Description" value="" note={<span className="whitespace-pre-line break-words">{listing.description}</span>} />
            )}
            <Row label="Buyers reach you on" value={listing.contact} note="This one you can change until you say they’re delivered" />
          </dl>
        </section>
      )}
    </Screen>
  );
}
