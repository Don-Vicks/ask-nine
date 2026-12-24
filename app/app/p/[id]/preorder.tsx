"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, Suspense, useRef, useState } from "react";
import { BuyerScreen } from "@/components/buyer";
import { Board } from "@/components/board";
import { ItemPicture } from "@/components/item";
import { Parcels } from "@/components/parcels";
import { Buzz, PracticeControls, Sides } from "@/components/practice";
import { SellerScreen } from "@/components/seller";
import { About } from "@/components/about";
import { Announce, Offline, PhoneBar, Stage, Steps } from "@/components/stage";
import { Button, ButtonLink, Screen, useTop } from "@/components/ui";
import { useAutopilot, usePlace, usePreorder } from "@/lib/live";
import { useSaved } from "@/lib/saved";

export function PreorderPage({ id, first }: { id: string; /** What to read while this loads. */ first: ReactNode }) {
  return (
    <Suspense>
      {/^\d{1,18}$/.test(id) ? <Live key={id} id={BigInt(id)} first={first} /> : <Missing />}
    </Suspense>
  );
}

function Live({ id, first }: { id: bigint; first: ReactNode }) {
  const asBuyer = useSearchParams().has("buyer");
  const { me, shop, runs } = useSaved();
  const [asShop, setAsShop] = useState(false);
  const { data: p, dataUpdatedAt, errorUpdatedAt, refetch } = usePreorder(id);
  // A finished one can't change, so we've stopped looking. Before that, it stays true until something loads.
  const over = p?.status === "Paid" || p?.status === "Refunded";
  const lost = !over && errorUpdatedAt > dataUpdatedAt;
  const { data: place, isLoading: looking } = usePlace(id, me?.address, p?.orders ?? 0);
  useAutopilot(p, place);
  useTop(p?.status, p?.batches, asShop);

  // Someone with a place shouldn't see a stranger's screen first. Once something's
  // up, it stays: they could be partway through ordering.
  const shown = useRef(false);
  if (p && !looking) shown.current = true;

  if (p === null) return <Missing />;
  if (!p || !shown.current) {
    return (
      <Stage
        steps={
          <>
            <PhoneBar />
            {lost && <Offline />}
          </>
        }
      >
        <Screen actions={lost && <Button onClick={() => refetch()}>Try again</Button>}>{first}</Screen>
      </Stage>
    );
  }
  const selling = p.terms.seller === me?.address;
  const run = runs[String(id)];
  const practice = !!run?.practice;
  // Someone deciding whether to buy sees the product. After that, it's about what's happening.
  // In practice this browser has the shop's key too, so they can look from its side.
  const both = practice && run.seller === "shop" && !!shop && !!place;
  const mine = (selling && !asBuyer) || (both && asShop);
  const showing = p.status !== "Open" || !!place || mine;
  const you = mine ? null : p.status === "Asking" && run?.playing && p.asked.includes(run.playing) ? run.playing : place;
  return (
    <Stage
      picture={showing ? <Board p={p} you={you} full /> : <ItemPicture p={p} />}
      steps={
        <>
          <PhoneBar practice={practice} selling={mine} />
          {both && <Sides shop={asShop} change={setAsShop} />}
          <Steps p={p} />
          {practice && <Buzz p={p} run={run} shop={mine} place={place ?? null} />}
          {lost && <Offline />}
          <Announce />
        </>
      }
      side={run?.practice ? <PracticeControls p={p} run={run} place={place ?? null} asShop={mine} /> : <About p={p} />}
    >
      {mine ? (
        <SellerScreen p={p} me={both && asShop ? shop : me!} />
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
  <Stage steps={<PhoneBar />}>
    <Screen
      actions={<ButtonLink href="/try">Try a practice one</ButtonLink>}
    >
      <h1 className="text-[32px]">There’s no preorder with that number</h1>
      <p>Check the link you were sent.</p>
      <Nobody />
    </Screen>
  </Stage>
);
