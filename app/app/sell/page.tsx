"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type HTMLAttributes, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { Choices, type DeliversDraft, DeliversInput, deliversProblem, readDelivers } from "@/components/choice";
import { Fingerprint } from "@/components/fingerprint";
import { ContactInput, DescriptionInput, GuideInput, PhotoInput, SizesInput, Wrong } from "@/components/photo-input";
import { EXAMPLE } from "@/lib/example";
import { FEWEST_ANSWERS } from "@/lib/rules";
import { Parcel } from "@/components/parcels";
import { PhoneBar, Stage } from "@/components/stage";
import { Button, day, Note, Oops, quietLink, Row, Screen, Small, Split, useTop } from "@/components/ui";
import { text } from "@/lib/bytes";
import { dates, market, mustChoose, openMine, openOnce, PRACTICE_ANSWER_SECS, sorry, topUp } from "@/lib/live";
import { DOLLAR, dollars, type Preorder, type Terms } from "@/lib/market";
import { fromNaira, naira, RATE } from "@/lib/naira";
import { stockPhoto } from "@/lib/photos";
import { saved, saveRun, useSaved } from "@/lib/saved";
import { contactProblem, readContact } from "@/lib/contact";
import { readSizes, sizesProblem } from "@/lib/sizes";
import { getListing, saveListing, session, useReady } from "@/lib/shop";
import { price as inBoth } from "@/lib/words";

const EMPTY = {
  item: "",
  shop: "",
  photo: "",
  currency: "₦" as "₦" | "$",
  price: "",
  places: "20",
  orderDays: "14",
  sizes: "",
  guide: "",
  delivers: { included: null, note: "" } as DeliversDraft,
  description: "",
  contact: "",
  share: "30",
  bonded: "" as "" | "yes" | "no",
  deliverDays: "42",
  minimum: "20",
  answerDays: "3",
  email: "",
  /** The preorder this one started as a copy of. */
  again: "",
};
type Form = typeof EMPTY;
const PRACTICE: Form = { ...EMPTY, ...EXAMPLE, currency: "$", price: "50", bonded: "yes" };
/** What can be wrong, in the order it's on the screen. Each is the id of the thing to fix. */
const ASKED = [
  "item", "shop", "photo", "price", "places", "orderDays", "sizes", "delivers", "deliversNote", "contact",
  "share", "bonded", "deliverDays", "minimum", "answerDays", "email",
] as const;
type Asked = (typeof ASKED)[number];
type Field = Exclude<Asked, "photo" | "sizes" | "delivers" | "deliversNote" | "contact" | "bonded">;

const CENT = DOLLAR / 100n;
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
  const asked = useSearchParams();
  const practice = asked.has("practice");
  const again = (!practice && /^\d{1,18}$/.exec(asked.get("again") ?? "")?.[0]) || "";
  return <Sell key={`${practice} ${again}`} practice={practice} again={again} />;
}

