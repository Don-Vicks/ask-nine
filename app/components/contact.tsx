"use client";

import { contactLink } from "@/lib/contact";
import type { Preorder } from "@/lib/market";
import { useListing } from "@/lib/shop";
import { quietLink } from "./ui";

/** Shorter than the thing to press on the screen, but still plainly a button. */
export const pill =
  "inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-ink px-4.5 text-center text-[15px] font-semibold leading-tight transition-opacity hover:opacity-80 disabled:opacity-50";

/**
 * Opens WhatsApp or Instagram. Nothing if the shop hasn't said how to reach it. `about` starts
 * the message on WhatsApp. It must never have the buyer's number in it, or that they were picked.
 */
export function MessageShop({
  p,
  about = `Hi, it’s about the ${p.terms.item} I ordered on Ask Nine.`,
  look = quietLink,
  children,
}: {
  p: Preorder;
  about?: string;
  look?: string;
  /** What it says, before "on WhatsApp". */
  children?: string;
}) {
  const reach = contactLink(useListing(p.id)?.contact ?? "", `${about} ${location.origin}/p/${p.id}`);
  if (!reach) return null;
  return (
    <a href={reach.href} target="_blank" rel="noreferrer" className={look}>
      {children ?? `Ask ${p.terms.shop}`} on {reach.on}
    </a>
  );
}
