"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, use } from "react";
import { BuyerScreen } from "@/components/buyer";
import { Doors } from "@/components/doors";
import { PracticeControls } from "@/components/practice";
import { SellerScreen } from "@/components/seller";
import { Stage, Steps } from "@/components/stage";
import { Button, ButtonLink, Screen, useTop } from "@/components/ui";
import { useAutopilot, usePlace, usePreorder } from "@/lib/live";
import { useSaved } from "@/lib/saved";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      {/^\d{1,18}$/.test(id) ? <Live key={id} id={BigInt(id)} /> : <Missing />}
    </Suspense>
  );
}

function Live({ id }: { id: bigint }) {
  const asBuyer = useSearchParams().has("buyer");
  const { me, runs } = useSaved();
  const { data: p, isError, refetch } = usePreorder(id);
  const { data: place } = usePlace(id, me?.address, p?.orders ?? 0);
  useAutopilot(p, place);
  useTop(p?.status, p?.batches);

  if (p === null) return <Missing />;
  if (!p) {
    return (
      <Stage>
        <Screen
          ground="wall"
          actions={isError && <Button onClick={() => refetch()}>Try again</Button>}
          picture={
            <Doors
              alt=""
              className="mx-auto w-[70%] pt-8"
              doors={Array.from({ length: 9 }, (_, i) => ({ n: i, state: "empty" }))}
            />
          }
        >
          <h1 className="text-4xl">{isError ? "The connection dropped" : "One moment"}</h1>
        </Screen>
      </Stage>
    );
  }
  const selling = p.terms.seller === me?.address;
  const run = runs[String(id)];
  return (
    <Stage steps={<Steps p={p} />} side={run?.practice && <PracticeControls p={p} run={run} place={place ?? null} />}>
      {selling && !asBuyer ? (
        <SellerScreen p={p} me={me} />
      ) : (
        <BuyerScreen p={p} me={me} place={place ?? null} selling={selling} />
      )}
    </Stage>
  );
}

const Missing = () => (
  <Stage>
    <Screen
      ground="pale"
      actions={<ButtonLink href="/try">Try a practice one</ButtonLink>}
      picture={
        <Doors
          alt=""
          className="mx-auto w-[60%] pt-8"
          onLight
          doors={Array.from({ length: 9 }, (_, i) => ({ n: i, state: "empty" }))}
        />
      }
    >
      <h1 className="text-4xl">There’s no preorder with that number</h1>
      <p>Check the link you were sent.</p>
    </Screen>
  </Stage>
);
