"use client";

import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import type { Person } from "@/lib/chain";
import { market, sorry, topUp, useBalance, useRefunded } from "@/lib/live";
import { dollars, needed, type Preorder, secondAsk } from "@/lib/market";
import { saveRun, useSaved } from "@/lib/saved";
import { Doors, Icon, Jacket, LoneDoor, Logo, Street } from "./doors";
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
        No password to remember. You’ll use it to pay, to answer, and to get your money back.
      </Fingerprint>
    );
  }
  if (step === "pay" && me) return <Pay p={p} me={me} back={() => setStep("item")} />;
  if (step === "whatif") {
    return (
      <Screen back={() => setStep("item")} actions={order}>
        <h1 className="text-4xl">What if it never comes?</h1>
        <p>When the seller says it’s delivered, we ask nine buyers at random.</p>
        <div className="grid grid-cols-[60px_1fr] items-center gap-x-4.5 gap-y-2 pt-1">
          <LoneDoor n={61} state="open" />
          <Case title="7 or more say yes">
            The seller gets the {dollars(locked)} each of you locked.
          </Case>
          <LoneDoor n={64} state="shut" />
          <Case title="3 or fewer say yes">Everyone gets their {dollars(locked)} back.</Case>
          <LoneDoor n={32} state="asked" />
          <Case title="In between">We ask {secondAsk(t.places)} more buyers, to be fair to both sides.</Case>
        </div>
        {t.upfront > 0n && (
          <Note>
            <p>
              <b>The {dollars(t.upfront)} isn’t covered.</b> It goes to the seller to get started, and you
              won’t get it back if they let you down.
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
            What if it never comes?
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
      {t.upfront > 0n && (
        <p className="text-base text-soft">
          The {dollars(t.upfront)} pays for making it. You won’t get that part back if they let you down.
        </p>
      )}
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
        places taken.{" "}
        {p.orders >= minimum ? "It’s going ahead." : `It goes ahead at ${minimum}.`}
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
            label={`To ${t.shop}`}
            value={dollars(t.upfront)}
            note={`Once ${t.minimum} people order. Not covered after that.`}
          />
        )}
        <Row label="Locked" value={dollars(locked)} note="Until buyers say it came, or back to you" />
        <Row label="Last day to order" value={day(t.order_by)} />
        <Row label="Arrives by" value={day(t.deliver_by)} />
      </dl>
      <Note>
        <p>
          <b>
            If fewer than {t.minimum} people order by {day(t.order_by)},
          </b>{" "}
          you get all {dollars(t.price)} back.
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
      <Screen picture={<Street n={place} state="shut" height={372} />}>
        <h1 className="text-[42px]">You’re number {place}</h1>
        <p className="text-lg">That’s your door. When your order turns up, it opens.</p>
        <Taken p={p} />
        <p className="flex items-start gap-2.5 text-base">
          <Icon name="lock" size={24} />
          <span>
            Your {dollars(t.price)} is safe for now. If {t.minimum} people don’t order, it all comes back.
          </span>
        </p>
      </Screen>
    );
  }
  const full = p.orders === t.places;
  return (
    <Screen
      top={[`Order ${String(place).padStart(3, "0")}`, `${dollars(locked)} locked`]}
      picture={<Street n={place} state="shut" height={214} />}
      actions={
        <Small>
          If {t.shop} hasn’t said it’s delivered by {day(t.deliver_by + t.grace)}, your {dollars(locked)}{" "}
          comes back.
        </Small>
      }
    >
      <h1 className="text-[34px]">It’s being made</h1>
      <ol className="pt-1.5">
        <Stop state="done" title="You paid" />
        <Stop state="done" title={full ? `All ${t.places} places taken` : `${p.orders} people have ordered`}>
          {t.shop} got {dollars(t.upfront * BigInt(p.orders))} to make them.
        </Stop>
        <Stop state="now" title="Being made">
          Due at your door by {day(t.deliver_by)}
        </Stop>
        <Stop state="next" title="Nine buyers are asked">
          It might be you
        </Stop>
        <Stop state="next" title="Paid, or your money back">
          Happens by itself
        </Stop>
      </ol>
    </Screen>
  );
}

