"use client";

import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import type { Person } from "@/lib/chain";
import { market, sorry, topUp, useBalance, useRefunded } from "@/lib/live";
import { dollars, needed, type Preorder, secondAsk } from "@/lib/market";
import { saveRun, useSaved } from "@/lib/saved";
import { Doors, Jacket, LoneDoor, Logo, Street } from "./doors";
import Link from "next/link";
import { Fingerprint } from "./fingerprint";
import { answers, AskedNow, Counting, Drawing, Result, useGroup } from "./results";
import {
  Button,
  ButtonLink,
  day,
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
} from "./ui";

type Props = { p: Preorder; me: Person | null; place: number | null; selling: boolean };

export function BuyerScreen(props: Props) {
  const { p, place } = props;
  const now = useNow();
  const locked = p.terms.price - p.terms.upfront;
  const top: [ReactNode, ReactNode?] = place
    ? [`Order ${String(place).padStart(3, "0")}`, p.status === "Paid" || p.status === "Refunded" ? null : `${dollars(locked)} locked`]
    : [p.terms.item];

  if (p.status === "Open") return place ? <Waiting p={p} place={place} /> : <Order {...props} />;
  if (p.status === "Drawing") return <Drawing p={p} top={top} />;
  if (p.status === "Asking") {
    if (now > Number(p.closes)) return <Counting p={p} top={top} />;
    return <Asking {...props} top={top} now={now} />;
  }
  return <Ended p={p} place={place} top={top} />;
}

// --- Ordering

function Order({ p, me, selling }: Props) {
  const [step, setStep] = useState<"item" | "whatif" | "sign" | "pay">("item");
  useTop(step);
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const next = () => setStep(me ? "pay" : "sign");
  const full = p.orders >= t.places;
  const late = Date.now() / 1000 > Number(t.order_by);
  const order = (
    <Button onClick={next} disabled={full || late || selling}>
      {full ? "Every place is taken" : late ? "Orders have closed" : `Preorder for ${dollars(t.price)}`}
    </Button>
  );

  if (step === "sign") {
    return (
      <Fingerprint back={() => setStep("item")} done={() => setStep("pay")}>
        There’s no password. You’ll use it to pay, and to say if it came.
      </Fingerprint>
    );
  }
  if (step === "pay" && me) return <Pay p={p} me={me} back={() => setStep("item")} />;
  if (step === "whatif") {
    return (
      <Screen back={() => setStep("item")} actions={order}>
        <h1 className="text-4xl">How is it decided?</h1>
        <p>When the shop says it’s delivered, nine random buyers are asked if theirs came.</p>
        <div className="grid grid-cols-[60px_1fr] items-center gap-x-4.5 gap-y-2 pt-1">
          <LoneDoor n={61} state="open" />
          <Case title="7 or more say yes">
            The shop gets the locked money.
          </Case>
          <LoneDoor n={64} state="shut" />
          <Case title="3 or fewer say yes">Everyone gets their {dollars(locked)} back.</Case>
          <LoneDoor n={32} state="asked" />
          <Case title="In between">{secondAsk(t.places)} more buyers are asked.</Case>
        </div>
        {t.upfront > 0n && (
          <Note>
            <p>
              <b>You won’t get the {dollars(t.upfront)} back.</b> The shop spends it on making your order.
            </p>
          </Note>
        )}
      </Screen>
    );
  }
  return (
    <Screen
      top={[
        <span key="logo" className="sm:hidden">
          <Logo />
        </span>,
      ]}
      picture={
        <div className="flex justify-center bg-wall pb-4 pt-5">
          {/jacket|coat/i.test(t.item) ? (
            <Jacket className="h-[168px]" />
          ) : (
            <LoneDoor n={61} state="open" className="h-[168px]" />
          )}
        </div>
      }
      actions={
        <>
          {order}
          <button type="button" className={quietLink} onClick={() => setStep("whatif")}>
            How is it decided?
          </button>
        </>
      }
    >
      <div className="flex items-start justify-between gap-3 text-[32px] font-extrabold leading-none">
        <h1 className="min-w-0 break-words">{t.item}</h1>
        <span className="tracking-[-0.03em]">{dollars(t.price)}</span>
      </div>
      <p className="text-soft">
        {t.shop}. Arrives by {day(t.deliver_by)}.
      </p>
      <Split upfront={t.upfront} locked={locked} />
      <Taken p={p} />
      <p className="text-lg font-bold">If it never comes, you get {dollars(locked)} back.</p>
    </Screen>
  );
}

