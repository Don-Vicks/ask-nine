"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { DrawTiles } from "@/components/board";
import { answers } from "@/components/results";
import { Offline } from "@/components/stage";
import { Button, ButtonLink, Nav } from "@/components/ui";
import { checkAll } from "@/lib/check";
import { timeOf } from "@/lib/drand";
import { inUsdc, market, useAutopilot, usePreorder } from "@/lib/live";
import { dollars } from "@/lib/market";
import network from "@/lib/network.json";

const explorer = `${network.contractPage}${network.market}`;
const drand = (round: number) =>
  `https://api2.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/${round}`;

export function Draw({ id, first }: { id: string; /** What to read while this loads. */ first: ReactNode }) {
  const known = /^\d{1,18}$/.test(id);
  return (
    <div className="min-h-dvh text-[17px] leading-[1.5]">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Nav />
        {known ? <Checked id={BigInt(id)} first={first} /> : <Missing />}
      </div>
    </div>
  );
}

const Missing = () => (
  <main className="py-10">
    <h1 className="text-5xl">No such preorder</h1>
    <Link href="/draw" className="mt-4 inline-flex min-h-11 items-center font-semibold underline">
      Check another number
    </Link>
  </main>
);

function Checked({ id, first }: { id: bigint; first: ReactNode }) {
  const { data: p, dataUpdatedAt, errorUpdatedAt } = usePreorder(id);
  // A finished one can't change, so we've stopped looking.
  const over = p?.status === "Paid" || p?.status === "Refunded";
  const lost = !over && errorUpdatedAt > dataUpdatedAt;
  useAutopilot(p, null);
  const work = useQuery({
    queryKey: ["check", String(id), p?.batches, p?.status],
    queryFn: () => checkAll(market(), p!),
    enabled: !!p && p.batches > 0,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 2,
  });
  const held = useQuery({
    queryKey: ["held", p?.terms.token],
    queryFn: () => market().balance(network.market, p!.terms.token),
    enabled: !!p && !over,
  });
  const sent = useQuery({
    queryKey: ["sent", String(id)],
    queryFn: async () => {
      const places = Array.from({ length: p!.orders }, (_, i) => market().place(id, i + 1));
      return (await Promise.all(places)).filter((place) => place?.refunded).length;
    },
    enabled: p?.status === "Refunded",
    refetchInterval: (q) => (q.state.data === p?.orders ? false : 10_000),
  });

  if (p === undefined) {
    return (
      <main className="max-w-[560px] space-y-4 py-10">
        {lost && <Offline />}
        {first}
      </main>
    );
  }
  if (!p) return <Missing />;
  const { terms: t } = p;
  // Until enough people order, the part to make it is locked too.
  const all = (p.orders < t.minimum ? t.price : t.price - t.upfront) * BigInt(p.orders);
  const locked = dollars(all);
  const money = inUsdc(p) ? "Circle’s test USDC" : "practice money";
  const groups = work.data ?? [];
  const count = groups.reduce((n, g) => ({ yes: n.yes + g.yes, no: n.no + g.no }), { yes: 0, no: 0 });
  const tally = count.yes === p.yes && count.no === p.no && groups.every((g) => g.answersSame);
  const opened = groups.every((g) => g.answersSame !== null);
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
    ? over
      ? "Nobody was asked"
      : "Nobody’s been asked yet"
    : !over
      ? "Buyers are being asked"
      : `${p.yes} of ${answers(p)} said it came, so ${p.status === "Paid" ? "the shop is paid" : "buyers get their money back"}`;

  return (
    <main className="grid gap-10 pb-16 pt-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-14 md:pt-8">
      <div className="self-start md:sticky md:top-6">
        <DrawTiles p={p} />
        <p className="mt-5 text-center text-base font-semibold">
          <Link href={`/p/${p.id}`} className="underline">
            Preorder number {String(p.id)}
          </Link>
        </p>
      </div>
      <div>
        <p className="text-soft">
          {t.item}, by {t.shop} ·{" "}
          <Link href="/draw" className="whitespace-nowrap font-semibold text-ink underline">
            Check another
          </Link>
        </p>
        <h1 className="mb-6 mt-2 text-[40px] sm:text-[50px]">{headline}</h1>
        {work.isFetching && <p className="pb-4 text-xl font-semibold">Your browser is checking it now…</p>}
        {work.isError && (
          <div className="space-y-3 pb-5">
            <p className="font-semibold">It couldn’t finish: {(work.error as Error).message}</p>
            <Button look="line" onClick={() => work.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {lost && <Offline />}
        <ul>
          {!over && p.orders > 0 && (
            <Check ok={held.data === undefined ? null : held.data >= all} title="The money is held">
              {locked} in {money} from {p.orders} {p.orders === 1 ? "buyer" : "buyers"}, held on Stellar by the rules and nobody else.{" "}
              {held.data !== undefined && `The contract is holding ${dollars(held.data)} for every preorder in that money together. `}
              <Out href={explorer}>See the contract</Out>
            </Check>
          )}
          {groups.map((g) => (
            <Check
              key={g.group}
              ok={g.randomReal && g.pickSame}
              title={
                g.group === 1 ? "The nine were picked fairly" : g.places.length === 1 ? "So was the next one" : `So were the next ${g.places.length}`
              }
            >
              {g.group === 1 && <>The shop said “delivered” at {at(said.getTime() / 1000)} or just before. </>}
              The random number came out at {at(timeOf(g.round))}, so nobody could plan for it. Your browser{" "}
              <Out href={drand(g.round)}>fetched it</Out>, put it through the rule with all {p.orders} orders,
              and {g.pickSame ? "got the same" : "got DIFFERENT"} buyers: {g.places.join(", ")}.
            </Check>
          ))}
          {over && groups.length > 0 && (
            <>
              <Check ok={opened ? tally : null} title="The answers add up">
                Every answer was sealed until time was up, so nobody could copy. Now they’re open, anyone can see
                what each place said. Your browser opened them all: {count.yes} yes, {count.no} no
                {groups.some((g) => g.silent) &&
                  `, and ${groups.reduce((n, g) => n + g.silent, 0)} who didn’t reply`}
                .
              </Check>
            </>
          )}
          {p.status === "Paid" && (
            <Check ok={null} title="The shop is paid">
              The contract says {locked} in {money} went to the shop. Your browser didn’t check that payment.{" "}
              <Out href={explorer}>Look on Stellar</Out>
            </Check>
          )}
          {p.status === "Refunded" && (
            <Check
              ok={sent.data === p.orders ? true : null}
              title={sent.data === p.orders ? "Every buyer has been refunded" : "Buyers are being refunded"}
            >
              {sent.data === undefined
                ? `Each of the ${p.orders} buyers gets ${dollars(p.refund)} back.`
                : `${dollars(p.refund)} has gone back to ${sent.data} of the ${p.orders} buyers.`}{" "}
              <Out href={explorer}>See it on Stellar</Out>
            </Check>
          )}
        </ul>
        {!p.batches && <ButtonLink href={`/p/${p.id}`}>Back to the preorder</ButtonLink>}
      </div>
    </main>
  );
}

/** A tick only for what this browser worked out itself. Null means it didn't, or not yet. */
function Check({ ok, title, children }: { ok: boolean | null; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3.5 border-t border-rule py-5">
      <span
        className={`flex size-[30px] shrink-0 items-center justify-center rounded-full ${ok === null ? "border-2 border-rule" : ok ? "bg-yes text-white" : "bg-tom text-white"}`}
      >
        {ok !== null && <Icon name={ok ? "tick" : "cross"} size={19} weight={3} />}
      </span>
      <div className="min-w-0">
        <h2 className="mb-1.5 mt-1 text-[21px]">{ok !== false ? title : `Doesn’t match: ${title.toLowerCase()}`}</h2>
        <p className="text-base text-soft">{children}</p>
      </div>
    </li>
  );
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-ink underline">
    {children}
  </a>
);