function Stop({
  state,
  title,
  children,
}: {
  state: "done" | "now" | "next";
  title: string;
  children?: ReactNode;
}) {
  const dot = {
    done: "bg-lit",
    now: "bg-tom",
    next: "border-3 border-rule",
  }[state];
  return (
    <li className="group flex gap-3.5">
      <div className="flex flex-col items-center">
        <span className={`flex size-[26px] items-center justify-center rounded-full ${dot}`}>
          {state === "done" && <Icon name="tick" size={17} weight={3} />}
        </span>
        <span className="min-h-4 w-[3px] flex-1 bg-rule group-last:hidden" />
      </div>
      <div className="pb-4 group-last:pb-0">
        <div className="text-lg font-bold leading-[26px]">{title}</div>
        {children && <div className="text-[15px] text-soft">{children}</div>}
      </div>
    </li>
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
      <>
        <Small>It stays hidden until everyone’s been asked. That’s in {time}.</Small>
        <button type="button" className={quietLink} onClick={() => setChanging(true)}>
          Change my answer
        </button>
      </>
    );
    return said ? (
      <Screen picture={<Street n={place} state="open" height={372} lamp />} actions={change}>
        <h1 className="text-[42px]">Good. Enjoy it.</h1>
        <p className="text-lg">Your answer is in. We’re waiting for the others.</p>
      </Screen>
    ) : (
      <Screen picture={<Street n={place} state="shut" height={372} />} actions={change}>
        <h1 className="text-[42px]">Sorry to hear that</h1>
        <p className="text-lg">
          Your answer is in. If enough of the others say the same, everyone gets their locked money back.
        </p>
      </Screen>
    );
  }
  return (
    <Screen
      ground="wall"
      top={top}
      picture={<AskedNow p={p} />}
      actions={
        <ButtonLink href={`/p/${p.id}/draw`}>See how they were picked</ButtonLink>
      }
    >
      <h1 className="text-4xl">
        {p.split ? "More buyers are being asked" : "Nine buyers are being asked"}
      </h1>
      <p>
        {place && !p.asked.includes(place) ? "You weren’t picked this time. " : ""}They were drawn at random, and nobody could know who
        beforehand.
      </p>
      <p className="font-bold">
        {p.sealed} {p.sealed === 1 ? "has" : "have"} answered. We’ll all see what they said in {time}.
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
  const locked = (p.terms.price - p.terms.upfront) * BigInt(p.orders);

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
      picture={<Street n={place} state="shut" height={330} lamp />}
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
          <Small>You have {time}. Your answer stays hidden until everyone’s been asked.</Small>
        </>
      }
    >
      <h1 className="text-[44px]">Did yours come?</h1>
      <p>
        You’ve been picked from {p.orders} buyers. Your answer helps decide if {p.terms.shop} gets the{" "}
        {dollars(locked)}.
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
  const check = <ButtonLink href={`/p/${p.id}/draw`}>Check it yourself</ButtonLink>;
  const landed = useRefunded(p, place);

  if (p.status === "Paid") {
    return (
      <Screen
        ground="wall"
        top={top}
        picture={<Result p={p} />}
        actions={
          <>
            {check}
            <Small>The money was held on Stellar. Not by {t.shop}, and not by us.</Small>
          </>
        }
      >
        <h1 className="text-[38px]">
          {p.yes} of {answers(p)} said it came
        </h1>
        <p>
          {t.shop} has been paid the {dollars(locked * BigInt(p.orders))} that was locked. All done.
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
            ? `${p.orders} people ordered and ${t.shop} needed ${t.minimum}, so it isn’t going ahead. Nobody lost anything.`
            : `${t.shop} isn’t going ahead with it, so everyone has their ${whole ? "" : "locked "}money back.`}
        </p>
      </Screen>
    );
  }
  return (
    <Screen ground="pale" top={top} picture={<Result p={p} onLight />} actions={check}>
      <h1 className="text-[42px]">{place ? `Your ${back} is ${landed ? "back" : "on its way back"}` : "Buyers got their money back"}</h1>
      <p>
        Only {p.yes} of {answers(p)} said it came, and it took {needed(answers(p))}, so {t.shop} wasn’t paid. All {p.orders} buyers are
        getting their locked money back.
      </p>
      {place && (
        <dl>
          <Row big label={landed ? "Back with you" : "Coming back to you"} value={back} />
          {t.upfront > 0n && (
            <Row
              label={`Went to ${t.shop} at the start`}
              value={dollars(t.upfront)}
              note="This part wasn’t covered"
            />
          )}
        </dl>
      )}
    </Screen>
  );
}
