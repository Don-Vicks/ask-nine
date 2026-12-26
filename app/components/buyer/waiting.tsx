"use client";

// They have a place, and it hasn't been delivered yet.
import { useQuery } from "@tanstack/react-query";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import type { Person } from "@/lib/chain";
import { inUsdc, sorry } from "@/lib/live";
import { dollars, type Preorder, taking } from "@/lib/market";
import { YOU } from "@/lib/pretend";
import { useSaved } from "@/lib/saved";
import { myDelivery, peekDelivery, session, useLatest, useListing, useReady } from "@/lib/shop";
import { AccountLine } from "../account";
import { BellButton, useBell } from "../bell";
import { Board } from "../board";
import { MessageShop } from "../contact";
import { BLANK, DeliveryForm, onTold, readTold, type Told } from "../delivery-form";
import { ItemLine } from "../item";
import { News } from "../news";
import { HasItCome, YourOrder } from "../order";
import { Button, day, Held, left, Note, Oops, quietLink, Screen, Small, useTop } from "../ui";
import { type Details, send, type Top } from "./shared";

export function Waiting({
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
      <AccountLine me={me} usdc={inUsdc(p)}>It paid for this. Any refund comes back to it.</AccountLine>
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
          : `It should arrive by ${day(t.deliver_by)}. When the shop says it’s delivered, nine buyers are asked if it came. That can be before then, and you might be one.`}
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
            <b>Look here when it comes</b>, now and then before {day(deliver_by)}, and every day after that if it hasn’t come. You can be
            asked as soon as the shop says it’s delivered.
          </>
        ) : (
          <b>Look here every day.</b>
        )}{" "}
        If you’re picked, you have {left(Number(answer_secs), 0)} to answer.
      </p>
    </section>
  );
}
