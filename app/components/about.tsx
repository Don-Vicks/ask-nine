"use client";

// Under the screen: what happened when, and where to check that all this is true.
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { timeOf } from "@/lib/drand";
import { market } from "@/lib/live";
import type { Batch, Preorder } from "@/lib/market";
import network from "@/lib/network.json";
import replays from "@/lib/replays.json";
import { when } from "./ui";

/** Opened with `npm run usdc-shop`, for anyone to try. The first is still taking orders. */
const TO_TRY = ["238", network.usdcPreorder];
/** Played with `npm run dollars`. */
const IN_USDC = "215";
const link = "inline-flex min-h-11 items-center font-semibold underline";

export function About({ p }: { p: Preorder }) {
  // We ran the ones on /watch ourselves, and the one in Circle's dollar.
  const usdc = p.terms.token === network.usdc;
  const ours = replays.some((r) => r.id === String(p.id)) || String(p.id) === IN_USDC;
  const over = p.status === "Paid" || p.status === "Refunded";
  const toTry = `/p/${network.usdcPreorder}`;
  const isToTry = TO_TRY.includes(String(p.id));
  return (
    <aside className="mx-6 border-t border-rule pb-6 pt-4 text-[15px] lg:pb-0">
      {ours && (
        <p className="mb-5">
          <b className="font-semibold">This was a test run.</b> We played the shop and all {p.orders} buyers, with{" "}
          {usdc ? "test money from Circle" : "practice money"}.
        </p>
      )}
      {isToTry && (
        <p className="mb-5">
          <b className="font-semibold">This shop is made up, and it’s ours.</b> We opened it so anyone can try ordering
          with test USDC. Nothing gets sewn or sent, and it takes orders for weeks, so{" "}
          <Link href={`/p/${IN_USDC}`} className="underline">
            see how a finished one ended
          </Link>
          .
        </p>
      )}
      {usdc && (
        <p className="mb-5">
          <b className="font-semibold">Paid in Circle’s test USDC,</b> not our practice dollar. The contract takes any
          Stellar token.{" "}
          {ours && network.usdcPreorder && (
            <>
              <Link href={toTry} className="underline">
                Try ordering with it
              </Link>{" "}
              or{" "}
            </>
          )}
          <a href={`${network.contractPage}${network.usdc}`} target="_blank" rel="noreferrer" className="underline">
            {ours && network.usdcPreorder ? "see the token" : "See the token"}
          </a>
        </p>
      )}
      {over && p.batches > 0 && <Happened p={p} />}
      <b className="font-semibold">Preorder {String(p.id)} runs on Stellar</b>
      <p className="mt-1 text-soft">The shop can’t move the held money, and neither can we.</p>
      <div className="mt-1 flex flex-wrap gap-x-5">
        {/* A finished one has this on the screen above. */}
        {!over && p.batches > 0 && (
          <Link href={`/p/${p.id}/draw`} className={`${link} max-lg:hidden`}>
            Check who was picked
          </Link>
        )}
        <a href={`${network.contractPage}${network.market}`} target="_blank" rel="noreferrer" className={link}>
          See it on Stellar
        </a>
      </div>
    </aside>
  );
}

type Step = { what: string; at?: number; tx?: string };

/** Only the times Stellar keeps. It doesn't keep when orders closed or when the money moved. */
function steps(p: Preorder, batches: Batch[]): Step[] {
  // We have every transaction of the ones on /watch.
  const known = replays.find((r) => r.id === String(p.id));
  const list: Step[] = [
    // The contract sets the draw for a minute after the shop says so.
    { what: "The shop said it was delivered", at: timeOf(Number(batches[0].round)) - 60, tx: known?.delivered },
  ];
  batches.forEach((b, i) => {
    const n = b.places.length;
    list.push(
      {
        what: i ? `${n} more ${n === 1 ? "buyer was" : "buyers were"} picked` : `${n === 9 ? "Nine" : n} buyers were picked`,
        at: Number(b.closes - p.terms.answer_secs),
        tx: known?.groups[i].draw,
      },
      { what: "Answering closed", at: Number(b.closes), tx: known?.groups[i].opened },
    );
  });
  if (known) {
    list.push(
      p.status === "Paid"
        ? { what: "The shop got the held money", tx: known.settled }
        : { what: "Buyers got their money back", tx: known.refunded },
    );
  }
  return list;
}

function Happened({ p }: { p: Preorder }) {
  const { data: batches } = useQuery({
    queryKey: ["batches", String(p.id), p.batches],
    queryFn: async () => {
      const all = await Promise.all(Array.from({ length: p.batches }, (_, i) => market().batch(p.id, i + 1)));
      return all.filter((b) => b !== null);
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
  if (batches?.length !== p.batches) return null;
  return (
    <section className="mb-5">
      <h2 className="text-[20px]">What happened</h2>
      <ol className="mt-1.5">
        {steps(p, batches).map(({ what, at, tx }, i) => (
          <li key={i} className="flex min-h-11 items-center justify-between gap-4 border-b border-rule py-2 last:border-0">
            {tx ? (
              <a href={`${network.txPage}${tx}`} target="_blank" rel="noreferrer" className="font-medium underline">
                {what}
              </a>
            ) : (
              <span className="font-medium">{what}</span>
            )}
            {at && <span className="shrink-0 text-soft">{when(at)}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
