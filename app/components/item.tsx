"use client";

import { photoUrl, useListing } from "@/lib/shop";
import { Jacket, LoneDoor } from "./doors";

/** The seller's photo, or a drawing if there isn't one. Fills whatever it's put in. */
export function ItemPicture({ id, item, className = "" }: { id: bigint; item: string; className?: string }) {
  const listing = useListing(id);
  if (listing?.photo) {
    return <img src={photoUrl(id)} alt={item} className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div className={`flex h-full w-full items-center justify-center bg-wall p-[8%] ${className}`}>
      {/jacket|coat/i.test(item) ? <Jacket className="h-full" /> : <LoneDoor n={61} state="open" className="h-full" />}
    </div>
  );
}
