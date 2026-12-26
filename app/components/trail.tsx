"use client";

// Tells buyers whether the shop's money could have paid for any of its orders. A shop only hears if it could.
// We can see where money went, not what it was for, so none of this says a buyer is fake.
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
  const { later = 0, buyers } = trail;
  // Said as well as anything else, and never to the shop: it knows who it's paid.
  const since = !seller && later > 0 && (
    <p>
      <b className="font-semibold text-ink">
        The shop’s money also reached {later} of {buyers} buyers, but not in time to pay for {later === 1 ? "that order" : "those orders"}.
      </b>{" "}
      That could be a refund, or paying {later === 1 ? "a buyer" : "buyers"} back for ordering from itself.
    </p>
  );
  const again = (
    <button type="button" disabled={isFetching} onClick={() => refetch()} className="min-h-11 font-medium text-ink underline disabled:opacity-60">
      {isFetching ? "Checking…" : "Check again"}
    </button>
  );
  if (!n && trail.partial) {
    return (
      <div role="status" className="text-[14px] text-soft">
        <p>
          We couldn’t check everything about where the money for {these} came from. We’ve found no
          sign it was the shop’s so far, but it could be.
        </p>
        {since}
        {again}
      </div>
    );
  }
  if (!n) {
    return (
      <div className="flex gap-2.5 text-[14px] text-soft">
        {trail.behind ? (
          <span aria-hidden className="mx-1 mt-1.5 size-2 shrink-0 animate-pulse rounded-full bg-line" />
        ) : (
          <Icon name="look" size={17} className="mt-0.5" />
        )}
        <div className="space-y-1.5">
          {since}
          <p>
            We checked whether money from the shop, a tenth of the price or more, reached the buyers before they ordered, and found
            no sign of it. We can follow it up to {trail.depth} payments away, and back {trail.kept ? `to ${day(trail.since)}` : "7 days"}.
            {trail.behind && " We’re still reading the newest ones."}
            {trail.stopped && ` ${STOPPED}`} It could still have paid for some another way, such
            as from a second wallet.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div role="alert" className="space-y-1.5 rounded-box bg-warn px-4.5 py-4 text-[15px]">
      <p className="font-semibold">{paidByShop(n, trail.buyers, seller ? "your" : "the shop’s")}</p>
      <p className="text-soft">
        {seller
          ? `Buyers see this too. If ${n === 1 ? "that’s your own account, it" : "those are your own accounts, they"} could answer for you.`
          : `${n === 1 ? "That buyer could be the shop answering for itself, or someone it paid for something else. If they’re" : "Those buyers could be the shop answering for itself, or people it paid for something else. If one is"} picked, their answer counts like anyone’s.`}
      </p>
      <p className="text-[14px] text-soft">
        {trail.flagged
          .map(
            (f) =>
              `Buyer ${f.place}${f.byOrder ? " (through an order in another preorder)" : f.steps > 1 ? ` (through ${f.steps - 1} other account${f.steps > 2 ? "s" : ""})` : ""}`,
          )
          .join(", ")}
        {trail.flagged.some((f) => f.unsure) && `. We couldn’t tell if ${seller ? "your" : "the shop’s"} money got there before ${n === 1 ? "the order" : "every order"}.`}
      </p>
      {since && <div className="text-[14px] text-soft">{since}</div>}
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
