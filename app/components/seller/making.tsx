"use client";

// Orders have closed. They make them, send them, and say when everyone has theirs.
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { Person } from "@/lib/chain";
import { earlyAt } from "@/lib/early";
import { market, onlyHere, sorry } from "@/lib/live";
import { dollars, type Preorder, secondAsk } from "@/lib/market";
import { PRETEND_SIZES } from "@/lib/pretend";
import { nudge, saidWho, useReady, useSizes } from "@/lib/shop";
import { Board } from "../board";
import { ItemLine } from "../item";
import { News, PostNews } from "../news";
import { PickEnding } from "../practice";
import { Arrived, CuttingList, ToSend } from "../to-send";
import { Button, day, Note, Oops, quietLink, Row, Screen, useNow, useTop, when } from "../ui";
import { CallOff } from "./calling-off";
import { EditListing } from "./editing";
import { Money, NextSteps, type Parcels, ShopBell } from "./shared";

export function Making({ p, me, practice, parcels }: { p: Preorder; me: Person; practice: boolean; parcels: Parcels }) {
  const client = useQueryClient();
  const now = useNow();
  const { store } = useReady();
  const [view, setView] = useState<"making" | "list" | "edit" | "news" | "sure" | "cancel">("making");
  const { list } = parcels;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { terms: t } = p;
  const each = t.price - t.upfront;
  const backEach = each + t.bond;
  const last = t.deliver_by + t.grace;
  const late = now > Number(t.deliver_by);
  const early = earlyAt(t, now);
  useTop(view);
  const saved = useSizes(p.id).sizes;
  const sizes = practice ? PRETEND_SIZES : saved;
  // Someone with no address on the list hasn't been sent anything either.
  const toGo = list ? p.orders - list.filter((d) => d.sent).length : p.orders;
  // But there's nothing to tick for them, so only the rest can keep the shop here.
  const toTick = list?.length ? list.filter((d) => !d.sent).length : p.orders;
  const noAddress = list ? p.orders - list.length : 0;
  const unsent = list && !practice ? toGo : 0;
  const lists = store || practice;
  // Orders have closed, so the shop's list may be open. Only if looking takes no fingerprint.
  useEffect(() => {
    if (store && !practice && !list && saidWho(me)) void parcels.load();
  }, [store, practice, me.address]);
  // Addresses that were still on their way will be there soon.
  const { notYet } = parcels;
  const look = useRef(parcels.load);
  look.current = parcels.load;
  useEffect(() => {
    if (!notYet) return;
    const timer = setInterval(() => saidWho(me) && void look.current(true), 60_000);
    return () => clearInterval(timer);
  }, [!!notYet, me.address]);
  const all = dollars(each * BigInt(p.orders));

  async function ask() {
    setBusy(true);
    setProblem("");
    try {
      await market().delivered(p.id, me);
      nudge(p.id);
      await client.invalidateQueries({ queryKey: ["preorder"] });
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  if (view === "list" && list) {
    return (
      <ToSend p={p} parcels={parcels} practice={practice} back={() => setView("making")} />
    );
  }
  if (view === "edit") return <EditListing p={p} me={me} back={() => setView("making")} />;
  if (view === "news") return <PostNews p={p} me={me} practice={practice} back={() => setView("making")} />;
  if (view === "cancel") return <CallOff p={p} me={me} back={() => setView("making")} />;
  if (view === "sure") {
    return (
      <Screen
        back={() => setView("making")}
        actions={
          <>
            {problem && <Oops>{problem}</Oops>}
            <Button icon={practice || onlyHere(me) ? undefined : "finger"} onClick={ask} disabled={busy}>
              {busy ? "One moment…" : "Yes, ask nine buyers"}
            </Button>
            <Button look="line" onClick={() => setView("making")} disabled={busy}>
              Not yet
            </Button>
          </>
        }
      >
        <h1 className="text-[34px]">Has everyone got theirs?</h1>
        <p>
          Nine random buyers will be asked. You can only do this once, so wait until they’ve all landed.
        </p>
        {early > 0 && (
          <p>
            <b>That’s {early} days early.</b> Only say so if they’ve all come: buyers who haven’t got theirs will say no.
          </p>
        )}
        {list && <Arrived p={p} list={list} here={parcels.here} />}
        {unsent > 0 && (
          <Oops>
            {unsent} of {p.orders} {unsent === 1 ? "isn’t" : "aren’t"} ticked as sent. If {unsent === 1 ? "it hasn’t" : "they haven’t"}{" "}
            gone out yet, wait.
          </Oops>
        )}
        <Note>
          <p>
            <b>7 or more say yes:</b> you get {all}
          </p>
          <p>
            <b>3 or fewer:</b> buyers get it back
          </p>
          <p>
            <b>In between:</b> {secondAsk(p.orders)} more are asked
          </p>
        </Note>
        <Money p={p} />
        {practice && <PickEnding p={p} />}
      </Screen>
    );
  }
  const toSend = (look: "ink" | "line") => (
    <Button look={look} onClick={async () => (await parcels.load()) && setView("list")} disabled={busy || parcels.busy}>
      {parcels.busy ? "One moment…" : toTick > 0 && list?.some((d) => d.sent) ? `See who’s left to send: ${toTick}` : "Sizes and addresses"}
    </Button>
  );
  // It can't be undone, so it isn't the thing to press until everything has gone out.
  const delivered = (look: "ink" | "line") => (
    <Button
      look={look}
      onClick={async () => {
        // To say how many aren't ticked off. Not having the list doesn't stop them.
        if (store && !practice && saidWho(me)) await parcels.load();
        setView("sure");
      }}
      disabled={busy || parcels.busy}
    >
      They’ve all been delivered
    </Button>
  );
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      next={lists && (toTick > 0 || noAddress > 0) ? toSend("ink") : delivered("ink")}
      actions={
        <>
          {parcels.problem && <Oops>{parcels.problem}</Oops>}
          {notYet && <p role="status">{notYet}</p>}
          {lists && (toTick > 0 || noAddress > 0 ? delivered("line") : toSend("line"))}
          {lists && (
            <button type="button" className={quietLink} onClick={() => setView("news")} disabled={busy}>
              Post an update for buyers
            </button>
          )}
          {store && !practice && (
            <button type="button" className={quietLink} onClick={() => setView("edit")} disabled={busy}>
              Change how buyers reach you
            </button>
          )}
          <button type="button" className={quietLink} onClick={() => setView("cancel")} disabled={busy}>
            Call it off
          </button>
        </>
      }
    >
      <h1 className="text-[34px]">{late ? "Have they been delivered?" : `${p.orders} sold. Now make them.`}</h1>
      {list && <Arrived p={p} list={list} here={parcels.here} />}
      {list && sizes.length > 0 && <CuttingList sizes={sizes} list={list} orders={p.orders} />}
      {noAddress > 0 && (
        <p>
          <b>
            {noAddress} {noAddress === 1 ? "buyer hasn’t" : "buyers haven’t"} given an address here.
          </b>{" "}
          Post an update to ask, and check they’ve got theirs before you say they’re all delivered.
        </p>
      )}
      <Board p={p} />
      {late && (
        <p>
          They were due by {day(t.deliver_by)}. If you don’t say they’re delivered by <b>{when(last)}</b>, buyers get{" "}
          {dollars(backEach)} back each.
        </p>
      )}
      <dl>
        {t.upfront > 0n && <Row big label="Yours now" value={dollars(t.upfront * BigInt(p.orders))} />}
        <Row label="Held until buyers confirm" value={all} note="Yours when buyers say it came" />
        {!late && (
          <Row
            label="Deliver by"
            value={day(t.deliver_by)}
            note={`After ${day(last)}, buyers get ${dollars(backEach)} back each`}
          />
        )}
      </dl>
      <Money p={p} />
      {!practice && <ShopBell p={p} me={me} />}
      <News p={p} />
      <NextSteps
        at={toTick > 0 || noAddress > 0 ? 0 : 1}
        steps={[
          `Make them and send them out by ${day(t.deliver_by)}.`,
          "When everyone has theirs, tap “They’ve all been delivered”.",
          `Nine random buyers are asked. 7 yes and the held ${all} is yours.`,
        ]}
      />
    </Screen>
  );
}