/** `again` is one of the shop's own that ended, to start from. */
function Sell({ practice, again }: { practice: boolean; again: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const { me } = useSaved();
  const ready = useReady();
  const [form, setForm] = useState<Form>(practice ? PRACTICE : EMPTY);
  // A photo takes a moment to prepare, and they may type meanwhile.
  const latest = useRef(form);
  const [left, setLeft] = useState<Partial<Record<Asked, boolean>>>({});
  const [step, setStep] = useState<"form" | "sign" | "check">("form");
  const [made, setMade] = useState<bigint | null>(null);
  /** An earlier try that did open, with terms they've since changed. */
  const [first, setFirst] = useState<Preorder | null>(null);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const more = useRef<HTMLDetailsElement>(null);
  useTop(step, made);

  // The phone's own back button leaves this page. What they typed should still be here after.
  const [fetching, setFetching] = useState(!!again);
  useEffect(() => {
    if (practice) return;
    const { opened, by, older, ...typed } = draft.read();
    const fill = (part: Partial<Form>) => {
      latest.current = { ...latest.current, ...lastShop.read(), ...part };
      setForm(latest.current);
    };
    let left = false;
    async function start() {
      if (opened && by === saved().me?.address) {
        setFetching(true);
        const id = BigInt(opened);
        // They may have added its details on its own page since.
        const [has, first] = await Promise.all([
          getListing(id).catch(() => null),
          older ? market().preorder(id).catch(() => null) : null,
        ]);
        if (left) return;
        if (!has) {
          // It opened, but this page closed before its details were saved.
          fill(typed);
          return first ? setFirst(first) : setMade(id);
        }
        draft.clear();
      } else if (!opened && (typed.again ?? "") === again) return fill(typed);
      if (!again) return fill({});
      setFetching(true);
      try {
        const { part, whole } = await lastTime(again);
        if (left) return;
        fill(part);
        if (!whole) setProblem("We couldn’t bring back the sizes, delivery and description. Fill those in here, or reload to try again.");
      } catch {
        if (left) return;
        fill({});
        setProblem("We couldn’t bring back the last one. Fill it in here, or reload to try again.");
      }
    }
    void start().finally(() => !left && setFetching(false));
    return () => {
      left = true;
    };
  }, [practice, again]);
  function change(part: Partial<Form>) {
    const next = { ...latest.current, ...part };
    latest.current = next;
    setForm(next);
    if (!practice) draft.write(next);
  }

  // Without somewhere to keep them, there's no asking for a photo or who pays for delivery. Until we
  // know, they're there, so the page doesn't move under someone typing.
  const details = !practice && (ready.store || !ready.known);
  const wrong = check(form, details);
  const price = priceOf(form);
  const upfront = ((price / CENT) * BigInt(Number(form.share) || 0) / 100n) * CENT;
  const terms = {
    item: form.item.trim(),
    shop: form.shop.trim(),
    price,
    upfront,
    bond: form.bonded === "yes" ? upfront : 0n,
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
    ...(sizes.length && { sizes, guide: form.guide.trim() }),
    delivery: readDelivers(form.delivers),
    contact: readContact(form.contact),
    ...(ready.email && form.email.trim() && { email: form.email.trim() }),
  };

  function next() {
    const first = ASKED.find((k) => wrong[k]);
    if (!first) {
      setProblem("");
      if (!mustChoose(saved(), practice)) return setStep("check");
      // Practice needs no fingerprint: a throwaway account in this browser will do.
      if (practice) {
        setBusy("Opening your account…");
        return void openMine("browser", true)
          .then(() => setStep("check"), () => setStep("sign"))
          .finally(() => setBusy(""));
      }
      return setStep("sign");
    }
    setLeft(Object.fromEntries(ASKED.map((k) => [k, true])));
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
      if (details) await session(me!).catch(() => {});
      // The bond is practice money too, while Ask Nine is on a test network.
      if (terms.bond > 0n) await topUp(me!, terms.bond * BigInt(terms.places));
      const full = { ...terms, seller: me!.address, token: market().chain.network.token };
      const { id, before } = practice ? { ...(await market().create(me!, terms)), before: null } : await openOnce(me!, full);
      saveRun(id, { practice, seller: "me", fillTo: 0 });
      const older = !!before && !sameDeal(before.terms, full);
      if (!practice) {
        lastShop.write({ shop: form.shop, contact: form.contact });
        if (details) draft.write({ ...form, opened: String(id), by: me!.address, older });
        else draft.clear();
      }
      if (older) {
        setBusy("");
        return setFirst(before);
      }
      if (!details) return router.push(`/p/${id}`);
      setMade(id);
      await tell(id);
    } catch (e) {
      const said = sorry(e);
      const unsure = !practice && said.startsWith("Stellar is slow right now, so");
      setProblem(unsure ? "We’re not sure it opened. Try again: if it did, you’ll go to it, and there won’t be a second one." : said);
      setBusy("");
    }
  }

  /** The preorder is open by now, so trying this again never makes a second one. */
  async function tell(id: bigint) {
    setBusy("Saving…");
    setProblem("");
    try {
      // If there's one already, it's this one, or something they've added since.
      if (!(await getListing(id))) await saveListing(me!, id, listing);
      draft.clear();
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
      own={!!form.photo}
      money={wrong.price || wrong.share ? null : { upfront: terms.upfront, locked }}
    />
  );

  if (fetching) {
    return (
      <Stage steps={<PhoneBar selling />}>
        <Screen>
          <h1 className="text-[32px]">Bringing back the last one…</h1>
        </Screen>
      </Stage>
    );
  }

  if (first && made === null) {
    const { id, terms: t } = first;
    return (
      <Stage>
        <Screen
          actions={
            <>
              <Button
                onClick={() => {
                  // What's typed here may be about something else by now, so it stays for the next one.
                  if (details && t.item !== terms.item) draft.write(form);
                  if (!details || t.item !== terms.item) return router.push(`/p/${id}`);
                  setMade(id);
                  void tell(id);
                }}
              >
                Go to that one
              </Button>
              <Small>If it’s not what you want, call it off there and open another.</Small>
            </>
          }
        >
          <h1 className="pt-5 text-[32px]">Your first try did open</h1>
          <p>It has the terms you’d chosen then, and they can’t change now. We haven’t opened a second one.</p>
          <dl>
            <Row label="Item" value={<span className="break-words">{t.item}</span>} />
            <Row label="Price" value={dollars(t.price)} note={`About ${naira(t.price)}`} />
            <Row label="How many" value={t.places} />
            <Row label="You get to make it" value={`${dollars(t.upfront)} each`} />
            <Row label="Your bond" value={t.bond > 0n ? dollars(t.bond * BigInt(t.places)) : "None"} />
            <Row label="Goes ahead at" value={`${t.minimum} orders`} />
            <Row label="Orders close" value={day(t.order_by)} />
            <Row label="Deliver by" value={day(t.deliver_by)} />
            <Row label="Buyers get to answer" value={Number(t.answer_secs) === DAY ? "1 day" : `${Number(t.answer_secs) / DAY} days`} />
          </dl>
        </Screen>
      </Stage>
    );
  }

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
                <Link href={`/p/${made}`} onClick={() => draft.clear()} className={quietLink}>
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
  const minimum = BigInt(wrong.minimum || wrong.places ? 0 : terms.minimum);
  const priced = !wrong.price;

  return (
    <Stage steps={<PhoneBar practice={practice} selling />} picture={preview}>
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
            {!practice && !wrong.minimum && terms.minimum < 40 && (
              <p>At least {FEWEST_ANSWERS} buyers must answer when asked if it came, so plan to remind them.</p>
            )}
          </Note>
        )}
      </Screen>
    </Stage>
  );
}

