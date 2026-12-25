"use client";

// The front page's moving part: nine buyers answer, and the money goes one way or the other.
import { useEffect, useState } from "react";
import { closeUp } from "@/lib/photos";
import { MoneyTrack, Tiles } from "./board";

const PLACES = [2, 4, 7, 8, 11, 13, 14, 17, 20];
const ENDINGS = [
  [1, 1, 0, 1, 1, 1, 1, 1, 1],
  [0, 0, 0, 1, 0, 0, 0, 0, 0],
];
/** The order they answer in, so it doesn't fill up like a progress bar. */
const TURN = [4, 0, 7, 2, 5, 8, 1, 6, 3];
const LAST = 21; // ticks in one ending, before the next
const TICK = 480;

/** One preorder, asked and settled: first the one that came, then the one that didn't. */
export function LiveNine() {
  const [t, setT] = useState(0);
  useEffect(() => {
    // Somebody who'd rather nothing moved sees how the first one ends.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setT(LAST - 1);
    const id = setInterval(() => setT((n) => (n + 1) % (LAST * ENDINGS.length)), TICK);
    return () => clearInterval(id);
  }, []);
  const said = ENDINGS[Math.floor(t / LAST)];
  const at = t % LAST;
  const yes = said.filter(Boolean).length;
  const done = at >= 13;
  return (
    <div className="space-y-5" role="img" aria-label="An example. Nine buyers of a $50 two-piece are asked if it came. If 8 of 9 say yes, the shop gets the $35 that was held. If 1 of 9 says yes, buyers get it back.">
      <div className="flex min-h-9 items-center gap-5">
        <img src={closeUp("suit", 300)} alt="" className="hidden size-[116px] shrink-0 rounded-[24px] bg-wall object-cover sm:block" />
        <div className="flex flex-1 items-center justify-between gap-x-3 gap-y-1.5 sm:flex-col sm:items-start">
          <span className="text-[22px] font-semibold leading-tight tracking-[-0.03em] sm:text-[30px]">
            {done ? `${yes} of 9 said yes` : "Did your two-piece come?"}
          </span>
          {done ? (
            <span key={t < LAST ? "paid" : "back"} className={`pop rounded-full px-3.5 py-1.5 text-[15px] font-semibold text-white ${yes >= 7 ? "bg-yes" : "bg-tom"}`}>
              {yes >= 7 ? "Shop paid" : "Buyers refunded"}
            </span>
          ) : (
            <span className="py-1.5 text-[15px]">Example</span>
          )}
        </div>
      </div>
      <div className="h-[330px] sm:h-[360px]">
        <Tiles
          fill
          alt=""
          tiles={PLACES.map((n, i) => ({ n, state: at < TURN[i] + 3 ? "asked" : said[i] ? "came" : "missing" }))}
        />
      </div>
      <MoneyTrack at={!done ? "held" : yes >= 7 ? "shop" : "buyers"} amount="$35" />
    </div>
  );
}
