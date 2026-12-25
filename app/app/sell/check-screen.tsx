"use client";

// Everything they're about to open with, and what can't change after.
import { Button, day, Oops, Row, Screen, Small } from "@/components/ui";
import { dollars } from "@/lib/market";
import { naira } from "@/lib/naira";
import { FEWEST_ANSWERS } from "@/lib/rules";
import type { NewListing } from "@/lib/shop";
import type { Form, NewTerms } from "./form";

export function CheckScreen({
  form,
  terms,
  listing,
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
  return (
    <Screen
      back={busy ? undefined : back}
      top={practice ? ["Practice"] : busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button icon={noFinger ? undefined : "finger"} onClick={open} disabled={!!busy}>
            {busy || "Open for orders"}
          </Button>
          <Small>
            {practice
              ? "This is practice. Pretend buyers will order."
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
              value={dollars(terms.bond * BigInt(terms.places))}
              note={`${dollars(terms.bond)} a place, held from now. Back to you when you’re paid. If buyers are refunded after it goes ahead, each gets ${dollars(terms.bond)} of it. That includes when fewer than ${FEWEST_ANSWERS} answer.`}
            />
          ) : (
            terms.upfront > 0n && (
              <Row label="Your bond" value="None" note={`Buyers see that ${dollars(terms.upfront)} of what they pay isn’t covered`} />
            )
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
