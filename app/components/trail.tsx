"use client";

// Tells buyers whether the shop's own money paid for any of its orders. A shop only hears if it did.
import { useTrail } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { paidByShop } from "@/lib/words";
import { Icon } from "./icons";

const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const STOPPED = "Some of the shop’s money went to an exchange or a very busy account, and we can’t follow it past there.";

export function ShopMoney({ p, seller = false }: { p: Preorder; seller?: boolean }) {
  const { data: trail, isError, isFetching, refetch } = useTrail(p);
  if (!p.orders || (seller && !trail?.flagged.length)) return null;
  const these = p.orders === 1 ? "this order" : "these orders";
  if (!trail && isError) {
    return (
      <div role="status" className="text-[14px] text-soft">
        <p>We couldn’t check where the money for {these} came from.</p>
        <button type="button" onClick={() => refetch()} className="min-h-11 font-medium text-ink underline">
          Try again
        </button>
      </div>
    );
  }
  if (!trail) {
    return (
      <p role="status" className="flex items-center gap-2.5 text-[14px] text-soft">
        <span aria-hidden className="size-2 animate-pulse rounded-full bg-dim" />
        Checking where the money for {these} came from…
      </p>
    );
  }
  const n = trail.flagged.length;
  const again = (
    <button type="button" disabled={isFetching} onClick={() => refetch()} className="min-h-11 font-medium text-ink underline disabled:opacity-60">
      {isFetching ? "Checking…" : "Check again"}
    </button>
  );
  if (!n && trail.partial) {
    return (
      <div role="status" className="text-[14px] text-soft">
        <p>
          We couldn’t check everything about where the money for {these} came from. We haven’t
          found the shop’s own money so far, but there may be some.
        </p>
        {again}
      </div>
    );
  }
  if (!n) {
    return (
      <p className="flex gap-2.5 text-[14px] text-soft">
        {trail.behind ? (
          <span aria-hidden className="mx-1 mt-1.5 size-2 shrink-0 animate-pulse rounded-full bg-line" />
        ) : (
          <Icon name="look" size={17} className="mt-0.5" />
        )}
        <span>
          We looked for the shop’s own money behind {these} and found none. We can follow it up to {trail.depth} payments
          away, and back {trail.kept ? `to ${day(trail.since)}` : "7 days"}.
          {trail.behind && " We’re still reading the newest ones."}
          {trail.stopped && ` ${STOPPED}`} It could still have paid for some another way, such
          as from a second wallet.
        </span>
      </p>
    );
  }
  return (
    <div role="alert" className="space-y-1.5 rounded-box bg-warn px-4.5 py-4 text-[15px]">
      <p className="font-semibold">{paidByShop(n, trail.buyers, seller ? "your own" : "the shop’s own")}</p>
      <p className="text-soft">
        {seller
          ? `Buyers see this too. If ${n === 1 ? "that’s your own account, it" : "those are your own accounts, they"} could answer for you.`
          : `${n === 1 ? "That buyer could be the shop answering for itself. If they’re" : "Those buyers could be the shop answering for itself. If one is"} picked, their answer counts like anyone’s.`}
      </p>
      <p className="text-[14px] text-soft">
        {trail.flagged
          .map(
            (f) =>
              `Buyer ${f.place}${f.byOrder ? " (through an order in another preorder)" : f.steps > 1 ? ` (through ${f.steps - 1} other account${f.steps > 2 ? "s" : ""})` : ""}`,
          )
          .join(", ")}
      </p>
      {trail.partial && (
        <div className="text-[13px] text-soft">
          <p>We couldn’t check everything, so there may be more.</p>
          {again}
        </div>
      )}
      {trail.stopped && <p className="text-[13px] text-soft">{STOPPED}</p>}
      {trail.behind && <p className="text-[13px] text-soft">We’re still reading the newest payments, so there may be more.</p>}
    </div>
  );
}
