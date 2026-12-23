"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { now as clock } from "@/lib/clock";
import { market, sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { type Run, saved, saveRun, STORIES, type Story } from "@/lib/saved";
import { useGroup } from "./results";
import { Practice } from "./stage";
import { Button, ButtonLink, Oops, quietLink } from "./ui";

const ENDINGS = Object.keys(STORIES) as Story[];

/** One person trying this out has to be everyone else too. Shows up only when there's something to do. */
export function PracticeControls({ p, run, place }: { p: Preorder; run: Run; place: number | null }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const group = useGroup(p);
  const { places } = p.terms;
  const selling = run.seller === "me";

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

  if (p.status === "Open" && p.orders < places) {
    if (!selling && !place) return null;
    if (p.orders < Math.min(run.fillTo, places)) {
      return <Practice selling={selling} title={`Pretend buyers are ordering: ${p.orders} of ${places}`} />;
    }
    return (
      <Practice selling={selling} title="It needs 20 orders to go ahead. Send in pretend buyers">
        <Button look="ink" onClick={() => saveRun(p.id, { fillTo: places })}>
          Send {places - p.orders} buyers
        </Button>
      </Practice>
    );
  }

  if (p.status === "Open" && selling) {
    return (
      <Practice selling={selling} title="Pick an ending: how many really arrive?">
        <p className="text-[14px] text-soft">
          This decides how the pretend buyers answer. Then tap “They’ve all been delivered”.
        </p>
        <div role="group" aria-label="How many really arrive?" className="grid grid-cols-3 gap-2">
          {ENDINGS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={run.story === s}
              onClick={() => saveRun(p.id, { story: s })}
              className="min-h-12 rounded-full border-[1.5px] border-ink px-2 font-semibold aria-pressed:bg-ink aria-pressed:text-white"
            >
              {STORIES[s].label}
            </button>
          ))}
        </div>
      </Practice>
    );
  }

  if (p.status === "Open") {
    return (
      <Practice selling={selling} title="Skip to delivery day. How many jackets really arrived?">
        <p className="text-[14px] text-soft">This decides how the pretend buyers answer. Then nine are picked.</p>
        {problem && <Oops>{problem}</Oops>}
        {busy ? (
          <Button look="ink" disabled>
            One moment…
          </Button>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {ENDINGS.map((s) => (
                <Button
                  key={s}
                  look="ink"
                  className="px-2!"
                  onClick={() => {
                    saveRun(p.id, { story: s });
                    asShop((shop) => market().delivered(p.id, shop));
                  }}
                >
                  {STORIES[s].label}
                </Button>
              ))}
            </div>
            <button
              type="button"
              className={quietLink}
              onClick={() => asShop((shop) => market().cancel(p.id, shop))}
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
      <Practice selling={selling} title="That’s it. Try another ending?">
        <ButtonLink look="ink" href={selling ? "/sell?practice" : "/try"}>
          Start again
        </ButtonLink>
        <Link href={selling ? "/try" : "/sell?practice"} className={quietLink}>
          {selling ? "Try buying" : "Try selling"}
        </Link>
      </Practice>
    );
  }

  const canStandIn =
    p.status === "Asking" &&
    !selling &&
    clock() < Number(p.closes) - 10 &&
    group.sure &&
    !group.places.includes(place ?? 0) &&
    !group.places.includes(run.playing ?? 0);
  if (!canStandIn) return null;
  return (
    <Practice selling={selling} title="You weren’t one of the nine. See what they see?">
      <Button look="ink" onClick={() => saveRun(p.id, { playing: group.places[4] })}>
        Answer as buyer {group.places[4]}
      </Button>
    </Practice>
  );
}
