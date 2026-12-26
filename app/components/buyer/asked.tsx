"use client";

// Nine are being picked, or asked if theirs came. The person looking may be one of them.
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { market, sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { askedEarly } from "@/lib/notices";
import { saveRun, useSaved } from "@/lib/saved";
import { Board } from "../board";
import { MessageShop } from "../contact";
import { YouWerePicked } from "../item";
import { News } from "../news";
import { Drawing, isSoon, Rule, useEarly, useGroup, usePart } from "../results";
import { ShopMoney } from "../trail";
import { Button, left, Oops, quietLink, Screen, Small, useTop, when } from "../ui";
import type { Props, Top, Ways } from "./shared";

/** Between groups, what happened to the buyer who's looking. */
export function Picking({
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

export function Asking({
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
  const early = useEarly(p);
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
      {early > 0 && (
        <p>
          <b>The shop says it’s delivered, {early} days early.</b>
        </p>
      )}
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
  const early = useEarly(p);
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
      {early > 0 ? (
        <p>
          <b>{askedEarly(early)}</b> Say yes if your order has reached you, even if you don’t love it.
        </p>
      ) : (
        <p>
          {p.terms.shop} says it’s delivered. <b>Say yes</b> if your order reached you, even if you don’t love it.{" "}
          <b>Say no</b> if it never came.
        </p>
      )}
      <Rule p={p} />
    </Screen>
  );
}
