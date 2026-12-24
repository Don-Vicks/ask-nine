"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type HTMLAttributes, Suspense, useEffect, useRef, useState } from "react";
import { Fingerprint } from "@/components/fingerprint";
import { ContactInput, DescriptionInput, PhotoInput, SizesInput, Wrong } from "@/components/photo-input";
import { EXAMPLE } from "@/lib/example";
import { FEWEST_ANSWERS } from "@/lib/rules";
import { Parcel } from "@/components/parcels";
import { PhoneBar, Stage } from "@/components/stage";
import { Button, day, Note, Oops, quietLink, Row, Screen, Small, Split, useTop } from "@/components/ui";
import { text } from "@/lib/bytes";
import { dates, market, openMine, PRACTICE_ANSWER_SECS, sorry, topUp } from "@/lib/live";
import { DOLLAR, dollars } from "@/lib/market";
import { stockPhoto } from "@/lib/photos";
import { saveRun, useSaved } from "@/lib/saved";
import { contactProblem, readContact } from "@/lib/contact";
import { readSizes, sizesProblem } from "@/lib/sizes";
import { saveListing, session, useReady } from "@/lib/shop";

const EMPTY = {
  item: "",
  shop: "",
  price: "50",
  places: "20",
  minimum: "20",
  orderDays: "14",
  deliverDays: "42",
  share: "30",
  bonded: "yes",
  answerDays: "2",
  email: "",
  description: "",
  photo: "",
  sizes: "",
  contact: "",
};
const PRACTICE = { ...EMPTY, ...EXAMPLE };
type Form = typeof EMPTY;
type Field = Exclude<keyof Form, "description" | "photo" | "bonded">;

const DAY = 86_400;

export default function Page() {
  return (
    <Suspense
      fallback={
        <Stage>
          <Screen>
            <h1 className="text-[34px]">Open a preorder</h1>
            <p>Say what you’re making, the price, and how many. Then share the link with your customers.</p>
          </Screen>
        </Stage>
      }
    >
      <Choose />
    </Suspense>
  );
}

function Choose() {
  const practice = useSearchParams().has("practice");
  return <Sell key={String(practice)} practice={practice} />;
}