const Case = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h2 className="text-[22px]">{title}</h2>
    <p className="mt-1 text-base text-soft">{children}</p>
  </div>
);

function Taken({ p }: { p: Preorder }) {
  const { places, minimum } = p.terms;
  return (
    <div className="space-y-2">
      <div className="h-3 overflow-hidden rounded-full bg-fog">
        <div
          className="h-full bg-tom transition-[width] duration-500"
          style={{ width: `${(p.orders / places) * 100}%` }}
        />
      </div>
      <p className="text-base">
        <b>
          {p.orders} of {places}
        </b>{" "}
        ordered. {p.orders >= minimum ? "It’s going ahead." : `It goes ahead at ${minimum}.`}
      </p>
    </div>
  );
}

function Pay({ p, me, back }: { p: Preorder; me: Person; back: () => void }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const { data: balance } = useBalance(me.address);
  const { runs } = useSaved();
  const { terms: t } = p;
  const locked = t.price - t.upfront;

  async function pay() {
    setProblem("");
    try {
      setBusy("Getting your practice money…");
      await topUp(me, t.price);
      setBusy("Paying…");
      const { place } = await market().order(p.id, me);
      client.setQueryData(["place", String(p.id), me.address, true], place);
      if (runs[String(p.id)]) saveRun(p.id, { fillTo: t.places });
      await client.invalidateQueries();
    } catch (e) {
      setProblem(sorry(e));
      setBusy("");
    }
  }

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button icon="finger" onClick={pay} disabled={!!busy}>
            {busy || `Pay ${dollars(t.price)}`}
          </Button>
          <Small>
            {balance !== undefined && balance >= t.price
              ? `Balance after this: ${dollars(balance - t.price)}. Practice money.`
              : "With practice money. We’ll give you some."}
          </Small>
        </>
      }
    >
      <h1 className="text-4xl">Check and pay</h1>
      <dl>
        <Row big label={t.item} value={dollars(t.price)} />
        {t.upfront > 0n && (
          <Row
            label="To the shop"
            value={dollars(t.upfront)}
            note="To make it. You won’t get this part back."
          />
        )}
        <Row label="Locked" value={dollars(locked)} note="Back to you if it never comes" />
        <Row label="Arrives by" value={day(t.deliver_by)} />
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

function Waiting({ p, place }: { p: Preorder; place: number }) {
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  if (p.orders < t.minimum) {
    return (
      <Screen picture={<Street n={place} state="shut" height={300} />}>
        <h1 className="text-[42px]">You’re in</h1>
        <Taken p={p} />
        <p>If not enough people order, you get all {dollars(t.price)} back.</p>
      </Screen>
    );
  }
  return (
    <Screen
      top={[`Order ${String(place).padStart(3, "0")}`, `${dollars(locked)} locked`]}
      picture={<Street n={place} state="shut" height={270} />}
      actions={
        <Small>
          If the shop hasn’t delivered by {day(t.deliver_by + t.grace)}, you get {dollars(locked)} back.
        </Small>
      }
    >
      <h1 className="text-[42px]">It’s being made</h1>
      <p className="text-lg">
        It should arrive by {day(t.deliver_by)}. Then nine buyers are asked if it came. You might be one.
      </p>
    </Screen>
  );
}

// --- Being asked

