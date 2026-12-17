"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";
import { dollars } from "@/lib/market";
import { Icon, Logo } from "./doors";

const LOOKS = {
  lit: "border-lit bg-lit text-ink",
  ink: "border-ink bg-ink text-white",
  line: "border-current bg-transparent",
};
const button = (look: keyof typeof LOOKS, extra = "") =>
  `flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-box border-2 px-5 py-3 text-center text-lg font-bold leading-tight transition-opacity hover:opacity-90 disabled:opacity-60 ${LOOKS[look]} ${extra}`;

export function Button({
  look = "lit",
  icon,
  children,
  className,
  ...rest
}: ComponentProps<"button"> & { look?: keyof typeof LOOKS; icon?: ComponentProps<typeof Icon>["name"] }) {
  return (
    <button type="button" className={button(look, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function ButtonLink({
  look = "lit",
  className,
  ...rest
}: ComponentProps<typeof Link> & { look?: keyof typeof LOOKS }) {
  return <Link className={button(look, className)} {...rest} />;
}

export const quietLink =
  "flex min-h-11 w-full items-center justify-center text-center font-semibold underline";

export function Row({
  label,
  value,
  note,
  big,
}: {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  big?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 border-b border-current/20 py-3 last:border-0">
      <dt className={big ? "font-bold" : "font-semibold"}>
        {label}
        {note && <span className="mt-0.5 block text-[15px] font-medium opacity-75">{note}</span>}
      </dt>
      <dd
        className={`whitespace-nowrap tracking-[-0.02em] ${big ? "text-[22px] font-extrabold" : "text-lg font-bold"}`}
      >
        {value}
      </dd>
    </div>
  );
}

/** What goes to the seller first and what's locked, drawn to size. */
export function Split({ upfront, locked }: { upfront: bigint; locked: bigint }) {
  const share = Number(upfront) / Number(upfront + locked);
  return (
    <div className="flex w-full gap-1 leading-tight">
      <div
        className="min-w-[106px] rounded-l-box bg-fog px-3.5 py-3 text-ink"
        style={{ flex: share }}
      >
        <div className="text-[26px] font-extrabold tracking-[-0.03em]">{dollars(upfront)}</div>
        <div className="text-[15px] font-semibold">to the seller</div>
      </div>
      <div className="min-w-0 rounded-r-box bg-wall px-3.5 py-3 text-white" style={{ flex: 1 - share }}>
        <div className="flex items-center gap-1.5 text-[26px] font-extrabold tracking-[-0.03em]">
          <Icon name="lock" className="text-lit" />
          {dollars(locked)}
        </div>
        <div className="text-[15px] font-semibold">locked until buyers say it came</div>
      </div>
    </div>
  );
}

export const Note = ({ children }: { children: ReactNode }) => (
  <div className="space-y-1.5 rounded-box bg-fog px-4 py-4 text-ink">{children}</div>
);

export const Oops = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-box bg-tom px-4 py-3 font-semibold text-ink">
    {children}
  </p>
);

const GROUNDS = {
  white: "bg-white text-ink",
  wall: "bg-wall text-white",
  pale: "bg-pale text-ink sm:bg-[#f3f8f5]",
  lit: "bg-lit text-ink",
};

/** One phone screen: picture, words, then what to do at the bottom. */
export function Screen({
  ground = "white",
  top,
  back,
  picture,
  children,
  actions,
}: {
  ground?: keyof typeof GROUNDS;
  top?: [ReactNode, ReactNode?];
  back?: () => void;
  picture?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <main
      className={`flex min-h-dvh w-full flex-col overflow-hidden text-[17px] max-sm:group-data-[side=true]/stage:min-h-[calc(100dvh-84px)] font-medium leading-[1.42] sm:min-h-[780px] sm:w-[410px] sm:rounded-[14px] ${GROUNDS[ground]}`}
    >
      {(top || back) && (
        <div className="flex min-h-[66px] items-center justify-between px-6 pb-2 pt-3.5 text-base font-semibold">
          <div className="flex items-center gap-1">
            {back && (
              <button
                type="button"
                onClick={back}
                aria-label="Back"
                className="-ml-3 flex size-11 items-center justify-center"
              >
                <Icon name="back" size={26} />
              </button>
            )}
            {top?.[0]}
          </div>
          <span>{top?.[1]}</span>
        </div>
      )}
      {picture}
      <div className="space-y-3.5 px-6 pt-5">{children}</div>
      <div className="mt-auto space-y-2.5 px-6 pb-7 pt-5">{actions}</div>
    </main>
  );
}

export const Small = ({ children }: { children: ReactNode }) => (
  <p className="text-[15px] opacity-80">{children}</p>
);

export function Nav({ light = false }: { light?: boolean }) {
  return (
    <nav className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-4 sm:py-5">
      <Link href="/" className="flex min-h-11 items-center" aria-label="Ask Nine, home">
        <Logo size={26} light={light} />
      </Link>
      <div className="flex flex-wrap gap-x-6 sm:gap-x-7">
        {[
          ["/sell", "Sell"],
          ["/draw", "Check a draw"],
          ["/cheat", "Try to cheat"],
        ].map(([href, text]) => (
          <Link key={href} href={href} className="flex min-h-11 items-center font-semibold hover:underline">
            {text}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** A new screen starts at the top, even if the last button was far down. */
export function useTop(...screen: unknown[]) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, screen);
}

export function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 500);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** "in 43 seconds", "by 18:40", "by 20 Feb" */
export function day(time: bigint | number) {
  const d = new Date(Number(time) * 1000);
  const soon = Math.abs(d.getTime() - Date.now()) < 36 * 3600_000;
  return soon
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function left(until: number, now: number) {
  const s = Math.max(0, until - now);
  if (s < 100) return `${s} second${s === 1 ? "" : "s"}`;
  if (s < 5400) return `${Math.round(s / 60)} minutes`;
  return `${Math.round(s / 3600)} hours`;
}