function Sum({ label, amount }: { label: string; amount: bigint }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="shrink-0 text-right font-semibold">
        {dollars(amount)}
        <span className="block text-[14px] font-normal text-soft">about {naira(amount)}</span>
      </dd>
    </div>
  );
}

/** What a shop has in hand on the day it goes ahead, and what its buyers are told. */
function Start({ now, at, cash, spent, buyers }: { now: string; at: number; cash: bigint; spent: bigint; buyers: string }) {
  const hand = cash - spent;
  const lines: [string, ReactNode][] = [
    [
      `At order ${at}:`,
      hand > 0n ? (
        <>you get {dollars(cash)}, so you have <b>{inBoth(hand)}</b> to spend on fabric.</>
      ) : hand === 0n ? (
        <>you get {dollars(cash)}, the same as you put up. That leaves <b>$0</b> extra for fabric.</>
      ) : (
        <>you get {dollars(cash)}. That’s still <b>{inBoth(-hand)}</b> less than you put up.</>
      ),
    ],
    ["Buyers see:", buyers],
  ];
  return (
    <span className="mt-1 block space-y-1.5 text-[15px]">
      <span className="block">{now}</span>
      {lines.map(([when, what]) => (
        <span key={when} className="block">
          <span className="font-semibold">{when}</span> {what}
        </span>
      ))}
    </span>
  );
}

