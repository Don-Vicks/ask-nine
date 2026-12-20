"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, quietLink, useNow } from "@/components/ui";
import type { Person } from "@/lib/chain";
import { market, PRACTICE_ANSWER_SECS, type useOrders } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { type Line, type Mine, orderLine, saleLine } from "@/lib/words";

const LOOK_EVERY = 20_000;
const PAGE = 20;

type Side = "buyer" | "seller";
type Look = { p: Preorder; mine: Mine };

const NOTHING: Mine = { asked: false, answered: false, refunded: false };

/** Only what one line needs: a whole page of these is looked up at once. */
async function look(id: bigint, as: Side, person: string): Promise<Look | null> {
  const p = await market().preorder(id);
  if (!p) return null;
  const matters = p.status === "Asking" || p.status === "Refunded";
  const place = as === "buyer" && matters ? await market().placeOf(id, person) : null;
  if (!place) return { p, mine: NOTHING };
  if (p.status === "Refunded") {
    return { p, mine: { ...NOTHING, refunded: !!(await market().place(id, place))?.refunded } };
  }
  const asked = !!(await market().batch(id, p.batches))?.places.includes(place);
  return { p, mine: { ...NOTHING, asked, answered: asked && !!(await market().answer(id, place)) } };
}

const finished = ({ p, mine }: Look, as: Side) =>
  p.status === "Paid" || (p.status === "Refunded" && (as === "seller" || mine.refunded));

export function List({
  as,
  me,
  found: { ids, failed, more, hasMore },
  children,
}: {
  as: Side;
  me: Person;
  found: ReturnType<typeof useOrders>;
  /** What to say when there's nothing here. */
  children: ReactNode;
}) {
  const now = useNow();
  const { runs } = useSaved();
  const looks = useQueries({
    queries: (ids ?? []).map((id) => ({
      queryKey: ["line", String(id), as, me.address],
      queryFn: () => look(id, as, me.address),
      refetchInterval: (q: { state: { data?: Look | null } }) =>
        q.state.data && finished(q.state.data, as) ? false : LOOK_EVERY,
    })),
  });

  if (!ids?.length) {
    if (failed) {
      return (
        <div role="alert" className="space-y-4">
          <p>We couldn’t reach Stellar to look these up. Nothing’s lost.</p>
          <Button look="line" onClick={more}>
            Try again
          </Button>
        </div>
      );
    }
    return ids ? <div className="space-y-4">{children}</div> : <Loading />;
  }
  // Rows move when one needs an answer, so wait for the first few before anyone can tap.
  if (looks.slice(0, PAGE).some((l) => l.isPending)) return <Loading />;

  const rows = ids.map((id, i) => {
    const data = looks[i].data;
    const line: Line = data
      ? as === "buyer"
        ? orderLine(data.p, data.mine, now)
        : saleLine(data.p, now)
      : { text: looks[i].isPending ? "One moment" : "We couldn’t look this one up. Open it to try again." };
    const practice = runs[String(id)]?.practice || (data && data.p.terms.answer_secs <= PRACTICE_ANSWER_SECS);
    return { id, terms: data?.p.terms, line, practice };
  });
  return (
    <>
      <ul className="space-y-2.5">
        {[...rows.filter((r) => r.line.act), ...rows.filter((r) => !r.line.act)].map(
          ({ id, terms, line, practice }) => (
            <li key={String(id)}>
              <Link
                href={`/p/${id}`}
                className={`block rounded-box px-5 py-4 hover:opacity-90 ${line.act ? "bg-lit text-white" : "bg-white"}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <b className="min-w-0 break-words text-xl leading-tight">{terms?.item ?? `Preorder ${id}`}</b>
                  {practice && <span className="text-[15px] font-semibold">Practice</span>}
                </span>
                {terms && <span className="block text-base">{terms.shop}</span>}
                <span className={`mt-1.5 block text-[17px] ${line.act ? "font-bold" : "text-soft"}`}>
                  {line.text}
                </span>
              </Link>
            </li>
          ),
        )}
      </ul>
      {failed && (
        <p role="alert" className="mt-3 text-base">
          The connection dropped, so this may not be everything.
        </p>
      )}
      {hasMore && (
        <button type="button" onClick={more} className={quietLink}>
          Show more
        </button>
      )}
    </>
  );
}

const Loading = () => (
  <p role="status" className="rounded-box bg-white px-5 py-4 text-soft">
    One moment
  </p>
);
