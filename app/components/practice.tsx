"use client";

import { GOODS } from "@/lib/example";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { now as clock } from "@/lib/clock";
import { market, sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { type Run, saved, saveRun, STORIES, type Story, useSaved } from "@/lib/saved";
import { forBuyers, forShop, onItsWay, picked } from "@/lib/notices";
import { YOU } from "@/lib/pretend";
import { Icon } from "./icons";
import { useGroup } from "./results";
import { Practice } from "./stage";
import { Button, ButtonLink, Oops, quietLink } from "./ui";

const ENDINGS = Object.keys(STORIES) as Story[];

/** For someone practising as the shop: how the pretend buyers will answer. */
export function PickEnding({ p }: { p: Preorder }) {
  const { runs } = useSaved();
  const story = runs[String(p.id)]?.story;
  return (
    <div role="group" aria-labelledby="ending" className="space-y-3 rounded-box bg-sun p-4.5">
      <div>
        <h2 id="ending" className="text-[19px]">How many really arrived?</h2>
        <p className="text-[14px]">This is practice, so you choose how the pretend buyers answer.</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {ENDINGS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={story === s}
            onClick={() => saveRun(p.id, { story: s })}
            className="min-h-12 rounded-full border-[1.5px] border-ink px-2 text-[15px] font-semibold aria-pressed:bg-ink aria-pressed:text-white"
          >
            {STORIES[s].label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One person trying this out has to be everyone else too. Shows up only when there's something to do. */
export function PracticeControls({ p, run, place, asShop = false }: { p: Preorder; run: Run; place: number | null; /** Looking from the shop's side. */ asShop?: boolean }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const group = useGroup(p);
  const { places } = p.terms;
  const selling = asShop || run.seller === "me";
  const mine = run.seller === "me";

  async function playShop(act: (shop: NonNullable<ReturnType<typeof saved>["shop"]>) => Promise<unknown>) {
    setBusy(true);
    setProblem("");
    try {
      await act(saved().shop!);
      await client.invalidateQueries({ queryKey: ["preorder"] });
    } catch (e) {
      setProblem(sorry(e));
    }
    setBusy(false);
  }

  if (p.status === "Open" && p.orders < places) {
    if (!selling && !place) return null;
    if (p.orders < Math.min(run.fillTo, places)) {
      return <Practice selling={selling} title={`Pretend buyers are ordering: ${p.orders} of ${places}`} />;
    }
    return (
      <Practice selling={selling} title="It needs 20 orders to go ahead. Send in pretend buyers">
        <Button onClick={() => saveRun(p.id, { fillTo: places })}>
          Send {places - p.orders} buyers
        </Button>
      </Practice>
    );
  }

  // Someone selling picks the ending where they say it's delivered.
  if (p.status === "Open" && selling) return null;

  if (p.status === "Open") {
    return (
      <Practice selling={selling} title="Skip to delivery day. How many really arrived?">
        <p className="text-[14px] text-soft">This decides how the pretend buyers answer. Then nine are picked.</p>
        {problem && <Oops>{problem}</Oops>}
        {busy ? (
          <Button disabled>Telling Stellar…</Button>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {ENDINGS.map((s) => (
                <Button
                  key={s}
                  className="px-2!"
                  onClick={() => {
                    saveRun(p.id, { story: s });
                    playShop((shop) => market().delivered(p.id, shop));
                  }}
                >
                  {STORIES[s].label}
                </Button>
              ))}
            </div>
            <button
              type="button"
              className={quietLink}
              onClick={() => playShop((shop) => market().cancel(p.id, shop))}
            >
              Or the shop cancels
            </button>
          </>
        )}
      </Practice>
    );
  }

  if (p.status === "Paid" || p.status === "Refunded") {
    return (
      <Practice selling={selling} over title="That’s it. It ran on Stellar, start to finish">
        <ButtonLink href={mine ? "/sell?practice" : `/try?item=${Math.max(0, GOODS.findIndex((g) => g.item === p.terms.item))}`}>
          Try another ending
        </ButtonLink>
        <Link href={mine ? "/try" : "/sell?practice"} className={quietLink}>
          {mine ? "Try buying" : "Open one as the shop"}
        </Link>
      </Practice>
    );
  }

  // Only the first time round: after that they may have been asked already, and it can be just one buyer.
  const canStandIn =
    p.status === "Asking" &&
    p.batches === 1 &&
    !selling &&
    clock() < Number(p.closes) - 10 &&
    group.sure &&
    !group.places.includes(place ?? 0) &&
    !group.places.includes(run.playing ?? 0);
  if (!canStandIn) {
    // Nothing to press while the clock runs, or once they've answered.
    if (p.status === "Asking" && group.places.includes(run.playing ?? place ?? 0) && run.said[p.batches] === undefined) return null;
    return (
      <Practice selling={selling} over title="While you wait">
        <p className="text-[15px] font-normal text-soft">
          Buyers get 90 seconds here, and days in real life. A clear result takes about 3 minutes. A close one asks more
          buyers, so about 8.
        </p>
        <div className="flex flex-wrap gap-x-5">
          <a href="/watch" target="_blank" className={quietLink}>
            Watch one that’s finished
          </a>
          <a href="/cheat" target="_blank" className={quietLink}>
            Try to cheat it
          </a>
        </div>
      </Practice>
    );
  }
  return (
    <Practice selling={selling} title="You weren’t one of the nine. See what they see?">
      <Button onClick={() => saveRun(p.id, { playing: group.places[4] })}>
        {/* We answer for them after a while. Theirs replaces it. */}
        {p.sealed < group.places.length ? "Answer as" : "Change the answer of"} buyer {group.places[4]}
      </Button>
    </Practice>
  );
}

/** Trying it out, you can be on either side of the same preorder. */
export function Sides({ shop, change }: { shop: boolean; change: (shop: boolean) => void }) {
  return (
    <div role="group" aria-label="Whose phone to look at" className="mx-6 mt-3 grid grid-cols-2 gap-1 rounded-full bg-wall p-1">
      {[false, true].map((side) => (
        <button
          key={String(side)}
          type="button"
          aria-pressed={side === shop}
          onClick={() => change(side)}
          className={`min-h-11 rounded-full px-2 text-[15px] font-semibold ${side === shop ? "bg-ink text-white" : "text-ink"}`}
        >
          {side ? "The shop’s phone" : "Your phone"}
        </button>
      ))}
    </div>
  );
}

/** What this side would just have been sent. The same words our server sends for a real one. */
export function Buzz({ p, run, shop, place }: { p: Preorder; run: Run; shop: boolean; place: number | null }) {
  const now = clock();
  const group = useGroup(p);
  const asked =
    p.status === "Asking" && !!place && group.sure && group.places.includes(place) && run.said[p.batches] === undefined && now < Number(p.closes);
  const due = shop
    ? forShop(p, now)
    : asked
      ? picked(p, now)
      : p.status === "Open" && run.sent?.[YOU]
        ? onItsWay(p, now)
        : forBuyers(p, now);
  if ((!shop && !place) || !due) return null;
  const { title } = due.write();
  return (
    <p className="mx-6 mt-2.5 flex items-center gap-2.5 rounded-[14px] bg-sun px-3.5 py-2.5 text-[15px] leading-tight">
      <Icon name="bell" size={19} weight={2} />
      <span>
        <span className="sr-only">{shop ? "The shop’s" : "Your"} phone says: </span>
        <b className="font-semibold">{title}</b>
      </span>
    </p>
  );
}