function Sell({ practice }: { practice: boolean }) {
  const router = useRouter();
  const client = useQueryClient();
  const { me } = useSaved();
  const ready = useReady();
  const [form, setForm] = useState<Form>(practice ? PRACTICE : EMPTY);
  const [left, setLeft] = useState<Partial<Record<Field, boolean>>>({});
  const [step, setStep] = useState<"form" | "sign" | "check">("form");
  const [made, setMade] = useState<bigint | null>(null);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const more = useRef<HTMLDetailsElement>(null);
  useTop(step, made);

  // The phone's own back button leaves this page. What they typed should still be here after.
  useEffect(() => {
    if (!practice) setForm((f) => ({ ...f, ...lastShop.read(), ...draft.read() }));
  }, [practice]);
  function change(part: Partial<Form>) {
    const next = { ...form, ...part };
    setForm(next);
    if (!practice) draft.write(next);
  }

  const wrong = check(form);
  const price = BigInt(Math.round(Number(form.price) * 100) || 0);
  const upfront = (price * BigInt(Number(form.share) || 0)) / 100n;
  const terms = {
    item: form.item.trim(),
    shop: form.shop.trim(),
    price: price * (DOLLAR / 100n),
    upfront: upfront * (DOLLAR / 100n),
    bond: form.bonded === "yes" ? upfront * (DOLLAR / 100n) : 0n,
    places: Number(form.places),
    minimum: Number(form.minimum),
    ...dates(
      Number(form.orderDays) || 1,
      Number(form.deliverDays) || 2,
      practice ? PRACTICE_ANSWER_SECS : Number(form.answerDays) * DAY,
    ),
  };
  const locked = terms.price - terms.upfront;
  const sizes = readSizes(form.sizes);
  const listing = {
    description: form.description.trim(),
    ...(form.photo && { photo: form.photo }),
    ...(sizes.length && { sizes }),
    ...(form.contact.trim() && { contact: readContact(form.contact) }),
    ...(ready.email && form.email.trim() && { email: form.email.trim() }),
  };
  const extras = !practice && ready.store && Object.values(listing).some(Boolean);

  function next() {
    const first = (Object.keys(EMPTY) as Field[]).find((k) => wrong[k]);
    if (!first) {
      if (me) return setStep("check");
      // Practice needs no fingerprint: a throwaway account in this browser will do.
      if (practice) {
        setBusy("One moment…");
        return void openMine("browser")
          .then(() => setStep("check"), () => setStep("sign"))
          .finally(() => setBusy(""));
      }
      return setStep("sign");
    }
    setLeft(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true])));
    const input = document.getElementById(first);
    if (more.current?.contains(input)) more.current.open = true;
    input?.focus();
  }

  async function open() {
    setBusy("Opening…");
    setProblem("");
    try {
      // Phones only ask for a fingerprint soon after a tap, so this one can't wait
      // until after. If it doesn't work, the preorder still can.
      if (extras) await session(me!).catch(() => {});
      // The bond is practice money too, while Ask Nine is on a test network.
      if (terms.bond > 0n) await topUp(me!, terms.bond * BigInt(terms.places));
      const { id } = await market().create(me!, terms);
      saveRun(id, { practice, seller: "me", fillTo: 0 });
      if (!practice) {
        draft.clear();
        lastShop.write({ shop: form.shop, contact: form.contact });
      }
      if (!extras) return router.push(`/p/${id}`);
      setMade(id);
      await tell(id);
    } catch (e) {
      setProblem(sorry(e));
      setBusy("");
    }
  }

  /** The preorder is open by now, so trying this again never makes a second one. */
  async function tell(id: bigint) {
    setBusy("Saving…");
    setProblem("");
    try {
      await saveListing(me!, id, listing);
      await client.invalidateQueries({ queryKey: ["listing", String(id)] });
      router.push(`/p/${id}`);
    } catch (e) {
      setProblem(sorry(e));
      setBusy("");
    }
  }

  const preview = (
    <Preview
      item={terms.item}
      shop={terms.shop}
      photo={form.photo || (practice ? stockPhoto(terms.item, 1400) : null)}
      money={wrong.price || wrong.share ? null : { upfront: terms.upfront, locked }}
    />
  );

  if (made !== null) {
    return (
      <Stage picture={preview}>
        <Screen
          actions={
            <>
              {problem && <Oops>{problem}</Oops>}
              <Button onClick={() => tell(made)} disabled={!!busy}>
                {busy || "Try again"}
              </Button>
              {!busy && (
                <Link href={`/p/${made}`} className={quietLink}>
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
              : "But your details didn’t save. That’s the photo, sizes, description and how to reach you. People can still order, and you can add these later."}
          </p>
        </Screen>
      </Stage>
    );
  }

  if (step === "sign") {
    return (
      <Stage picture={preview}>
        <Fingerprint back={() => setStep("form")} done={() => setStep("check")}>
          There’s no password. You’ll use it to open a preorder, and to say when it’s delivered.
        </Fingerprint>
      </Stage>
    );
  }

  if (step === "check") {
    return (
      <Stage picture={preview}>
        <Screen
          back={busy ? undefined : () => setStep("form")}
          top={practice ? ["Practice"] : busy ? [""] : undefined}
          actions={
            <>
              {problem && <Oops>{problem}</Oops>}
              <Button icon={practice ? undefined : "finger"} onClick={open} disabled={!!busy}>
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
          <p>You can’t change these later.</p>
          <dl>
            <Row big label={<span className="break-words">{terms.item}</span>} value={dollars(terms.price)} />
            <Row
              label="How many"
              value={terms.places}
              note={`Goes ahead at ${terms.minimum}. Orders close ${day(terms.order_by)}`}
            />
            {!practice && sizes.length > 0 && <Row label="Sizes" value={sizes.join(", ")} note="Buyers pick one when they order" />}
            {!practice && form.contact.trim() && <Row label="Buyers reach you on" value={readContact(form.contact)} />}
            {terms.upfront > 0n && (
              <Row
                label="You get to make it"
                value={`${dollars(terms.upfront)} each`}
                note={`Once ${terms.minimum} people order`}
              />
            )}
            <Row label="You get when buyers confirm" value={`${dollars(locked)} each`} note="Once 7 of the 9 asked say it came. If it’s close, more are asked and two in three decide" />
            {terms.bond > 0n && (
              <Row
                label="Your bond"
                value={dollars(terms.bond * BigInt(terms.places))}
                note={`${dollars(terms.bond)} a place, held from now. Back to you when you’re paid. If buyers are refunded after it goes ahead, each gets ${dollars(terms.bond)} of it. That includes when fewer than ${FEWEST_ANSWERS} answer.`}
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
        </Screen>
      </Stage>
    );
  }

  const field = (
    k: Field,
    label: string,
    extra: {
      hint?: string;
      suffix?: string;
      inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
      optional?: boolean;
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
            {k === "price" && "$"}
            <input
              id={k}
              className="w-full min-w-0 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-soft/80"
              value={form[k]}
              placeholder={extra.hint}
              inputMode={extra.inputMode ?? "numeric"}
              autoComplete={k === "email" ? "email" : "off"}
              maxLength={k === "email" ? 200 : extra.inputMode === "text" ? 60 : 8}
              aria-invalid={!!shown}
              aria-describedby={shown ? `${k}-wrong` : undefined}
              onChange={(e) => change({ [k]: e.target.value })}
              onBlur={() => form[k] && setLeft((l) => ({ ...l, [k]: true }))}
            />
            {extra.suffix}
          </span>
        </label>
        {shown && <Wrong id={`${k}-wrong`}>{shown}</Wrong>}
      </div>
    );
  };
  const places = BigInt(wrong.places ? 0 : terms.places);

  return (
    <Stage steps={<PhoneBar practice={practice} selling />} picture={preview}>
      <Screen
        actions={
          <>
            <Button onClick={next} disabled={!!busy}>
              {busy || "Next"}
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
        <div className="grid grid-cols-2 gap-x-3 gap-y-3.5">
          {field("price", "Price", { inputMode: "decimal" })}
          {field("places", "How many")}
        </div>
        {!practice && ready.store && (
          <>
            <SizesInput
              value={form.sizes}
              onChange={(typed) => change({ sizes: typed })}
              wrong={left.sizes ? wrong.sizes : undefined}
            />
            <PhotoInput value={form.photo} onChange={(photo) => change({ photo })} />
            <DescriptionInput value={form.description} onChange={(description) => change({ description })} />
            <ContactInput
              value={form.contact}
              onChange={(contact) => change({ contact })}
              wrong={left.contact ? wrong.contact : undefined}
            />
          </>
        )}
        <details ref={more}>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">
            More options
          </summary>
          <div className="grid grid-cols-2 gap-x-3 gap-y-3.5 pt-2">
            {field("orderDays", "Take orders for", { suffix: "days" })}
            {field("deliverDays", "Deliver within", { suffix: "days" })}
            {field("minimum", "Goes ahead at", { suffix: "orders" })}
            {field("share", "Paid to you up front", { suffix: "%" })}
            {form.share !== "0" && (
              <label className="col-span-2 flex min-h-11 items-start gap-3 text-base">
                <input
                  type="checkbox"
                  className="mt-1 size-5 accent-ink"
                  checked={form.bonded === "yes"}
                  onChange={(e) => change({ bonded: e.target.checked ? "yes" : "no" })}
                />
                <span>
                  <b>Back it with a bond.</b> You put up the same amount of your own money now. If buyers end up
                  refunded, it pays back what they paid up front, so buyers who don’t know you take less of a risk.
                  You get it back when you’re paid.
                </span>
              </label>
            )}
            {!practice && field("answerDays", "Buyers answer in", { suffix: "days" })}
            {!practice && ready.store && ready.email && (
              <div className="col-span-2">
                {field("email", "Email, for news about your orders", { inputMode: "email", optional: true })}
              </div>
            )}
          </div>
        </details>
        {!wrong.price && !wrong.share && places > 0n && (
          <Note>
            <p className="font-semibold">If all {terms.places} sell</p>
            <dl className="space-y-1.5 font-normal">
              {terms.upfront > 0n && (
                <div className="flex justify-between gap-3">
                  <dt>You get once {terms.minimum} order, to make them</dt>
                  <dd className="font-semibold">{dollars(terms.upfront * places)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt>You get when buyers confirm they came</dt>
                <dd className="font-semibold">{dollars(locked * places)}</dd>
              </div>
              {terms.bond > 0n && (
                <div className="flex justify-between gap-3 text-soft">
                  <dt>Your bond, put up now. Back when you’re paid</dt>
                  <dd className="font-semibold">{dollars(terms.bond * places)}</dd>
                </div>
              )}
            </dl>
            {terms.bond > 0n && (
              <p>
                The bond is as much as you get to make them, so you need that much of your own to start. No spare
                cash? Turn it off in More options. Buyers will see that the first {dollars(terms.upfront)} isn’t covered.
              </p>
            )}
            {!practice && !wrong.minimum && terms.minimum < 40 && (
              <p>At least {FEWEST_ANSWERS} buyers must answer when asked if it came, so plan to remind them.</p>
            )}
          </Note>
        )}
      </Screen>
    </Stage>
  );
}

/** What buyers will see, filled in as it's typed. Only on a wide screen. */
function Preview({
  item,
  shop,
  photo,
  money,
}: {
  item: string;
  shop: string;
  photo: string | null;
  money: { upfront: bigint; locked: bigint } | null;
}) {
  return (
    <div className="relative h-full bg-sun">
      {photo ? (
        <img src={photo} alt="" className="h-full w-full object-cover object-top" />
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
        <p className="mb-4 break-words text-[15px] text-soft">{shop || "Your shop"}</p>
        {money && money.upfront > 0n && <Split {...money} />}
      </div>
    </div>
  );
}

const remember = (key: string, where: () => Storage) => ({
  read(): Partial<Form> {
    try {
      return JSON.parse(where().getItem(key) ?? "{}");
    } catch {
      return {};
    }
  },
  write(part: Partial<Form>) {
    try {
      where().setItem(key, JSON.stringify(part));
    } catch {
      // A private window may refuse. It's still on the screen.
    }
  },
  clear() {
    try {
      where().removeItem(key);
    } catch {
      // Nothing was kept.
    }
  },
});
const draft = remember("ask-nine:draft", () => sessionStorage);
/** So a second preorder doesn't start with typing the shop's name again. */
const lastShop = remember("ask-nine:last-shop", () => localStorage);

function check(form: Form): Partial<Record<Field, string>> {
  const whole = (k: Field, from: number, to: number) =>
    /^\d+$/.test(form[k]) && Number(form[k]) >= from && Number(form[k]) <= to;
  const wrong: Partial<Record<Field, string>> = {};
  // The contract counts bytes, and some letters take more than one.
  for (const k of ["item", "shop"] as const) {
    if (text(form[k].trim()).length > 64) wrong[k] = "That’s a bit long. Shorten it.";
  }
  if (!form.item.trim()) wrong.item = "Say what it is.";
  if (!form.shop.trim()) wrong.shop = "Say who’s selling it.";
  const price = Number(form.price);
  if (!/^\d+(\.\d{1,2})?$/.test(form.price)) wrong.price = "Use numbers, like 49.99.";
  else if (price < 1 || price > 10_000) wrong.price = "From $1 to $10,000.";
  if (!whole("places", 20, 200)) wrong.places = "From 20 to 200.";
  else if (!whole("minimum", 20, Number(form.places)))
    wrong.minimum = form.places === "20" ? "It has to be 20." : `From 20 to ${form.places}.`;
  if (!whole("share", 0, 49)) wrong.share = "From 0 to 49%, so most of it is held.";
  else if (form.bonded === "yes" && (price * Number(form.share) * Number(form.places)) / 100 > 10_000)
    wrong.share = "With a bond, the up-front part for every place can be $10,000 at most for now. Lower it, or turn the bond off.";
  // The contract stops at 90 days, by its own clock. This leaves room for a fast one.
  if (!whole("orderDays", 1, 89)) wrong.orderDays = "From 1 to 89 days.";
  else {
    const close = Number(form.orderDays);
    if (!whole("deliverDays", close + 1, close + 180))
      wrong.deliverDays = `Count from today: ${close + 1} to ${close + 180} days.`;
  }
  const sizes = sizesProblem(readSizes(form.sizes));
  if (sizes) wrong.sizes = sizes;
  const contact = contactProblem(readContact(form.contact));
  if (contact) wrong.contact = contact;
  if (!whole("answerDays", 1, 7)) wrong.answerDays = "From 1 to 7 days.";
  if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) wrong.email = "Check the email address.";
  return wrong;
}
