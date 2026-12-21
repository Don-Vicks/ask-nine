"use client";

import { useState } from "react";
import { stockPhoto } from "@/lib/photos";
import { photoUrl, useListing } from "@/lib/shop";
import { Jacket, LoneDoor } from "./doors";

/** The seller's photo, or a drawing if there isn't one. Fills whatever it's put in. */
export function ItemPicture({
  id,
  item,
  example = false,
  className = "",
}: {
  id: bigint;
  item: string;
  /** One of ours, so a labelled stock photo may stand in. */
  example?: boolean;
  className?: string;
}) {
  const listing = useListing(id);
  const [broken, setBroken] = useState(false);
  if (listing?.photo && !broken) {
    return (
      <img
        src={photoUrl(id)}
        alt={item}
        onError={() => setBroken(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  const stock = example && stockPhoto(item);
  if (stock && !broken) {
    return (
      <span className={`relative block h-full w-full ${className}`}>
        <img src={stock} alt={`${item}, an example photo`} onError={() => setBroken(true)} className="h-full w-full object-cover" />
        <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-ink">
          Example photo
        </span>
      </span>
    );
  }
  return (
    <div className={`flex h-full w-full items-center justify-center bg-wall p-[8%] ${className}`}>
      {/jacket|coat/i.test(item) ? <Jacket className="h-full" /> : <LoneDoor n={61} state="open" className="h-full" />}
    </div>
  );
}