function Asking({
  p,
  me,
  place: own,
  top,
  now,
}: Props & { top: [ReactNode, ReactNode?]; now: number }) {
  const { runs } = useSaved();
  const playing = runs[String(p.id)]?.playing;
  const { sure, places } = useGroup(p);
  const [changing, setChanging] = useState(false);
  const standIn = playing !== undefined && places.includes(playing);
  const place = standIn ? playing : own;
  const mine = sure && place !== null && places.includes(place);
  const said = runs[String(p.id)]?.said[p.batches];
  const time = left(Number(p.closes), now);

  if (me && mine && (said === undefined || changing)) {
    const send = (came: boolean) =>
      standIn ? market().practiceReply(p, place, came) : market().reply(p, me, place, came);
    return <DidItCome p={p} send={send} place={place} time={time} done={() => setChanging(false)} />;
  }
  if (mine) {
    const change = (
      <button type="button" className={quietLink} onClick={() => setChanging(true)}>
        Change my answer
      </button>
    );
    return said ? (
      <Screen picture={<Street n={place} state="open" height={300} lamp />} actions={change}>
        <h1 className="text-[42px]">Thanks. You said yes.</h1>
        <p className="text-lg">Results in {time}.</p>
      </Screen>
    ) : (
      <Screen picture={<Street n={place} state="shut" height={300} />} actions={change}>
        <h1 className="text-[42px]">Thanks. You said no.</h1>
        <p className="text-lg">Results in {time}.</p>
      </Screen>
    );
  }
  return (
    <Screen
      ground="wall"
      top={top}
      picture={<AskedNow p={p} />}
      actions={
        <Link href={`/p/${p.id}/draw`} className={quietLink}>
          See how they were picked
        </Link>
      }
    >
      <h1 className="text-4xl">
        {p.split ? "Asking more buyers: did it come?" : "Asking nine buyers: did it come?"}
      </h1>
      <p className="text-lg">
        {p.sealed} {p.sealed === 1 ? "has" : "have"} answered. Results in {time}.
      </p>
    </Screen>
  );
}

function DidItCome({
  p,
  send,
  place,
  time,
  done,
}: {
  p: Preorder;
  send: (came: boolean) => Promise<unknown>;
  place: number;
  time: string;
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
      picture={<Street n={place} state="shut" height={270} lamp />}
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
          <Small>You have {time}. Nobody sees your answer until the end.</Small>
        </>
      }
    >
      <h1 className="text-[44px]">Did yours come?</h1>
      <p>
        {p.terms.shop} says it’s delivered. You’re one of the buyers picked to check.
      </p>
    </Screen>
  );
}

// --- How it ended

function Ended({
  p,
  place,
  top,
}: {
  p: Preorder;
  place: number | null;
  top: [ReactNode, ReactNode?];
}) {
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const check = (
    <Link href={`/p/${p.id}/draw`} className={quietLink}>
      Check it yourself
    </Link>
  );
  const landed = useRefunded(p, place);

  if (p.status === "Paid") {
    return (
      <Screen
        ground="wall"
        top={top}
        picture={<Result p={p} />}
        actions={
          check
        }
      >
        <h1 className="text-[38px]">
          The shop’s been paid
        </h1>
        <p className="text-lg">
          {p.yes} of {answers(p)} buyers said it came, so {t.shop} got the locked{" "}
          {dollars(locked * BigInt(p.orders))}.
        </p>
      </Screen>
    );
  }

  const back = dollars(p.refund);
  if (!answers(p)) {
    const whole = p.refund === t.price;
    return (
      <Screen
        ground="pale"
        top={top}
        picture={
          <Doors
            className="mx-auto w-[66%] pt-2"
            alt="Five doors and four empty spaces"
            onLight
            doors={Array.from({ length: 9 }, (_, i) => ({ n: i + 1, state: i < 5 ? "shut" : "empty" }))}
          />
        }
        actions={<ButtonLink href="/">Done</ButtonLink>}
      >
        <h1 className="text-[40px]">
          {place
            ? `${whole ? "All " : "Your "}${back} is ${landed ? "back with you" : "on its way back"}`
            : `Buyers get ${back} back`}
        </h1>
        <p>
          {p.orders < t.minimum
            ? `${p.orders} people ordered and ${t.shop} needed ${t.minimum}, so it isn’t going ahead.`
            : `${t.shop} isn’t going ahead with it, so everyone has their ${whole ? "" : "locked "}money back.`}
        </p>
      </Screen>
    );
  }
  return (
    <Screen ground="pale" top={top} picture={<Result p={p} onLight />} actions={check}>
      <h1 className="text-[42px]">{place ? `Your ${back} is ${landed ? "back" : "on its way back"}` : "Buyers got their money back"}</h1>
      <p>
        Only {p.yes} of {answers(p)} buyers said it came. The shop needed {needed(answers(p))}, so it wasn’t paid.
      </p>
      {place && (
        <dl>
          <Row big label={landed ? "Back with you" : "Coming back to you"} value={back} />
          {t.upfront > 0n && (
            <Row
              label="Spent by the shop"
              value={dollars(t.upfront)}
              note="You don’t get this part back"
            />
          )}
        </dl>
      )}
    </Screen>
  );
}
