"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import type { Person } from "@/lib/chain";
import { market, mustChoose, onlyHere, openMine, payFor, sorry, topUp, useBalance, usePayment, usePlace, useRefunded, useTrail } from "@/lib/live";
import { dollars, needed, type Preorder, secondAsk, taking } from "@/lib/market";
import { naira, RATE } from "@/lib/naira";
import { FEWEST_ANSWERS, SAFE_SECS } from "@/lib/rules";
import { saveRun, useSaved } from "@/lib/saved";
import { myDelivery, nudge, saveDelivery, session, useLatest, useListing, useReady, useSizes, peekDelivery } from "@/lib/shop";
import { deliveryLine, ifItGoesWrong } from "@/lib/words";
import {
  BLANK,
  DeliveryForm,
  type Draft,
  keepDraft,
  keepTold,
  onTold,
  PickSize,
  readDraft,
  readTold,
  type Told,
  tidy,
} from "./delivery-form";
import { Fingerprint } from "./fingerprint";
import { Board } from "./board";
import { YOU } from "@/lib/pretend";
import { MessageShop, pill } from "./contact";
import { ItemBanner, ItemLine, ItemThumb, YouWerePicked } from "./item";
import { AccountLine } from "./account";
import { HasItCome, YourOrder } from "./order";
import { BellButton, useBell } from "./bell";
import { News } from "./news";
import { Parcel } from "./parcels";
import { ShopRecord, WhatsNext } from "./record";
import { ShopMoney } from "./trail";
import { answers, Counting, Drawing, isSoon, Rule, Tally, useGroup, usePart, Went } from "./results";
import {
  Button,
  ButtonLink,
  day,
  Held,
  left,
  Note,
  Oops,
  quietLink,
  Row,
  Screen,
  Small,
  Split,
  useNow,
  useTop,
  when,
} from "./ui";

type Props = {
  p: Preorder;
  me: Person | null;
  place: number | null;
  /** Still finding out if they have a place. */
  looking: boolean;
  selling: boolean;
  practice: boolean;
};
type Top = [ReactNode, ReactNode?];
/** What they've typed about delivery. Kept here so it outlives each step. `going` while they pay and it's sent. */
type Details = { draft: Draft; change: (draft: Draft) => void; clear: () => void; going: boolean; setGoing: (going: boolean) => void };
/** For someone we can't match to an order: a way to sign in, or word that it didn't help. */
type Ways = { foot: ReactNode; signIn?: () => void };

export function BuyerScreen(props: Props) {
  const { p, me, place, looking, selling, practice } = props;
  const now = useNow();
  const { quick } = useSaved();
  const find = usePlace(p.id, me?.address, p.orders);
  const [going, setGoing] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signed, setSigned] = useState(false);
  const [draft, setDraft] = useState(() => readDraft(p.id));
  useTop(signing);
  const details: Details = {
    draft,
    change(next) {
      setDraft(next);
      keepDraft(p.id, next);
    },
    clear() {
      setDraft(BLANK);
      keepDraft(p.id, null);
    },
    going,
    setGoing,
  };
  const top: Top = [<ItemLine key="item" p={p} big />];

  if (signing) {
    return (
      <Fingerprint
        start="back"
        back={() => setSigning(false)}
        done={() => {
          setSigning(false);
          setSigned(true);
        }}
      >
        Then we can find your order.
      </Fingerprint>
    );
  }

  // Without an answer, this could be a buyer looking at a stranger's screen. It stays while we ask again.
  if (me && !selling && find.data === undefined && find.errorUpdateCount > 0) {
    return (
      <Screen
        top={[<ItemLine key="item" p={p} />]}
        actions={
          <Button onClick={() => find.refetch()} disabled={find.isFetching}>
            {find.isFetching ? "Looking…" : "Try again"}
          </Button>
        }
      >
        <h1 className="text-[32px]">We couldn’t check if you’ve ordered this</h1>
        <p>Stellar didn’t answer. If you have ordered, nothing about your order has changed.</p>
      </Screen>
    );
  }

  // One we opened for practice isn't how they'd have ordered for real.
  const signIn = (me && !quick) || practice ? undefined : () => setSigning(true);
  const foot = signIn ? (
    <button type="button" className={quietLink} onClick={signIn}>
      Ordered this, or selling it? Sign in
    </button>
  ) : signed && !place && !looking ? (
    <Small>You’re signed in, but this account hasn’t ordered this.</Small>
  ) : null;
  const ways: Ways = { foot, signIn };

  if (p.status === "Open") {
    return place && me ? (
      <Waiting p={p} me={me} place={place} now={now} practice={practice} details={details} foot={foot} />
    ) : (
      <Order {...props} {...ways} details={details} now={now} />
    );
  }
  if (p.status === "Drawing") return <Picking p={p} place={place} top={top} practice={practice} foot={foot} />;
  if (p.status === "Asking") {
    if (now > Number(p.closes)) return <Counting p={p} you={place} top={top} actions={foot} />;
    return <Asking {...props} {...ways} top={top} now={now} />;
  }
  return <Ended p={p} me={me} place={place} top={top} now={now} practice={practice} foot={foot} />;
}

