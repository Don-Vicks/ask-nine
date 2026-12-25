"use client";

// The item, what happens to the money, and each step up to paying.
import { useState } from "react";
import { inUsdc, mustChoose, openMine, usePayment, useTrail } from "@/lib/live";
import { dollars, type Preorder } from "@/lib/market";
import { naira, RATE } from "@/lib/naira";
import { SAFE_SECS } from "@/lib/rules";
import { saveRun, useSaved } from "@/lib/saved";
import { session, useListing, useReady, useSizes } from "@/lib/shop";
import { deliveryLine, ifItGoesWrong } from "@/lib/words";
import { MessageShop, pill } from "../contact";
import { DeliveryForm, PickSize } from "../delivery-form";
import { Fingerprint } from "../fingerprint";
import { ItemBanner } from "../item";
import { News } from "../news";
import { Parcel } from "../parcels";
import { ShopRecord } from "../record";
import { ShopMoney } from "../trail";
import { Button, ButtonLink, day, left, Oops, quietLink, Screen, Small, Split, useTop } from "../ui";
import { HowDecided } from "./how";
import { Checking, Lost, Pay } from "./paying";
import type { Details, Props, Ways } from "./shared";

export function Order({ p, me, looking, selling, practice, details, now, foot }: Props & Ways & { details: Details; now: number }) {
  const ready = useReady();
  const listing = useListing(p.id);
  // Not knowing the sizes isn't the same as there being none.
  const { sizes, known: sizesKnown, ...said } = useSizes(p.id);
  const here = useSaved();
  const run = here.runs[String(p.id)];
  const payment = usePayment(p.id, me?.address, p.orders);
  const flagged = !!useTrail(p).data?.flagged.length;
  const [step, setStep] = useState<"item" | "whatif" | "sign" | "size" | "details" | "pay">("item");
  useTop(step);
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const usdc = inUsdc(p);
  const asks = ready.store && !practice;
  const first = asks ? "details" : practice ? "size" : "pay";
  // Anyone can open one that gives buyers a minute to answer, so the people it let down miss the question.
  const unsafe = !practice && t.answer_secs < SAFE_SECS;
  const full = p.orders >= t.places && "Every place is taken";
  const late = now > Number(t.order_by) && "Orders have closed";
  const stop = (unsafe && "Not safe to buy") || full || late || null;
  // Practice needs no fingerprint: a throwaway account in this browser will do.
  const [opening, setOpening] = useState(false);
  function start() {
    if (!mustChoose(here, practice)) return setStep(first);
    if (!practice) return setStep("sign");
    setOpening(true);
    openMine("browser", true).then(
      () => setStep(first),
      () => setStep("sign"),
    ).finally(() => setOpening(false));
  }
  const order = selling ? (
    <ButtonLink look="line" href={`/p/${p.id}`}>
      Back to your side
    </ButtonLink>
  ) : payment === "looking" ? (
    <Checking />
  ) : !practice && (ready.failed || said.failed) ? (
    <>
      <Oops>We can’t take your address right now, so you can’t order yet.</Oops>
      <Button onClick={() => (ready.failed ? ready.again() : said.again())} disabled={said.looking}>
        Try again
      </Button>
    </>
  ) : (
    // Until our server answers, we don't know what to ask: where to send it, or a size.
    <>
      {payment === "lost" && <Lost />}
      <Button
        look={flagged ? "line" : undefined}
        onClick={start}
        disabled={!!stop || looking || opening || !(practice || (ready.known && sizesKnown))}
      >
        {opening ? "Opening your account…" : (stop ?? `Preorder for ${dollars(t.price)}`)}
      </Button>
    </>
  );

  if (step === "sign") {
    return (
      <Fingerprint back={() => setStep("item")} done={() => setStep(first)}>
        There’s no password. You’ll use your fingerprint or face to pay, and to say if it came.
      </Fingerprint>
    );
  }
  if (step === "size" && me && !selling) {
    return (
      <PickSize
        value={run?.size}
        back={() => setStep("item")}
        done={(size) => {
          saveRun(p.id, { size });
          setStep("pay");
        }}
      />
    );
  }
  if (step === "details" && me && !selling) {
    return (
      <DeliveryForm
        draft={details.draft}
        change={details.change}
        back={() => setStep("item")}
        listing={listing}
        action="Next"
        submit={async () => {
          // Shows our server who they are now, so saving this after they've paid
          // doesn't need another fingerprint. If the server's down they can still buy.
          await session(me).catch((e) => {
            if (e instanceof DOMException) throw e;
          });
          setStep("pay");
        }}
      />
    );
  }
  if (step === "pay" && me && !selling) {
    return (
      <Pay
        p={p}
        me={me}
        stop={looking ? "One moment…" : stop}
        practice={practice}
        details={asks ? details : null}
        back={() => setStep(first === "pay" ? "item" : first)}
      />
    );
  }
  if (step === "whatif") {
    return <HowDecided t={t} practice={practice} back={() => setStep("item")} actions={order} />;
  }
  return (
    <Screen
      picture={<ItemBanner p={p} short={flagged} />}
      next={order}
      actions={
        <>
          {selling && <Small>This is what buyers see.</Small>}
          {practice && !me && !opening && (
            <button type="button" className={quietLink} onClick={() => setStep("sign")}>
              Or pay from an account your fingerprint opens
            </button>
          )}
          <button type="button" className={quietLink} onClick={() => setStep("whatif")}>
            How is it decided?
          </button>
          {foot}
        </>
      }
    >
      <div className="flex items-start justify-between gap-3">
        <h1 className="min-w-0 break-words text-[30px] lg:text-[36px]">{t.item}</h1>
        <p className="shrink-0 text-right">
          <b className="block text-[26px] font-semibold leading-[1.1] tracking-[-0.03em] lg:text-[30px]">{dollars(t.price)}</b>
          <span className="block text-[15px] text-soft">about {naira(t.price)}</span>
        </p>
      </div>
      <p className="-mt-2! break-words text-soft">{t.shop}</p>
      {flagged && <ShopMoney p={p} />}
      {usdc && (
        <p>
          <b>You pay in test USDC,</b> a pretend version of Circle’s digital dollar. It’s free and worth nothing. If you haven’t got
          any, we can get it for you when you order.
        </p>
      )}
      {t.upfront > 0n ? (
        <Split upfront={t.upfront} locked={locked} bond={t.bond} />
      ) : (
        <p>All {dollars(locked)} is held until buyers confirm it came.</p>
      )}
      {!practice && (
        <div className="space-y-2.5">
          <MessageShop p={p} about={`Hi, I’m looking at your ${t.item} on Ask Nine.`} look={pill}>
            Message the shop
          </MessageShop>
          <Small>The shop typed its own name. Check that its page links here.</Small>
        </div>
      )}
      <p className="break-words">
        <b>Arrives by {day(t.deliver_by)}.</b>
        {listing?.delivery && ` ${deliveryLine(listing.delivery)}.`}
      </p>
      {listing?.description && <p className="whitespace-pre-line break-words">{listing.description}</p>}
      {sizes.length > 0 && !practice && (
        <p className="break-words">
          <b>Sizes:</b> {sizes.join(", ")}
          {listing?.guide && <span className="block text-[15px]">{listing.guide}</span>}
        </p>
      )}
      {!practice && <Small>It’s one order per account. If you want two, or two sizes, ask the shop.</Small>}
      <Small>
        {practice ? "This is practice, with practice money. " : usdc ? "Ask Nine is being tested, so this is all test money. " : "Ask Nine is being tested, so you pay with practice money. "}Naira is a guide, at the <Rate /> rate.
      </Small>
      {unsafe && (
        <Oops>
          Buyers only get {left(Number(t.answer_secs), 0)} to answer here, so this isn’t safe to buy. It may be
          somebody’s practice preorder.
        </Oops>
      )}
      <Taken p={p} closed={!!stop} />
      {!practice && <ShopRecord p={p} />}
      <News p={p} />
      {!flagged && <ShopMoney p={p} />}
      <section aria-labelledby="never" className="rounded-box bg-wall px-4.5 py-4 text-[15px]">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 id="never" className="text-[20px]">
            If it never comes
          </h2>
          <Parcel state="missing" className="h-10 shrink-0" />
        </div>
        <dl className="divide-y divide-dim">
          {ifItGoesWrong(t, now).map(({ when, then }) => (
            <div key={when} className="py-2.5 last:pb-0">
              <dt className="font-semibold">{when}</dt>
              <dd>{then}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Screen>
  );
}

/** The day the naira figures are from, and who says so. */
const Rate = () => (
  <a href={RATE.link} target="_blank" rel="noreferrer" className="underline">
    {RATE.on}
  </a>
);

function Taken({ p, closed }: { p: Preorder; closed?: boolean }) {
  const { places, minimum, order_by } = p.terms;
  return (
    <div className="space-y-2">
      <div className="h-2.5 overflow-hidden rounded-full bg-dim">
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-500"
          style={{ width: `${(p.orders / places) * 100}%` }}
        />
      </div>
      <p className="text-base">
        <b>
          {p.orders} of {places}
        </b>{" "}
        ordered. {p.orders >= minimum ? "It’s going ahead." : `It goes ahead at ${minimum}.`}
        {!closed && ` Orders close ${day(order_by)}.`}
      </p>
    </div>
  );
}
