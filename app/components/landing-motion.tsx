"use client";

// The front page's moving parts. Everything holds still for people who ask for less motion.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { photo } from "@/lib/photos";

const SAID = [1, 1, 0, 1, 1, 1, 1, 0, 1];
const LAST = 26; // ticks in one run, before it starts again
const TICK = 650;

const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One preorder, start to finish, played on a receipt: orders come in, nine are asked, the shop is paid. */
export function LiveReceipt() {
  const [t, setT] = useState(LAST);
  useEffect(() => {
    if (still()) return;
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
      ? "Delivered. Picking nine at random…"
      : done
        ? `${yes} of 9 said it came`
        : `${shown} of 9 answered`;

  return (
    <div
      role="img"
      aria-label="An example: a $50 jacket. $15 to the shop, $35 held. 7 of 9 buyers said it came, so the shop was paid the $35."
      className="relative overflow-hidden rounded-[22px] border border-rule bg-white p-6 pt-0 shadow-[0_8px_30px_rgba(17,17,16,0.06)]"
    >
      <img
        src={photo("raincoat", 900)}
        alt=""
        className="-mx-6 mb-5 h-[170px] w-[calc(100%+3rem)] max-w-none object-cover object-[50%_45%]"
      />
      <span className="absolute left-4 top-4 rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-[0.08em] text-ink">
        EXAMPLE
      </span>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">Harbour rain jacket</span>
        <span className="font-mono text-xl font-semibold">$50</span>
      </div>
      <div className="text-[14px] text-soft">Northgate Goods, Lagos</div>
      <div className="mt-4 border-t border-dashed border-[#bdbdb8] pt-3 text-[15px]">
        <div className="flex justify-between py-1">
          <span>To the shop now</span>
          <span className="font-mono">$15</span>
        </div>
        <div className="flex justify-between py-1 font-semibold">
          <span>Held until buyers confirm</span>
          <span className="font-mono">$35</span>
        </div>
      </div>
      <div className="mt-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-dim">
          <div
            className="h-full rounded-full bg-ink transition-[width] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            style={{ width: `${(orders / 20) * 100}%` }}
          />
        </div>
      </div>
      <div className="mt-4 border-t border-dashed border-[#bdbdb8] pt-4">
        <div className="font-mono text-[12px] tracking-[0.08em] text-soft">9 RANDOM BUYERS</div>
        <div className="mt-2.5 grid grid-cols-9 gap-1.5">
          {SAID.map((y, i) => {
            const open = i < shown;
            return (
              <span
                key={i}
                className={`flex h-8 items-center justify-center rounded-[7px] text-[13px] font-bold transition-all duration-300 ${
                  !delivered
                    ? "bg-fog"
                    : !open
                      ? "border-[1.5px] border-dim bg-white"
                      : y
                        ? "scale-100 bg-ink text-white"
                        : "border-[1.5px] border-tom bg-white text-tom"
                }`}
              >
                {open && (y ? "✓" : "✕")}
              </span>
            );
          })}
        </div>
        <div className="mt-3 flex justify-between text-[15px]">
          <span aria-live="off">{status}</span>
          <span className={`font-semibold transition-opacity duration-300 ${done ? "opacity-100" : "opacity-0"}`}>
            Shop gets the $35
          </span>
        </div>
      </div>
      <span
        aria-hidden
        className={`pointer-events-none absolute bottom-[88px] right-6 rotate-[-10deg] rounded-[8px] border-[3px] border-tom px-3 py-1 font-mono text-[22px] font-bold tracking-[0.12em] text-tom transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          done ? "scale-100 opacity-90" : "scale-125 opacity-0"
        }`}
      >
        PAID
      </span>
    </div>
  );
}

/** Fades a block up the first time it scrolls into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return setSeen(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${seen ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"} ${className}`}
    >
      {children}
    </div>
  );
}
