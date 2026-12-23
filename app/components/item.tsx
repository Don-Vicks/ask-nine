"use client";

import { useState } from "react";
import { PRACTICE_ANSWER_SECS } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { isExample, stockPhoto } from "@/lib/photos";
import { photoUrl, useListing } from "@/lib/shop";
import { Parcel } from "./parcels";

/** The seller's photo, or a parcel if there isn't one. Fills whatever it's put in. */
export function ItemPicture({ p, small = false }: { p: Pick<Preorder, "id" | "terms">; small?: boolean }) {
  const { item, shop, answer_secs } = p.terms;
  const listing = useListing(p.id);
  const [broken, setBroken] = useState(false);
  if (listing?.photo && !broken) {
    return <img src={photoUrl(p.id)} alt={item} onError={() => setBroken(true)} className="h-full w-full object-cover" />;
  }
  // Only one of our own examples may borrow a photo, and it says so.
  const stock = isExample(shop, answer_secs, PRACTICE_ANSWER_SECS) && stockPhoto(item, small ? 200 : 1400);
  if (stock && !broken) {
    return (
      <span className="relative block h-full w-full">
        <img
          src={stock}
          alt={`${item}, an example photo`}
          onError={() => setBroken(true)}
          className="h-full w-full object-cover object-top"
        />
        {!small && (
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[13px] font-semibold text-ink">
            Example photo
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="flex h-full w-full items-center justify-center bg-wall">
      <Parcel state="shut" className={small ? "h-1/2" : "h-2/5 max-h-52"} />
    </span>
  );
}

/** The product across the top of a phone. A wide screen has it alongside already. */
export const ItemBanner = ({ p, short = false }: { p: Preorder; short?: boolean }) => (
  <div className={`shrink-0 overflow-hidden sm:rounded-[24px] lg:hidden ${short ? "h-[210px]" : "h-[300px]"}`}>
    <ItemPicture p={p} />
  </div>
);

/** What this is about, in one line, on screens where something else is the point. */
export const ItemLine = ({ p }: { p: Preorder }) => (
  <span className="flex min-w-0 items-center gap-3">
    <span className="size-11 shrink-0 overflow-hidden rounded-[12px] lg:hidden">
      <ItemPicture p={p} small />
    </span>
    <span className="min-w-0 leading-tight">
      <span className="block break-words">{p.terms.item}</span>
      <span className="block break-words text-[14px] font-normal text-soft">{p.terms.shop}</span>
    </span>
  </span>
);

/** Your own order: the product, your number, and anything it needs from you. */
export const YourOrder = ({
  p,
  n,
  news,
  short,
  banner = true,
}: {
  p: Preorder;
  n: number;
  news?: "picked" | "came";
  short?: boolean;
  /** Off where the line at the top shows the product already. */
  banner?: boolean;
}) => (
  <>
    {banner && <ItemBanner p={p} short={short} />}
    <div className="px-6 pt-5">
      <div className="flex items-center gap-3.5 rounded-box bg-wall px-4 py-3">
        <Parcel state={news === "picked" ? "asked" : (news ?? "shut")} className="h-10" />
        <span className="flex-1 leading-tight">
          <span className="block text-[14px] text-soft">Your order</span>
          <b className="text-[19px] font-semibold">Number {n}</b>
        </span>
        {news && (
          <span
            className={`pop rounded-full px-3 py-1.5 text-[14px] font-semibold text-white ${news === "came" ? "bg-yes" : "bg-lit"}`}
          >
            {news === "came" ? "It came" : "You were picked"}
          </span>
        )}
      </div>
    </div>
  </>
);