/** What buyers will see, filled in as it's typed. Only on a wide screen. */
function Preview({
  item,
  shop,
  photo,
  own,
  money,
}: {
  item: string;
  shop: string;
  photo: string | null;
  own: boolean;
  money: { upfront: bigint; locked: bigint } | null;
}) {
  return (
    <div className="relative h-full bg-sun">
      {photo ? (
        <img src={photo} alt="" className={`h-full w-full ${own ? "bg-wall object-contain" : "object-cover object-top"}`} />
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
        <div className="mb-4 flex justify-between gap-3 text-[15px] text-soft">
          <span className="min-w-0 break-words">{shop || "Your shop"}</span>
          {money && <span className="shrink-0">about {naira(money.upfront + money.locked)}</span>}
        </div>
        {money && money.upfront > 0n && <Split {...money} />}
      </div>
    </div>
  );
}

/** The dates move a little between one try and the next, so they only have to be close. */
function sameDeal(a: Terms, b: Terms) {
  const close = (one: bigint, two: bigint) => Math.abs(Number(one - two)) < 3600;
  return (
    a.item === b.item &&
    a.shop === b.shop &&
    a.price === b.price &&
    a.places === b.places &&
    a.bond === b.bond &&
    a.upfront === b.upfront &&
    a.minimum === b.minimum &&
    a.answer_secs === b.answer_secs &&
    close(a.order_by, b.order_by) &&
    close(a.deliver_by, b.deliver_by)
  );
}

/**
 * `opened` is the preorder it became, by this account, if its details still have to be saved.
 * `older` if that was an earlier try, with other terms.
 */
type Kept = Partial<Form> & { opened?: string; by?: string; older?: boolean };
const remember = (key: string, where: () => Storage) => ({
  read(): Kept {
    try {
      return JSON.parse(where().getItem(key) ?? "{}");
    } catch {
      return {};
    }
  },
  write(part: Kept) {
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
const draft = remember("ask-nine:new-preorder", () => sessionStorage);
/** So a second preorder doesn't start with typing the shop's name again. */
const lastShop = remember("ask-nine:last-shop", () => localStorage);

/** What to start from when a shop sells something again. Only its own, and nothing about dates it can't still keep to. */
async function lastTime(id: string): Promise<{ part: Partial<Form>; /** False if we couldn't read its details. */ whole: boolean }> {
  const p = await market().preorder(BigInt(id));
  if (!p || p.terms.seller !== saved().me?.address) return { part: {}, whole: true };
  let whole = true;
  const said = await getListing(p.id).catch(() => {
    whole = false;
    return null;
  });
  const { terms: t } = p;
  const part: Partial<Form> = {
    again: id,
    item: t.item,
    shop: t.shop,
    currency: "$",
    price: (Number(t.price) / Number(DOLLAR)).toFixed(2).replace(".00", ""),
    places: String(t.places),
    minimum: String(t.minimum),
    deliverDays: String(Number(EMPTY.orderDays) + Math.round(Number(t.deliver_by - t.order_by) / DAY)),
    share: String(Math.round((Number(t.upfront) / Number(t.price)) * 100)),
    bonded: t.bond > 0n ? "yes" : "no",
    ...(said && {
      sizes: said.sizes.join(", "),
      guide: said.guide,
      description: said.description,
      contact: said.contact,
      ...(said.delivery && { delivers: said.delivery }),
    }),
  };
  return { part, whole };
}

/** What buyers will be charged, in whole cents. Nothing if it isn't a number. */
function priceOf({ currency, price }: Form) {
  // Only the sign of the one they've chosen: "$45,000" can't be taken for naira.
  const plain = price.trim().replace(currency === "₦" ? /^(₦|NGN|N)/i : /^\$/, "").replace(/\s/g, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(plain)) return 0n;
  const typed = Number(plain.replaceAll(",", ""));
  return currency === "₦" ? fromNaira(typed) : BigInt(Math.round(typed * 100)) * CENT;
}

/** `details` if there's somewhere to keep a photo and the rest, so a shop is asked for them. */
function check(form: Form, details: boolean): Partial<Record<Asked, string>> {
  const whole = (k: Field, from: number, to: number) =>
    /^\d+$/.test(form[k]) && Number(form[k]) >= from && Number(form[k]) <= to;
  const wrong: Partial<Record<Asked, string>> = {};
  // The contract counts bytes, and some letters take more than one.
  for (const k of ["item", "shop"] as const) {
    if (text(form[k].trim()).length > 64) wrong[k] = "That’s a bit long. Shorten it.";
  }
  if (!form.item.trim()) wrong.item = "Say what it is.";
  if (!form.shop.trim()) wrong.shop = "Say who’s selling it.";
  const price = priceOf(form);
  const most = 10_000n * DOLLAR;
  if (!form.price.trim()) wrong.price = "Say the price.";
  else if (!price) wrong.price = form.currency === "₦" ? "Use numbers, like 45,000." : "Use numbers, like 49.99.";
  else if (price < DOLLAR || price > most)
    wrong.price = form.currency === "₦" ? `From about ${naira(DOLLAR)} to ${naira(most)}, which is $1 to $10,000.` : "From $1 to $10,000.";
  if (!whole("places", 20, 200)) wrong.places = "From 20 to 200.";
  else if (!whole("minimum", 20, Number(form.places)))
    wrong.minimum = form.places === "20" ? "It has to be 20." : `From 20 to ${form.places}.`;
  if (!whole("share", 0, 49)) wrong.share = "From 0 to 49%, so most of it is held.";
  else if (form.bonded === "yes" && (price * BigInt(form.share) * BigInt(Number(form.places) || 0)) / 100n > most)
    wrong.share = "With a bond, the up-front part for every place can be $10,000 at most for now. Lower it, or choose no bond.";
  if (Number(form.share) > 0 && !form.bonded) wrong.bonded = "Choose one.";
  // The contract stops at 90 days, by its own clock. This leaves room for a fast one.
  if (!whole("orderDays", 1, 89)) wrong.orderDays = "From 1 to 89 days.";
  else {
    const close = Number(form.orderDays);
    if (!whole("deliverDays", close + 1, close + 180))
      wrong.deliverDays = `Count from today: ${close + 1} to ${close + 180} days.`;
  }
  if (details) {
    if (!form.photo) wrong.photo = "Add a photo, so buyers can see it.";
    wrong.sizes = sizesProblem(readSizes(form.sizes));
    if (form.delivers.included === null) wrong.delivers = "Say who pays for delivery.";
    wrong.deliversNote = deliversProblem(form.delivers);
    const contact = readContact(form.contact);
    if (!contact) wrong.contact = "Add one, so buyers can reach you.";
    else if (contactProblem(contact)) wrong.contact = contactProblem(contact);
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) wrong.email = "Check the email address.";
  }
  if (!whole("answerDays", 1, 7)) wrong.answerDays = "From 1 to 7 days.";
  return wrong;
}