// --- Ordering

function Order({ p, me, looking, selling, practice, details, now, foot }: Props & Ways & { details: Details; now: number }) {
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
        There’s no password. You’ll use it to pay, and to say if it came.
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
    return (
      <Screen back={() => setStep("item")} actions={order}>
        <h1 className="text-[32px]">How is it decided?</h1>
        <p>
          When the shop says it’s delivered, nine random buyers are asked if theirs came.
          {!practice && ` You’d get ${left(Number(t.answer_secs), 0)} to answer.`}
        </p>
        <div className="grid grid-cols-[60px_1fr] items-center gap-x-4.5 gap-y-5 py-2">
          <Parcel state="came" />
          <Case title="7 or more say yes">The shop gets the held money.</Case>
          <Parcel state="missing" />
          <Case title="3 or fewer say yes">Everyone gets {dollars(locked + t.bond)} back.</Case>
          <Parcel state="asked" />
          <Case title="In between">{secondAsk(t.places)} more buyers are asked.</Case>
        </div>
        <p>
          If only yours goes missing, the shop is still paid. You’d have to sort it out with {t.shop}.
        </p>
        {t.upfront > 0n && t.bond >= t.upfront && (
          <Note>
            <p>
              <b>The {dollars(t.upfront)} is covered.</b> The shop spends it on making your order, but it put up a
              bond of {dollars(t.bond)} a place. If buyers are refunded after it goes ahead, you get that too.
            </p>
          </Note>
        )}
        {t.upfront > t.bond && (
          <Note>
            <p>
              <b>You won’t get {t.bond > 0n ? `all of the ${dollars(t.upfront)}` : `the ${dollars(t.upfront)}`} back.</b>{" "}
              The shop spends it on making your order, and keeps it even if it cancels after going ahead.
              {t.bond > 0n && ` Its bond pays back ${dollars(t.bond)} of it if buyers are refunded.`}
            </p>
          </Note>
        )}
      </Screen>
    );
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
        {practice ? "This is practice, with practice money. " : "Ask Nine is being tested, so you pay with practice money. "}Naira is a guide, at the <Rate /> rate.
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

/** In place of the button, while a payment could still turn up. */
const Checking = () => (
  <>
    <Button disabled>Checking your payment…</Button>
    <Small>This can take a minute or two. You won’t be charged twice.</Small>
  </>
);

const Lost = () => <Oops>Your payment didn’t go through, and no money was taken. You can try again.</Oops>;

const Case = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h2 className="text-[22px]">{title}</h2>
    <p className="mt-1 text-base text-soft">{children}</p>
  </div>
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

function Pay({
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

// --- Waiting for it

async function send(id: bigint, me: Person, { draft, clear }: Details) {
  const to = tidy(draft);
  await saveDelivery(me, id, to);
  keepTold(id, me.address, to.email ? "email" : "address");
  clear();
}

function Waiting({
  p,
  me,
  place,
  now,
  practice,
  details,
  foot,
}: {
  p: Preorder;
  me: Person;
  place: number;
  now: number;
  practice: boolean;
  details: Details;
  foot: ReactNode;
}) {
  const ready = useReady();
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  // Not reaching our server isn't the same as it having nowhere to keep an address.
  const asks = !practice && (ready.store || ready.failed);
  const [told, setTold] = useState(() => readTold(p.id, me.address));
  useEffect(() => onTold(() => setTold(readTold(p.id, me.address))), [p.id, me.address]);
  const listing = useListing(p.id);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useTop(editing);
  const run = useSaved().runs[String(p.id)];
  const { data: peek, refetch } = useQuery({
    queryKey: ["delivery", String(p.id), me.address],
    queryFn: () => peekDelivery(me, p.id),
    enabled: asks,
    refetchInterval: 60_000,
    retry: false,
  });
  const sent = practice ? run?.sent?.[YOU] : peek?.mine?.sent;
  const size = practice ? run?.size : peek?.mine?.size;
  const latest = useLatest(p.id);
  const allSent = practice ? Object.keys(run?.sent ?? {}).length : latest.sent;
  // On another phone, only our server knows if the shop has their address.
  const has = !!peek?.mine || (told === null ? peek?.mine !== null : told !== "nothing");

  async function check() {
    setProblem("");
    setBusy(true);
    try {
      await session(me);
      await refetch();
    } catch (e) {
      setProblem(sorry(e));
    }
    setBusy(false);
  }

  async function edit() {
    setProblem("");
    setBusy(true);
    try {
      if (!details.draft.address) {
        const kept = await myDelivery(me, p.id);
        refetch();
        if (kept) {
          const { sent: _, arrived: __, ...to } = kept;
          details.change({ ...BLANK, ...to });
        }
      }
      setEditing(true);
    } catch (e) {
      // With nothing there to load, they can still type it in.
      if (has) setProblem(sorry(e));
      else setEditing(true);
    }
    setBusy(false);
  }

  if (editing) {
    return (
      <DeliveryForm
        draft={details.draft}
        change={details.change}
        back={() => {
          // Only what the shop hasn't got yet is worth keeping.
          if (has) details.clear();
          setEditing(false);
        }}
        listing={listing}
        sizeIsFinal={has && !taking(p, now)}
        action="Save"
        submit={async () => {
          await send(p.id, me, details);
          setTold(readTold(p.id, me.address));
          await refetch();
          setEditing(false);
        }}
      >
        {has && (
          <p>
            {sent
              ? "The shop says it’s already sent yours, so a change here may be too late. Message the shop too."
              : "You can change where it goes until the shop sends it."}
          </p>
        )}
      </DeliveryForm>
    );
  }

  const missing = asks && !has && !details.going;
  const noAddress = missing && (
    <div className="space-y-2.5">
      <Oops>You’ve paid, but the shop doesn’t have your address yet.</Oops>
      <Button onClick={edit} disabled={busy}>
        {busy ? "One moment…" : details.draft.address ? "Check it and send it again" : "Add my address"}
      </Button>
    </div>
  );
  const actions = (
    <>
      {problem && <Oops>{problem}</Oops>}
      {details.going && <Small>Sending the shop your address…</Small>}
      {asks && !missing && !details.going && (
        <button type="button" className={quietLink} onClick={edit} disabled={busy}>
          {busy ? "One moment…" : "See or change my delivery details"}
        </button>
      )}
      {asks && peek === null && p.orders >= t.minimum && !taking(p, now) && (
        <button type="button" className={quietLink} onClick={check} disabled={busy}>
          Check if mine’s been sent
        </button>
      )}
      <MessageShop p={p} />
      {foot}
    </>
  );

  const late = now > Number(t.order_by);
  // The key keeps it as it is, open or not, when enough people order and the words around it change.
  const order = (
    <Fragment key="order">
      <AccountLine me={me}>It paid for this. Any refund comes back to it.</AccountLine>
      <YourOrder p={p} size={size} practice={practice} />
    </Fragment>
  );
  const remind = !practice && <Remind key="remind" p={p} me={me} told={told} now={now} />;
  const board = (
    <div className="space-y-2.5">
      <Board p={p} you={place} />
      <Small>
        You’re buyer {place}. The shop doesn’t need that number, so don’t send it, or a picture of this page.
      </Small>
    </div>
  );
  if (p.orders < t.minimum) {
    return late ? (
      <Screen top={[<ItemLine key="item" p={p} />]} actions={foot}>
        <h1 className="text-[32px]">Not enough people ordered</h1>
        <p>
          {t.shop} needed {t.minimum} and got {p.orders}. All {dollars(t.price)} is on its way back to
          you. Keep this open for a minute and it arrives.
        </p>
      </Screen>
    ) : (
      <Screen top={[<ItemLine key="item" p={p} />]} actions={actions}>
        <h1 className="text-[34px]">You’re in</h1>
        {noAddress}
        <p>
          {t.minimum - p.orders} more {t.minimum - p.orders === 1 ? "order" : "orders"} and it goes ahead. If not enough people
          order by {day(t.order_by)}, you get all {dollars(t.price)} back.
        </p>
        {remind}
        <News p={p} />
        {order}
        {board}
      </Screen>
    );
  }

  const last = t.deliver_by + t.grace;
  const top: Top = [<ItemLine key="item" p={p} />, <Held key="held" amount={locked} />];
  if (now > Number(last)) {
    return (
      <Screen top={top} actions={foot}>
        <h1 className="text-[32px]">It wasn’t delivered in time</h1>
        <p>Your {dollars(locked + t.bond)} is on its way back to you. Keep this open for a minute and it arrives.</p>
      </Screen>
    );
  }
  const overdue = now > Number(t.deliver_by);
  const here = !practice && !!peek?.mine?.arrived;
  return (
    <Screen top={top} actions={actions}>
      <h1 className="text-[34px]">
        {here
          ? "It’s here"
          : overdue
            ? "It’s running late"
            : sent
              ? "It’s on its way"
              : late || p.orders === t.places
                ? "It’s being made"
                : "It’s going ahead"}
      </h1>
      {noAddress}
      <p>
        {here
          ? "When the shop says everyone’s has come, nine buyers are asked if it did. You might be one."
          : overdue
          ? `It should have arrived by ${day(t.deliver_by)}. If the shop hasn’t said it’s delivered by ${day(last)}, you get ${dollars(locked + t.bond)} back.`
          : `It should arrive by ${day(t.deliver_by)}. Then nine buyers are asked if it came. You might be one.`}
      </p>
      {allSent > 0 && (
        <p>
          <b>
            {allSent} of {p.orders} sent
          </b>
          {practice || peek?.mine ? (sent ? ", yours too." : ", but not yours yet.") : "."}
        </p>
      )}
      {sent &&
        (practice ? (
          <Note>
            <p>
              <b>The shop says yours is on its way.</b> Sent {day(BigInt(sent))}.
            </p>
          </Note>
        ) : (
          <HasItCome p={p} me={me} sent={sent} arrived={peek?.mine?.arrived ?? null} look={refetch} />
        ))}
      {remind}
      <News p={p} />
      {order}
      {board}
    </Screen>
  );
}

/** Being picked is easy to miss, so offer to tell them, and be straight when we can't. */
function Remind({ p, me, told, now }: { p: Preorder; me: Person; told: Told; now: number }) {
  const { email, bell: key } = useReady();
  const bell = useBell(p.id, me, key);
  const news = `${p.orders < p.terms.minimum ? "when it goes ahead, " : ""}when it’s sent, if you’re picked, and how it ends`;
  if (bell.state === "on") return <p>We’ll notify you here {news}.</p>;
  if (email && told === "email") return <p>We’ll email you if you’re picked. You answer here.</p>;
  const { deliver_by, answer_secs } = p.terms;
  return (
    <section aria-labelledby="remind" className="space-y-3 rounded-[24px] bg-wall p-5">
      <h2 id="remind" className="text-[20px]">
        Don’t miss your turn
      </h2>
      {bell.state === "off" && <p>We can notify you {news}.</p>}
      <BellButton
        bell={bell}
        look="ink"
        otherwise={
          !email
            ? "This browser can’t show notifications, so put it in your calendar instead."
            : told === "address"
              ? "We can’t remind you without your email. You can add it below."
              : "We can only remind you if you gave your email."
        }
      >
        Notify me about my order
      </BellButton>
      <p className="text-[15px] text-soft">
        {now < Number(deliver_by) ? (
          <>
            <b>Look here when it comes</b>, or after {day(deliver_by)} if it hasn’t.
          </>
        ) : (
          <b>Look here every day.</b>
        )}{" "}
        If you’re picked, you have {left(Number(answer_secs), 0)} to answer.
      </p>
    </section>
  );
}

// --- Being asked

/** Between groups, what happened to the buyer who's looking. */
function Picking({
  p,
  place,
  top,
  practice,
  foot,
}: {
  p: Preorder;
  place: number | null;
  top: Top;
  practice: boolean;
  foot: ReactNode;
}) {
  const part = usePart(p, place);
  return (
    <Drawing
      p={p}
      you={place}
      top={top}
      actions={
        <>
          {place && <MessageShop p={p} />}
          {foot}
        </>
      }
    >
      {!practice && part && (
        <p>{part === "not picked" ? "You could be one of them, so come back in a few minutes." : PART[part]}</p>
      )}
    </Drawing>
  );
}

function Asking({
  p,
  me,
  place: own,
  practice,
  top,
  now,
  foot,
  signIn,
}: Props & Ways & { top: Top; now: number }) {
  const { runs } = useSaved();
  const playing = runs[String(p.id)]?.playing;
  const { sure, places } = useGroup(p);
  const [changing, setChanging] = useState(false);
  const standIn = playing !== undefined && places.includes(playing);
  const place = standIn ? playing : own;
  const mine = sure && place !== null && places.includes(place);
  const said = runs[String(p.id)]?.said[p.batches];
  const part = usePart(p, own);
  // What they said is only known where they said it. Stellar knows that they did.
  const answered = said !== undefined || (!standIn && part === "answered");
  const soon = isSoon(p.closes, now);
  const results = soon ? `Results in ${left(Number(p.closes), now)}.` : `Results after ${when(p.closes)}.`;

  if (me && mine && (!answered || changing)) {
    const send = (came: boolean) =>
      standIn ? market().practiceReply(p, place, came) : market().reply(p, me, place, came);
    return (
      <DidItCome
        p={p}
        send={send}
        place={place}
        size={standIn ? undefined : runs[String(p.id)]?.size}
        time={soon ? `You have ${left(Number(p.closes), now)}.` : `Answer by ${when(p.closes)}.`}
        back={changing ? () => setChanging(false) : undefined}
        done={() => setChanging(false)}
      />
    );
  }
  if (mine) {
    return (
      <Screen
        top={top}
        actions={
          <>
            <button type="button" className={quietLink} onClick={() => setChanging(true)}>
              Change my answer
            </button>
            {foot}
          </>
        }
      >
        <h1 className="text-[34px]">
          {said === undefined ? "You’ve answered" : `Thanks. You said ${said ? "yes" : "no"}.`}
        </h1>
        {said === undefined && <p>Your answer is sealed until the end, so we can’t show you what you said.</p>}
        <p>
          That’s all you need to do. {results} After that, anyone can see what buyer {place} said. The shop isn’t shown which
          number is you.
        </p>
        <Board p={p} you={place} />
      </Screen>
    );
  }
  return (
    <Screen
      top={top}
      actions={
        <>
          {signIn && <Button onClick={signIn}>Ordered this? Sign in</Button>}
          <Link href={`/p/${p.id}/draw`} className={quietLink}>
            See how they were picked
          </Link>
          {own && <MessageShop p={p} />}
          {!signIn && foot}
        </>
      }
    >
      <h1 className="text-[32px]">
        {p.batches > 1 ? "Asking more buyers: did it come?" : "Asking nine buyers: did it come?"}
      </h1>
      <p>
        {p.sealed} {p.sealed === 1 ? "has" : "have"} answered. {results}
      </p>
      <Board p={p} you={place} />
      <Rule p={p} />
      <ShopMoney p={p} />
      {signIn && <p>If you ordered this, you could be one of them.</p>}
      {!practice && part && PART[part] && <p>{PART[part]}</p>}
      {!practice && (part === "not picked" || part === "no") && (
        <p>
          <b>Yours hasn’t come?</b> Tell {p.terms.shop} now, before it’s settled.
        </p>
      )}
      {own && <News p={p} />}
    </Screen>
  );
}

/** What to tell a buyer who isn't one of those being asked now. */
const PART: Record<string, string> = {
  "not picked": "You weren’t picked, so you’re not asked this time. If it’s close, more buyers are asked, so look again after that.",
  answered: "You’ve already answered, so there’s nothing to do.",
  yes: "You’ve already said yours came, so there’s nothing to do.",
  no: "You’ve already said yours didn’t come, so there’s nothing to do.",
  missed: "You were asked, but your time ran out. Others are being asked instead.",
};

function DidItCome({
  p,
  send,
  place,
  size,
  time,
  back,
  done,
}: {
  p: Preorder;
  send: (came: boolean) => Promise<unknown>;
  place: number;
  size?: string;
  time: string;
  back?: () => void;
  done: () => void;
}) {
  const { runs } = useSaved();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useTop(place);

  async function say(came: boolean) {
    setBusy(true);
    setProblem("");
    try {
      await send(came);
      const said = runs[String(p.id)]?.said;
      saveRun(p.id, { said: { ...said, [p.batches]: came } });
      done();
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      back={busy ? undefined : back}
      picture={<YouWerePicked p={p} n={place} size={size} />}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          {busy ? (
            <Button disabled>Sealing your answer…</Button>
          ) : (
            <>
              <Button onClick={() => say(true)}>Yes, it came</Button>
              <Button look="line" onClick={() => say(false)}>
                No, it didn’t
              </Button>
            </>
          )}
          <Small>
            {time} Nobody sees your answer until time’s up. Then anyone can see what buyer {place} said. The shop isn’t shown
            which number is you.
          </Small>
        </>
      }
    >
      <h1 className="text-[34px]">Did your {p.terms.item} come?</h1>
      <p>
        {p.terms.shop} says it’s delivered. <b>Say yes</b> if your order reached you, even if you don’t love it.{" "}
        <b>Say no</b> if it never came.
      </p>
      <Rule p={p} />
    </Screen>
  );
}

// --- How it ended

function Ended({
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
        {me && place && <AccountLine me={me}>{landed ? LANDED : COMING}</AccountLine>}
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
          {me && <AccountLine me={me}>{landed ? LANDED : COMING}</AccountLine>}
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
