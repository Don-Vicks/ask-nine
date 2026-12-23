"use client";

// On the picture, on a wide screen: where to check that all this is true.
import Link from "next/link";
import type { Preorder } from "@/lib/market";
import network from "@/lib/network.json";
import { onPicture } from "./stage";

const link = "inline-flex min-h-11 items-center font-semibold underline";

export function About({ p }: { p: Preorder }) {
  return (
    <aside className={`hidden px-6 pb-3 pt-5 text-[15px] lg:block ${onPicture}`}>
      <b className="font-semibold">Preorder {String(p.id)} runs on Stellar</b>
      <p className="mt-1 text-soft">The rules hold the money. The shop can’t move it, and neither can we.</p>
      <div className="mt-1 flex flex-wrap gap-x-5">
        <Link href={`/p/${p.id}/draw`} className={link}>
          Check who was picked
        </Link>
        <a href={`${network.contractPage}${network.market}`} target="_blank" rel="noreferrer" className={link}>
          See it on Stellar
        </a>
      </div>
    </aside>
  );
}
