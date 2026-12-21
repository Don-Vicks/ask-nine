"use client";

import { useState } from "react";
import { stockPhoto } from "@/lib/photos";
import { photoUrl, useListing } from "@/lib/shop";
import { Jacket, LoneDoor } from "./doors";

/** The seller's photo, or a drawing if there isn't one. Fills whatever it's put in. */
export function ItemPicture({ id, item, className = "" }: { id: bigint; item: string; className?: string }) {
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
  const stock = stockPhoto(item);
  if (stock && !broken) {
    return (
      <img src={stock} alt={item} onError={() => setBroken(true)} className={`h-full w-full object-cover ${className}`} />
    );
  }
  return (
    <div className={`flex h-full w-full items-center justify-center bg-wall p-[8%] ${className}`}>
      {/jacket|coat/i.test(item) ? <Jacket className="h-full" /> : <LoneDoor n={61} state="open" className="h-full" />}
    </div>
  );
}
