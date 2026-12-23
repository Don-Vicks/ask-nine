"use client";

// The front page's one moving part. It holds still for people who ask for less motion.
import { useEffect, useState } from "react";
import { Parcel } from "./parcels";

const SAID = [1, 1, 0, 1, 1, 1, 1, 0, 1];
const LAST = 26; // ticks in one run, before it starts again
const TICK = 650;

/** One preorder, start to finish: orders come in, nine are asked, the shop is paid. */
export function LiveCard({ className = "" }: { className?: string }) {
  const [t, setT] = useState(LAST);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setT(0);
    const id = setInterval(() => setT((n) => (n >= LAST ? 0 : n + 1)), TICK);
    return () => clearInterval(id);
  }, []);

  const orders = Math.min(20, 4 + t * 2);
  const delivered = t >= 9;
  const shown = Math.max(0, Math.min(9, t - 10));
  const yes = SAID.slice(0, shown).filter(Boolean).length;
  const done = t >= 20;
  const status = !delivered
    ? `${orders} of 20 ordered`
    : shown === 0
      ? "Picking nine buyers…"
      : done
        ? `${yes} of 9 say it came`
        : `${shown} of 9 answered`;

  return (
    <div
      role="img"
      aria-label="An example: a $50 jacket. $15 to the shop, $35 held. 7 of 9 buyers said it came, so the shop was paid the $35."
      className={`rounded-[22px] bg-white p-5 text-[15px] leading-snug text-ink ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3 text-[17px] font-semibold">
        <span>Harbour rain jacket</span>
        <span>$50</span>
      </div>
      <div className="mt-0.5 flex justify-between text-soft">
        <span>$15 to make it</span>
        <span>{done ? "$35 paid to the shop" : "$35 held"}</span>
      </div>
      <div className="mt-4 flex h-8 items-center">
        {delivered ? (
          <div className="flex w-full justify-between">
            {SAID.map((came, i) => {
              const state = !shown ? "empty" : i >= shown ? "asked" : came ? "came" : "missing";
              return (
                <span key={`${i}${state}`} className="pop">
                  <Parcel state={state} className="h-7" />
                </span>
              );
            })}
          </div>
        ) : (
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-dim">
            <div
              className="h-full rounded-full bg-ink transition-[width] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ width: `${(orders / 20) * 100}%` }}
            />
          </div>
        )}
      </div>
      <div className="mt-3 flex justify-between font-semibold">
        <span>{status}</span>
        {done ? <span className="pop text-yes">Paid</span> : <span className="font-normal text-soft">Example</span>}
      </div>
    </div>
  );
}
