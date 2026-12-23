"use client";

// Tells buyers whether the shop's own money paid for any of its orders.
import { useTrail } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { Icon } from "./icons";

const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function ShopMoney({ p, seller = false }: { p: Preorder; seller?: boolean }) {
  const { data: trail, isError } = useTrail(p);
  if (!p.orders || isError) return null;
  if (!trail) {
    return <p role="status" className="flex items-center gap-2.5 text-[14px] text-soft">
        <span aria-hidden className="size-2 animate-pulse rounded-full bg-dim" />
        Checking where the money for orders came from…
      </p>;
  }
  const shop = seller ? "your own" : "the shop’s own";
  const n = trail.flagged.length;
  if (!n) {
    return (
      <p className="flex gap-2.5 text-[14px] text-soft">
        {trail.behind ? (
          <span aria-hidden className="mx-1 mt-1.5 size-2 shrink-0 animate-pulse rounded-full bg-line" />
        ) : (
          <Icon name="tick" size={17} weight={3} className="mt-0.5 text-yes" />
        )}
        <span>
          None of the {trail.buyers} orders were paid for with money from {shop} account, up to {trail.depth}{" "}
          payments away. {trail.kept ? `We’ve kept every payment since ${day(trail.since)}.` : "We can see the last 7 days of payments."}
          {trail.behind && " We’re still reading the newest ones."}
        </span>
      </p>
    );
  }
  return (
    <div role="alert" className="space-y-1.5 rounded-box bg-warn px-4.5 py-4 text-[15px]">
      <p className="font-semibold">
        {n} of {trail.buyers} orders were paid for with money from {shop} account
      </p>
      <p className="text-soft">
        {seller
          ? "Buyers see this too. If those are your own accounts, they could vote for you."
          : "Those buyers could be the shop voting for itself. If one is picked, their answer counts like anyone’s."}
      </p>
      <p className="text-[14px] text-soft">
        {trail.flagged
          .map(
            (f) =>
              `Buyer ${f.place}${f.byOrder ? " (through an order in another preorder)" : f.steps > 1 ? ` (through ${f.steps - 1} other account${f.steps > 2 ? "s" : ""})` : ""}`,
          )
          .join(", ")}
      </p>
      {trail.behind && <p className="text-[13px] text-soft">We’re still reading the newest payments, so there may be more.</p>}
    </div>
  );
}
