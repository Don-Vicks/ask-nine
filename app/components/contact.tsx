"use client";

import { contactLink } from "@/lib/contact";
import type { Preorder } from "@/lib/market";
import { useListing } from "@/lib/shop";
import { quietLink } from "./ui";

/** Opens WhatsApp or Instagram. Nothing if the shop hasn't said how to reach it. */
export function MessageShop({ p }: { p: Preorder }) {
  const reach = contactLink(useListing(p.id)?.contact ?? "");
  if (!reach) return null;
  return (
    <a href={reach.href} target="_blank" rel="noreferrer" className={quietLink}>
      Ask {p.terms.shop} on {reach.on}
    </a>
  );
}
