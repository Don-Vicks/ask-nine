"use client";

import { useRecord } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { recordLine } from "@/lib/words";

/** How this shop's other preorders went. Read from Stellar, not written by the shop. */
export function ShopRecord({ p }: { p: Preorder }) {
  const { data } = useRecord(p);
  return data ? <p className="text-base">{recordLine(data.others, data.more)}</p> : null;
}
