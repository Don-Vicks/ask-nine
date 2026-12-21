"use client";

// Beside the phone screen on a wide screen: the whole deal, in one place.
import Link from "next/link";
import type { ReactNode } from "react";
import { dollars, type Preorder } from "@/lib/market";
import network from "@/lib/network.json";
import { when } from "@/lib/words";

const Row = ({
  k,
  v,
  strong,
}: {
  k: string;
  v: ReactNode;
  strong?: boolean;
}) => (
  <div
    className={`flex justify-between gap-4 py-1 ${strong ? "font-semibold" : ""}`}
  >
    <span>{k}</span>
    <span className="font-mono">{v}</span>
  </div>
);

export function About({ p }: { p: Preorder }) {
  const t = p.terms;
  return (
    <aside className="hidden w-[340px] shrink-0 space-y-5 pt-2 text-[15px] lg:block">
      <div className="rounded-[22px] border border-rule bg-white p-6 shadow-[0_8px_30px_rgba(17,17,16,0.06)]">
        <div className="font-mono text-[12px] tracking-[0.08em] text-soft">
          PREORDER #{String(p.id)}
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-3">
          <span className="font-semibold">{t.item}</span>
          <span className="font-mono text-xl font-semibold">
            {dollars(t.price)}
          </span>
        </div>
        <div className="text-soft">{t.shop}</div>
        <div className="mt-4 border-t border-dashed border-[#bdbdb8] pt-3">
          <Row k="To the shop now" v={dollars(t.upfront)} />
          <Row
            k="Held until buyers confirm"
            v={dollars(t.price - t.upfront)}
            strong
          />
          {t.bond > 0n && (
            <Row k="Shop’s bond, per order" v={dollars(t.bond)} />
          )}
        </div>
        <div className="mt-3 border-t border-dashed border-[#bdbdb8] pt-3 text-soft">
          <Row k="Orders" v={`${p.orders} of ${t.places}`} />
          <Row k="Goes ahead at" v={t.minimum} />
          <Row k="Delivered by" v={when(t.deliver_by).split(",")[0]} />
        </div>
      </div>
      <div className="px-1">
        <div className="font-mono text-[12px] tracking-[0.08em] text-soft">
          HOW IT’S DECIDED
        </div>
        <p className="mt-1.5 text-soft">
          When the shop says it’s delivered, nine buyers are picked at random
          and asked if theirs came. 7 yes pays the shop. 3 or fewer refunds
          everyone. Answers stay sealed until all are in.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5">
          <Link
            href={`/p/${p.id}/draw`}
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            Check who was picked
          </Link>
          <a
            href={`https://stellar.expert/explorer/testnet/contract/${network.market}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center font-semibold underline"
          >
            See it on Stellar
          </a>
        </div>
      </div>
    </aside>
  );
}
