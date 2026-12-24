"use client";

import Link from "next/link";
import { useRecord } from "@/lib/live";
import { type Preorder, taking } from "@/lib/market";
import { SAFE_SECS } from "@/lib/rules";
import { recordLine } from "@/lib/words";
import { MessageShop } from "./contact";
import { quietLink } from "./ui";

/** How this shop's other preorders went. Read from Stellar, not written by the shop. */
export function ShopRecord({ p }: { p: Preorder }) {
  const { data } = useRecord(p);
  return data ? <p className="text-base">{recordLine(data.others, data.more)}</p> : null;
}

/** Once one is over: what the same shop is taking orders for now, or a way to ask what's next. */
export function WhatsNext({ p, now }: { p: Preorder; now: number }) {
  const { data, isPending } = useRecord(p);
  if (isPending) return null;
  const next = (data?.others ?? []).filter((o) => taking(o, now) && o.terms.answer_secs >= SAFE_SECS).slice(0, 3);
  if (!next.length) {
    return (
      <MessageShop p={p} about={`Hi, I saw your ${p.terms.item} on Ask Nine. When’s the next one?`}>
        Ask about the next one
      </MessageShop>
    );
  }
  return next.map(({ id, terms: t }) => (
    <Link key={String(id)} href={`/p/${id}`} className={quietLink}>
      {t.shop} is taking orders for: {t.item}
    </Link>
  ));
}
