"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useRef } from "react";
import { BuyerScreen } from "@/components/buyer";
import { Board } from "@/components/board";
import { ItemPicture } from "@/components/item";
import { Parcels } from "@/components/parcels";
import { PracticeControls } from "@/components/practice";
import { SellerScreen } from "@/components/seller";
import { About } from "@/components/about";
import { Announce, Offline, PhoneBar, Stage, Steps } from "@/components/stage";
import { Button, ButtonLink, Screen, useTop } from "@/components/ui";
import { useAutopilot, usePlace, usePreorder } from "@/lib/live";
import { useSaved } from "@/lib/saved";

export function PreorderPage({ id }: { id: string }) {
  return (
    <Suspense>
      {/^\d{1,18}$/.test(id) ? <Live key={id} id={BigInt(id)} /> : <Missing />}
    </Suspense>
  );
}

function Live({ id }: { id: bigint }) {
  const asBuyer = useSearchParams().has("buyer");
  const { me, runs } = useSaved();
  const { data: p, isError, failureCount, refetch } = usePreorder(id);
  const { data: place, isLoading: looking } = usePlace(id, me?.address, p?.orders ?? 0);
  useAutopilot(p, place);
  useTop(p?.status, p?.batches);

  // Someone with a place shouldn't see a stranger's screen first. Once something's
  // up, it stays: they could be partway through ordering.
  const shown = useRef(false);
  if (p && !looking) shown.current = true;

  if (p === null) return <Missing />;
  if (!p || !shown.current) {
    return (
      <Stage>
        <Screen
          actions={isError && <Button onClick={() => refetch()}>Try again</Button>}
        >
          <h1 className="text-[32px]">{isError ? "The connection dropped" : "One moment"}</h1>
          {!isError && <Nobody />}
        </Screen>
      </Stage>
    );
  }
  const selling = p.terms.seller === me?.address;
  const run = runs[String(id)];
  const practice = !!run?.practice;
  // Someone deciding whether to buy sees the product. After that, it's about what's happening.
  const mine = selling && !asBuyer;
  const showing = p.status !== "Open" || !!place || mine;
  const you = mine ? null : p.status === "Asking" && run?.playing && p.asked.includes(run.playing) ? run.playing : place;
  return (
    <Stage
      picture={showing ? <Board p={p} you={you} full /> : <ItemPicture p={p} />}
      steps={
        <>
          <PhoneBar practice={practice} selling={mine} />
          <Steps p={p} />
          {failureCount > 0 && <Offline />}
          <Announce />
        </>
      }
      side={run?.practice ? <PracticeControls p={p} run={run} place={place ?? null} /> : <About p={p} />}
    >
      {mine ? (
        <SellerScreen p={p} me={me} />
      ) : (
        <BuyerScreen
          p={p}
          me={me}
          place={place ?? null}
          looking={looking}
          selling={selling}
          practice={practice}
        />
      )}
    </Stage>
  );
}

/** Nine places with nobody in them. */
const Nobody = () => <Parcels alt="" parcels={Array.from({ length: 9 }, (_, i) => ({ n: i, state: "empty" }))} />;

const Missing = () => (
  <Stage>
    <Screen
      actions={<ButtonLink href="/try">Try a practice one</ButtonLink>}
    >
      <h1 className="text-[32px]">There’s no preorder with that number</h1>
      <p>Check the link you were sent.</p>
      <Nobody />
    </Screen>
  </Stage>
);
