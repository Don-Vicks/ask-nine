"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { now as clock } from "@/lib/clock";
import { dollars } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { Icon, Logo } from "./icons";

export { day, left, when } from "@/lib/words";

const LOOKS = {
  ink: "border-ink bg-ink text-white",
  line: "border-current bg-transparent",
  sun: "border-sun bg-sun text-ink",
};
const button = (look: keyof typeof LOOKS, extra = "") =>
  `flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-full border-[1.5px] px-6 py-3 text-center text-[17px] font-semibold leading-tight transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-50 ${LOOKS[look]} ${extra}`;

export function Button({
  look = "ink",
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
  look = "ink",
  className,
  ...rest
}: ComponentProps<typeof Link> & { look?: keyof typeof LOOKS }) {
  return <Link className={button(look, className)} {...rest} />;
}

export const quietLink =
  "flex min-h-11 w-full items-center justify-center text-center text-[15px] font-medium underline decoration-rule";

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
    <div className="flex justify-between gap-4 border-b border-rule py-3.5 last:border-0">
      <dt className={big ? "font-semibold" : "font-medium"}>
        {label}
        {note && <span className="mt-0.5 block text-[14px] font-normal text-soft">{note}</span>}
      </dt>
      <dd className={`whitespace-nowrap font-semibold ${big ? "text-[22px] leading-tight tracking-[-0.02em]" : "text-base"}`}>
        {value}
      </dd>
    </div>
  );
}

/** What goes to the seller first and what's held, drawn to size. */
export function Split({ upfront, locked, bond = 0n }: { upfront: bigint; locked: bigint; bond?: bigint }) {
  // Never so thin that its words don't fit.
  const share = Math.max(28, Math.min(50, Number((upfront * 100n) / (upfront + locked))));
  return (
    <dl className="text-[14px] leading-tight">
      <div className="flex gap-1.5">
        <div className="flex flex-col-reverse justify-end rounded-l-box rounded-r-md bg-ink px-4 py-3 text-white" style={{ width: `${share}%` }}>
          <dt className="mt-1">To make it</dt>
          <dd className="text-[22px] font-semibold tracking-[-0.02em]">{dollars(upfront)}</dd>
        </div>
        <div className="flex flex-1 flex-col-reverse justify-end rounded-l-md rounded-r-box bg-held px-4 py-3">
          <dt className="mt-1">Held until buyers say it came</dt>
          <dd className="flex items-center gap-1.5 text-[22px] font-semibold tracking-[-0.02em]">
            {dollars(locked)}
            <Icon name="lock" size={19} />
          </dd>
        </div>
      </div>
      {bond > 0n && (
        <div className="flex justify-between gap-4 px-1 pt-2.5 text-[15px] text-soft">
          <dt>Shop’s bond, yours if buyers are refunded</dt>
          <dd className="font-semibold">+{dollars(bond)}</dd>
        </div>
      )}
    </dl>
  );
}

export const Held = ({ amount }: { amount: bigint }) => (
  <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-held px-3 py-1.5 text-[14px] font-semibold">
    <Icon name="lock" size={15} />
    {dollars(amount)} held
  </span>
);

export const Note = ({ children }: { children: ReactNode }) => (
  <div className="space-y-1.5 rounded-box bg-wall px-4.5 py-4 text-[15px] text-ink">{children}</div>
);

export const Oops = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-box bg-[#fbe8e5] px-4.5 py-3.5 text-base font-semibold text-ink">
    {children}
  </p>
);

/** One screen: picture, words, then what to do at the bottom. */
export function Screen({
  top,
  back,
  picture,
  children,
  next,
  actions,
}: {
  top?: [ReactNode, ReactNode?];
  back?: () => void;
  picture?: ReactNode;
  children: ReactNode;
  /** The one thing to press, on a long screen. Stays in reach on a phone. */
  next?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <main className="flex w-full flex-1 flex-col bg-white text-[16px] leading-[1.5] text-ink">
      {(top || back) && (
        <div className={`flex min-h-[66px] items-center justify-between gap-4 px-6 pb-1 pt-3.5 text-base font-semibold ${back ? "" : "lg:hidden"}`}>
          <div className="flex min-w-0 items-center gap-1">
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
      <div className="space-y-4 px-6 pt-5">{children}</div>
      {next && <div className="sticky bottom-0 z-10 mt-auto space-y-2.5 bg-white px-6 pb-3 pt-4 sm:static sm:pt-6">{next}</div>}
      <div className={`space-y-2.5 px-6 pb-7 empty:hidden ${next ? "" : "mt-auto pt-6"}`}>{actions}</div>
    </main>
  );
}

export const Small = ({ children }: { children: ReactNode }) => (
  <p className="text-[14px] text-soft">{children}</p>
);

/** Whether this browser has opened a preorder of its own. */
export function useSells() {
  const { me, runs } = useSaved();
  return !!me && Object.values(runs).some((r) => r.seller === "me");
}

const navLink = "flex min-h-11 items-center whitespace-nowrap font-medium hover:underline";

export function Nav({ onSun = false }: { onSun?: boolean }) {
  const path = usePathname();
  const at = (href: string) => (path === href ? "page" : undefined);
  return (
    <nav aria-label="Main" className="flex items-center justify-between gap-x-4 py-4 text-base sm:py-5 sm:text-[17px]">
      <Link href="/" className="flex min-h-11 items-center" aria-label="Ask Nine, home">
        <span className="flex whitespace-nowrap sm:hidden">
          <Logo size={20} onSun={onSun} />
        </span>
        <span className="hidden sm:flex">
          <Logo size={26} onSun={onSun} />
        </span>
      </Link>
      <div className="flex gap-x-4 sm:gap-x-7">
        <Link href="/shop" aria-current={at("/shop")} className={navLink}>
          {useSells() ? "My shop" : "For shops"}
        </Link>
        <Link href="/me" aria-current={at("/me")} className={navLink}>
          My orders
        </Link>
      </div>
    </nav>
  );
}

/** A new screen starts at the top, even if the last button was far down. */
export function useTop(...screen: unknown[]) {
  const now = screen.map(String).join();
  const before = useRef(now);
  useEffect(() => {
    window.scrollTo(0, 0);
    // Say the new screen out loud for people who can't see it change.
    const title = document.querySelector<HTMLElement>("main h1");
    if (title && before.current !== now) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    before.current = now;
  }, [now]);
}

export function useNow() {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 500);
    return () => clearInterval(t);
  }, []);
  return now;
}
