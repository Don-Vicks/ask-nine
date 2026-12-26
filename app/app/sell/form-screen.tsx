"use client";

// Where a shop says what it's selling, the price, and how many.
import Link from "next/link";
import type { Dispatch, HTMLAttributes, RefObject, SetStateAction } from "react";
import { Choices, DeliversInput } from "@/components/choice";
import { ContactInput, DescriptionInput, GuideInput, PhotoInput, SizesInput, Wrong } from "@/components/photo-input";
import { Button, Note, Oops, quietLink, Screen, Small } from "@/components/ui";
import { dollars } from "@/lib/market";
import { naira, RATE } from "@/lib/naira";
import type { useReady } from "@/lib/shop";
import { readSizes } from "@/lib/sizes";
import { chanceNote, ENOUGH } from "./chance";
import { type Asked, type Field, type Form, type Left, leftPlaces, type NewTerms } from "./form";
import { Start, Sum } from "./parts";

export function FormScreen({
  form,
  change,
  terms,
  wrong,
  left,
  setLeft,
  more,
  practice,
  usdc,
  details,
  ready,
  busy,
  problem,
  next,
}: {
  form: Form;
  change: (part: Partial<Form>) => void;
  terms: NewTerms;
  wrong: Partial<Record<Asked, string>>;
  left: Left;
  setLeft: Dispatch<SetStateAction<Left>>;
  /** More options, so it can be opened when something in it is wrong. */
  more: RefObject<HTMLDetailsElement | null>;
  practice: boolean;
  /** Whether there's test USDC to be paid in. */
  usdc: boolean;
  /** Whether to ask for a photo and the rest. */
  details: boolean;
  ready: ReturnType<typeof useReady>;
  busy: string;
  problem: string;
  next: () => void;
}) {
  const field = (
    k: Field,
    label: string,
    extra: {
      hint?: string;
      suffix?: string;
      inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
      optional?: boolean;
      /** The id of a line that explains what's typed. */
      about?: string;
    } = {},
  ) => {
    const shown = left[k] && wrong[k];
    return (
      <div>
        <label className="block text-[15px] font-semibold">
          {label}
          {extra.optional && <span className="font-medium text-soft"> (optional)</span>}
          <span
            className={`mt-1 flex h-[54px] items-center rounded-box border-[1.5px] bg-white px-4 text-[17px] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink ${shown ? "border-tom" : "border-line"}`}
          >
            {k === "price" && <span className="mr-0.5">{form.currency}</span>}
            <input
              id={k}
              className="w-full min-w-0 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-soft/80"
              value={form[k]}
              placeholder={extra.hint}
              inputMode={extra.inputMode ?? "numeric"}
              autoComplete={k === "email" ? "email" : "off"}
              maxLength={k === "email" ? 200 : extra.inputMode === "text" ? 60 : k === "price" ? 13 : 8}
              aria-invalid={!!shown}
              aria-describedby={shown ? `${k}-wrong` : extra.about}
              // The sign is already there, in front of what they type.
              onChange={(e) => change({ [k]: k === "price" ? e.target.value.replace(form.currency, "") : e.target.value })}
              onBlur={() => {
                if (form[k]) setLeft((l) => ({ ...l, [k]: true }));
                if (k === "places") change(leftPlaces(form));
              }}
            />
            {extra.suffix}
          </span>
        </label>
        {shown && <Wrong id={`${k}-wrong`}>{shown}</Wrong>}
      </div>
    );
  };
  const places = BigInt(wrong.places ? 0 : terms.places);
  const minimum = BigInt(wrong.minimum || wrong.places ? 0 : terms.minimum);
  const priced = !wrong.price;
  const { price, upfront } = terms;
  const locked = price - upfront;
  const sizes = readSizes(form.sizes);

  return (
    <Screen
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button onClick={next} disabled={!!busy || (!practice && !ready.known)}>
            {busy || (practice || ready.known ? "Next" : "One moment…")}
          </Button>
          {practice ? (
            <Link href="/sell" className={quietLink}>
              Sell something of your own
            </Link>
          ) : (
            <Link href="/sell?practice" className={quietLink}>
              Practise first with pretend buyers
            </Link>
          )}
        </>
      }
    >
      <h1 className="text-[32px]">What are you selling?</h1>
      {practice && <p>This is practice. We’ve filled it in, and pretend buyers will order.</p>}
      {field("item", "Item", { inputMode: "text", hint: "Ankara two-piece" })}
      {field("shop", "Your shop", { inputMode: "text", hint: "The name buyers know" })}
      {details && (
        <PhotoInput
          needed
          value={form.photo}
          note={form.again ? "Choose the photo again. The old one stays with the old preorder." : undefined}
          onChange={(photo) => change({ photo })}
          wrong={left.photo ? wrong.photo : undefined}
        />
      )}
      <div className="space-y-2.5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            {field("price", "Price", { inputMode: "decimal", hint: form.currency === "₦" ? "45,000" : "50", about: priced ? "comes-to" : undefined })}
          </div>
          <div role="group" aria-label="Priced in" className="mt-[27px] grid h-[54px] w-[116px] shrink-0 grid-cols-2 gap-1 rounded-full bg-wall p-1">
            {(["₦", "$"] as const).map((currency) => (
              <button
                key={currency}
                type="button"
                aria-label={currency === "₦" ? "Naira" : "Dollars"}
                aria-pressed={form.currency === currency}
                onClick={() => change({ currency, price: form.price.replace(currency, "").trim() })}
                className="rounded-full text-[17px] font-semibold aria-pressed:bg-ink aria-pressed:text-white"
              >
                {currency}
              </button>
            ))}
          </div>
        </div>
        {priced && (
          <>
            <p id="comes-to">
              {form.currency === "₦" ? (
                <>
                  <b>{dollars(price)}</b>, fixed in dollars. That’s what buyers pay.
                </>
              ) : (
                <>about {naira(price)}</>
              )}
            </p>
            {!wrong.share && (
              <Note>
                <p className="font-semibold">What one order pays you</p>
                <dl className="space-y-1.5">
                  {upfront > 0n && (
                    <Sum label={`Before you deliver, once ${wrong.minimum ? "enough" : terms.minimum} people order`} amount={upfront} />
                  )}
                  <Sum label="After, when buyers say it came" amount={locked} />
                </dl>
              </Note>
            )}
            <Small>
              Naira here is a guide, at the{" "}
              <a href={RATE.link} target="_blank" rel="noreferrer" className="underline">
                {RATE.from}
              </a>
              ’s rate for {RATE.on}: ₦{RATE.naira.toLocaleString("en-NG")} to $1.
            </Small>
          </>
        )}
      </div>
      {usdc && (
        <div className="space-y-2.5">
          <Choices
            id="paidIn"
            label="Paid in"
            value={form.paidIn}
            options={[
              { value: "practice", title: "Practice dollars" },
              { value: "usdc", title: "Circle’s test USDC" },
            ]}
            onChange={(paidIn) => change({ paidIn })}
          />
          <Small>
            {form.paidIn === "usdc"
              ? "Free, and worth nothing. Buyers can send it from their own wallet, or get some here. Practice money can’t pay for this one."
              : "Free, and worth nothing. We give it to buyers when they pay."}
          </Small>
        </div>
      )}
      <div>
        <div className="grid grid-cols-2 gap-x-3">
          {field("places", "How many")}
          {field("orderDays", "Take orders for", { suffix: "days" })}
        </div>
        <div className="mt-1.5 space-y-1.5 text-[14px] text-soft">
          {minimum > 0n && (
            <p>
              It needs {terms.minimum} orders.
              {minimum === places && ` If you offer ${terms.places}, every one must sell.`}
              {minimum === places && form.bonded === "no" && " With no bond, offering more costs you nothing up front."}
            </p>
          )}
          <p>You get sizes when orders close, so a shorter order time gets you cutting sooner.</p>
        </div>
      </div>
      {!practice && ready.failed && (
        <Note>
          <p>We can’t save a photo, sizes or delivery details right now. You can open without them and add them later.</p>
          <button type="button" onClick={() => ready.again()} className="min-h-11 font-semibold underline underline-offset-4">
            Try again
          </button>
        </Note>
      )}
      {details && (
        <>
          <SizesInput
            value={form.sizes}
            onChange={(typed) => change({ sizes: typed })}
            wrong={left.sizes ? wrong.sizes : undefined}
          />
          {sizes.length > 0 && <GuideInput value={form.guide} onChange={(guide) => change({ guide })} />}
          <DeliversInput
            value={form.delivers}
            onChange={(delivers) => change({ delivers })}
            wrong={left.delivers ? wrong.delivers : undefined}
            wrongNote={left.deliversNote ? wrong.deliversNote : undefined}
          />
          <DescriptionInput value={form.description} onChange={(description) => change({ description })} />
          <ContactInput
            needed
            value={form.contact}
            onChange={(contact) => change({ contact })}
            wrong={left.contact ? wrong.contact : undefined}
          />
        </>
      )}
      <section aria-labelledby="start" className="space-y-3.5 pt-3">
        <h2 id="start" className="text-[20px]">Your money to start</h2>
        {field("share", "Paid to you up front", { suffix: "%" })}
        {Number(form.share) > 0 && (
          <>
            <p>
              A bond is your own money, held from the day you open. If it goes ahead and buyers end up refunded, they
              get it. It helps when buyers don’t know you yet.
            </p>
            <Choices
              id="bonded"
              label="Will you put up a bond?"
              value={form.bonded}
              options={[
                {
                  value: "yes",
                  title: "Put up a bond",
                  more: priced && minimum > 0n && Number(form.share) < 50 ? (
                    <Start
                      now={`You put up ${dollars(upfront * places)} of your own now, and get it back when you’re paid.`}
                      at={terms.minimum}
                      cash={upfront * minimum}
                      spent={upfront * places}
                      buyers={`if it goes ahead and they’re refunded, they get all ${dollars(price)} back.`}
                    />
                  ) : (
                    "You put up as much as you get up front. Refunded buyers get everything back."
                  ),
                },
                {
                  value: "no",
                  title: "No bond",
                  more: priced && minimum > 0n && Number(form.share) < 50 ? (
                    <Start
                      now="You put up nothing."
                      at={terms.minimum}
                      cash={upfront * minimum}
                      spent={0n}
                      buyers={`if it goes ahead and they’re refunded, they get ${dollars(locked)} of their ${dollars(price)} back. The other ${dollars(upfront)} isn’t covered.`}
                    />
                  ) : (
                    "The money you get up front is there for fabric. Buyers see it isn’t covered."
                  ),
                },
              ]}
              onChange={(bonded) => change({ bonded })}
              wrong={left.bonded ? wrong.bonded : undefined}
            />
          </>
        )}
      </section>
      <details ref={more}>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">
          More options
        </summary>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3.5 pt-2">
          {field("deliverDays", "Deliver within", { suffix: "days" })}
          {field("minimum", "Goes ahead at", { suffix: "orders" })}
          {!practice && field("answerDays", "Buyers answer in", { suffix: "days" })}
          {details && ready.email && (
            <div className="col-span-2">
              {field("email", "Email, for news about your orders", { inputMode: "email", optional: true })}
            </div>
          )}
        </div>
      </details>
      {priced && !wrong.share && places > 0n && (
        <Note>
          <p className="font-semibold">If all {terms.places} sell</p>
          <dl className="space-y-1.5">
            {upfront > 0n && (
              <Sum label={`You get to make them${wrong.minimum ? "" : `, starting at order ${terms.minimum}`}`} amount={upfront * places} />
            )}
            <Sum label="You get when buyers confirm they came" amount={locked * places} />
            {terms.bond > 0n && <Sum label="Your bond, put up now. Back when you’re paid" amount={terms.bond * places} />}
          </dl>
          {!practice && !wrong.minimum && terms.minimum < ENOUGH && (
            <p>{chanceNote(terms.minimum, terms.bond > 0n)}</p>
          )}
        </Note>
      )}
    </Screen>
  );
}
