"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, use } from "react";
import { Icon } from "@/components/doors";
import { answers, AskedNow, Result } from "@/components/results";
import { Button, ButtonLink, Nav } from "@/components/ui";
import { checkAll } from "@/lib/check";
import { timeOf } from "@/lib/drand";
import { market, useAutopilot, usePreorder } from "@/lib/live";
import { dollars } from "@/lib/market";
import network from "@/lib/network.json";

const explorer = `https://stellar.expert/explorer/testnet/contract/${network.market}`;
const drand = (round: number) =>
  `https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/${round}`;

export default function Draw({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const known = /^\d{1,18}$/.test(id);
  return (
    <div className="min-h-dvh bg-pale text-lg font-medium leading-[1.45]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-8">
        <Nav />
        {known ? <Checked id={BigInt(id)} /> : <h1 className="py-10 text-5xl">No such preorder</h1>}
      </div>
    </div>
  );
}

function Checked({ id }: { id: bigint }) {
  const { data: p, isError } = usePreorder(id);
  useAutopilot(p, null);
  const work = useQuery({
    queryKey: ["check", String(id), p?.batches, p?.status],
    queryFn: () => checkAll(market(), p!),
    enabled: !!p && p.batches > 0,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 2,
  });

  if (!p) {
    return (
      <h1 className="py-10 text-5xl">
        {p === null ? "No such preorder" : isError ? "The connection dropped. Try again." : "One moment"}
      </h1>
    );
  }
  const { terms: t } = p;
  const locked = dollars((t.price - t.upfront) * BigInt(p.orders));
  const groups = work.data ?? [];
  const over = p.status === "Paid" || p.status === "Refunded";
  const count = groups.reduce((n, g) => ({ yes: n.yes + g.yes, no: n.no + g.no }), { yes: 0, no: 0 });
  const tally = count.yes === p.yes && count.no === p.no && groups.every((g) => g.answersSame);
  const said = new Date((timeOf(groups[0]?.round ?? 1) - 60) * 1000);
  const at = (time: number) =>
    new Date(time * 1000).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  const headline = !p.batches
    ? "Nobody’s been asked yet"
    : !over
      ? "Buyers are being asked"
      : `${p.yes} of ${answers(p)} said it came, so ${p.status === "Paid" ? "the seller was paid" : "buyers got their money back"}`;

  return (
    <main className="grid gap-10 pb-16 pt-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-14 md:pt-8">
      <div className="self-start rounded-box bg-wall px-6 pb-7 pt-8 text-white">
        {over ? <Result p={p} /> : p.status === "Asking" ? <AskedNow p={p} /> : null}
        <p className="mt-5 text-center text-base font-semibold">
          <Link href={`/p/${p.id}`} className="underline">
            Preorder number {String(p.id)}
          </Link>
        </p>
      </div>
      <div>
        <p className="text-soft">
          {t.item}, by {t.shop}
        </p>
        <h1 className="mb-6 mt-2 text-[40px] sm:text-[50px]">{headline}</h1>
        {work.isFetching && <p className="pb-4 text-xl font-bold">Your browser is checking it now…</p>}
        {work.isError && (
          <div className="space-y-3 pb-5">
            <p className="font-bold">It couldn’t finish: {(work.error as Error).message}</p>
            <Button look="line" onClick={() => work.refetch()}>
              Try again
            </Button>
          </div>
        )}
        <ul>
          <Check ok title="The money was locked">
            {locked} from {p.orders} buyers, held on Stellar by the rules and nobody else.{" "}
            <Out href={explorer}>See the contract</Out>
          </Check>
          {groups.map((g) => (
            <Check
              key={g.group}
              ok={g.randomReal && g.pickSame}
              title={
                g.group === 1 ? "The nine were picked fairly" : `So were the next ${g.places.length}`
              }
            >
              {g.group === 1 && <>The seller said “delivered” at {at(said.getTime() / 1000)} or just before. </>}
              The random number came out at {at(timeOf(g.round))}, so nobody could plan for it. Your browser{" "}
              <Out href={drand(g.round)}>fetched it</Out>, put it through the rule with all {p.orders} orders,
              and {g.pickSame ? "got the same" : "got DIFFERENT"} buyers: {g.places.join(", ")}.
            </Check>
          ))}
          {over && groups.length > 0 && (
            <>
              <Check ok={tally} title="The answers add up">
                Every answer was sealed until time was up, so nobody could copy or be leaned on. Your
                browser opened them all: {count.yes} yes, {count.no} no
                {groups.some((g) => g.silent) &&
                  `, and ${groups.reduce((n, g) => n + g.silent, 0)} who didn’t reply`}
                .
              </Check>
              <Check ok title={p.status === "Paid" ? "The seller was paid" : "Buyers were refunded"}>
                {p.status === "Paid"
                  ? `${locked} went to the seller by itself.`
                  : `${dollars(p.refund)} went back to each of the ${p.orders} buyers.`}{" "}
                <Out href={explorer}>See it on Stellar</Out>
              </Check>
            </>
          )}
        </ul>
        {!p.batches && <ButtonLink href={`/p/${p.id}`}>Back to the preorder</ButtonLink>}
      </div>
    </main>
  );
}

function Check({ ok, title, children }: { ok: boolean; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3.5 border-t-2 border-rule py-4.5">
      <span
        className={`flex size-[30px] shrink-0 items-center justify-center rounded-full ${ok ? "bg-lit" : "bg-tom"}`}
      >
        <Icon name={ok ? "tick" : "cross"} size={19} weight={3} />
      </span>
      <div className="min-w-0">
        <h2 className="mb-1.5 mt-1 text-[21px]">{ok ? title : `Doesn’t match: ${title.toLowerCase()}`}</h2>
        <p className="text-[17px] text-soft">{children}</p>
      </div>
    </li>
  );
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-ink underline">
    {children}
  </a>
);
