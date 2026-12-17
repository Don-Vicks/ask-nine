"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { market, sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { type Run, saved, saveRun, STORIES, type Story } from "@/lib/saved";
import { useGroup } from "./results";
import { Practice } from "./stage";
import { Button, ButtonLink, Oops, quietLink } from "./ui";

/** One person trying this out has to be everyone else too. These are the strings. */
export function PracticeControls({ p, run, place }: { p: Preorder; run: Run; place: number | null }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const group = useGroup(p);
  const { places } = p.terms;
  const selling = run.seller === "me";
  const filling = p.orders < Math.min(run.fillTo, places);

  async function asShop(act: (shop: NonNullable<ReturnType<typeof saved>["shop"]>) => Promise<unknown>) {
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

  const story = (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-bold">What really happened to the {places}?</legend>
      {(Object.keys(STORIES) as Story[]).map((s) => (
        <label
          key={s}
          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-box border-2 border-ink px-3.5 font-semibold has-checked:bg-ink has-checked:text-white"
        >
          <input
            type="radio"
            name="story"
            className="size-5 accent-lit"
            checked={run.story === s}
            onChange={() => saveRun(p.id, { story: s })}
          />
          {STORIES[s].label}
        </label>
      ))}
    </fieldset>
  );

  if (p.status === "Open" && p.orders < places) {
    if (selling) {
      return (
        <Practice title="You’re the only person here">
          <p>So practice buyers will order. Each one really pays, with practice money.</p>
          {filling ? (
            <p className="font-bold">
              {p.orders} of {places} in…
            </p>
          ) : (
            <Button look="ink" onClick={() => saveRun(p.id, { fillTo: places })}>
              Send {places - p.orders} buyers
            </Button>
          )}
        </Practice>
      );
    }
    return (
      <Practice title="This one’s yours to try">
        {place ? (
          <>
            <p>
              Practice buyers are taking the other places. It takes about half a minute, and each one
              really pays.
            </p>
            {!filling && (
              <Button look="ink" onClick={() => saveRun(p.id, { fillTo: places })}>
                Send {places - p.orders} more buyers
              </Button>
            )}
          </>
        ) : (
          <p>
            The shop and the other buyers are played for you. The money is practice money, but the rules
            are running for real on Stellar’s test network. Go ahead and order.
          </p>
        )}
      </Practice>
    );
  }
  if (p.status === "Open") {
    return (
      <Practice title={selling ? "Before you say delivered" : "Skip ahead to delivery day"}>
        {story}
        {selling ? (
          <p>Practice buyers will tell the truth about it when they’re asked.</p>
        ) : (
          <>
            <p>
              Northgate will say they’ve all been delivered, true or not. Practice buyers will tell the
              truth. If you’re picked, say what you like.
            </p>
            {problem && <Oops>{problem}</Oops>}
            <Button look="ink" disabled={busy} onClick={() => asShop((shop) => market().delivered(p.id, shop))}>
              {busy ? "One moment…" : "Northgate says “delivered”"}
            </Button>
            <button
              type="button"
              className={quietLink}
              disabled={busy}
              onClick={() => asShop((shop) => market().cancel(p.id, shop))}
            >
              Northgate calls it off instead
            </button>
          </>
        )}
      </Practice>
    );
  }
  if (p.status === "Paid" || p.status === "Refunded") {
    return (
      <Practice title="That’s the whole thing">
        <p>Nobody ran it. The rules did, on Stellar’s test network.</p>
        <ButtonLink look="ink" href={selling ? "/sell" : "/try"}>
          Try a different ending
        </ButtonLink>
        <Link href={selling ? "/try" : "/sell"} className={quietLink}>
          {selling ? "Try it as a buyer" : "Try it as a seller"}
        </Link>
      </Practice>
    );
  }
  if (p.status === "Asking" && !selling && group.sure && !group.places.includes(place ?? 0)) {
    const standIn = group.places.includes(run.playing ?? 0);
    return (
      <Practice title={standIn ? `You’re number ${run.playing} for now` : "Want to be asked?"}>
        <p>
          {standIn
            ? "Say what you like. Your answer replaces what they would have said."
            : p.asked.includes(place ?? 0)
              ? "You’ve had your say, but you can stand in for one of these too."
              : "You weren’t picked, but you can stand in for someone who was, and answer for them."}
        </p>
        {!standIn && (
          <Button look="ink" onClick={() => saveRun(p.id, { playing: group.places[4] })}>
            Be number {group.places[4]}
          </Button>
        )}
      </Practice>
    );
  }
  return (
    <Practice title="Practice runs fast">
      <p>
        Buyers get 90 seconds to answer here. In a real one, they’d get a day or more.
      </p>
      <p>{STORIES[run.story].label}, so that’s what practice buyers will say.</p>
    </Practice>
  );
}
