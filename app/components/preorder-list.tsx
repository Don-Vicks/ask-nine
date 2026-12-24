"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { ItemPicture } from "./item";
import { Button, quietLink, useNow } from "./ui";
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

/** Where a preorder is, in the same four steps its page shows. */
function stageOf(p: Preorder) {
  if (p.status === "Paid") return { at: 3, name: "Paid" };
  if (p.status === "Refunded") return { at: 3, name: "Refunded" };
  if (p.status !== "Open") return { at: 2, name: "Buyers voting" };
  if (p.orders < p.terms.minimum) return { at: 0, name: "Taking orders" };
  return { at: 1, name: "Being made" };
}

const finished = ({ p, mine }: Look, as: Side) =>
  p.status === "Paid" || (p.status === "Refunded" && (as === "seller" || mine.refunded));

/** How each of these stands, looked up together and kept fresh. */
export function useLooks(ids: bigint[] | undefined, as: Side, person: string) {
  return useQueries({
    queries: (ids ?? []).map((id) => ({
      queryKey: ["line", String(id), as, person],
      queryFn: () => look(id, as, person),
      refetchInterval: (q: { state: { data?: Look | null } }) =>
        q.state.data && finished(q.state.data, as) ? false : LOOK_EVERY,
    })),
  });
}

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
  const looks = useLooks(ids, as, me.address);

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
    return { id, terms: data?.p.terms, line, practice, stage: data ? stageOf(data.p) : null };
  });
  return (
    <>
      <ul className="space-y-2.5">
        {[...rows.filter((r) => r.line.act), ...rows.filter((r) => !r.line.act)].map(
          ({ id, terms, line, practice, stage }) => (
            <li key={String(id)}>
              <Link
                href={`/p/${id}`}
                className={`flex gap-4 rounded-[22px] p-4 transition-opacity duration-150 hover:opacity-90 ${line.act ? "bg-ink text-white" : "bg-wall"}`}
              >
                {terms && (
                  <span className="size-[88px] shrink-0 overflow-hidden rounded-[16px]">
                    <ItemPicture p={{ id, terms }} small />
                  </span>
                )}
                <span className="block min-w-0 flex-1">
                <span className="flex items-center justify-between gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${line.act ? "bg-sun text-ink" : "bg-white text-ink"}`}
                  >
                    {line.act ? "Your turn" : (stage?.name ?? "…")}
                  </span>
                  {practice && <span className={`text-[13px] ${line.act ? "text-white/70" : "text-soft"}`}>Practice</span>}
                </span>
                <b className="mt-2.5 block min-w-0 break-words text-xl leading-tight">{terms?.item ?? `Preorder ${id}`}</b>
                {terms && <span className={`block text-base ${line.act ? "text-white/80" : "text-soft"}`}>{terms.shop}</span>}
                {stage && (
                  <span aria-hidden className="mt-3 grid grid-cols-4 gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={`h-1 rounded-full ${i <= stage.at ? (line.act ? "bg-white" : "bg-ink") : line.act ? "bg-white/25" : "bg-dim"}`}
                      />
                    ))}
                  </span>
                )}
                <span className={`mt-2.5 block text-[16px] ${line.act ? "font-semibold" : ""}`}>{line.text}</span>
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
  <p role="status" className="rounded-box bg-wall px-5 py-4 text-soft">
    One moment
  </p>
);
