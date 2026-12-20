"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { now as clock } from "@/lib/clock";
import { dollars } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { Icon, Logo } from "./doors";

export { day, left, when } from "@/lib/words";

const LOOKS = {
  lit: "border-lit bg-lit text-white",
  ink: "border-ink bg-ink text-white",
  line: "border-current bg-transparent",
};
const button = (look: keyof typeof LOOKS, extra = "") =>
  `flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-box border-[1.5px] px-5 py-3 text-center text-base font-semibold leading-tight transition-opacity hover:opacity-85 disabled:opacity-50 ${LOOKS[look]} ${extra}`;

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
    <div className="flex justify-between gap-4 border-b border-dashed border-rule py-3 last:border-0">
      <dt className={big ? "font-semibold" : "font-medium"}>
        {label}
        {note && <span className="mt-0.5 block text-[14px] font-normal text-soft">{note}</span>}
      </dt>
      <dd className={`whitespace-nowrap font-mono ${big ? "text-[22px] font-semibold" : "text-base font-medium"}`}>
        {value}
      </dd>
    </div>
  );
}

/** What goes to the seller first and what's held, laid out like a receipt. */
export function Split({ upfront, locked, bond = 0n }: { upfront: bigint; locked: bigint; bond?: bigint }) {
  return (
    <dl className="w-full border-t border-dashed border-[#bdbdb8] pt-1 text-[15px]">
      <div className="flex justify-between gap-4 py-1.5">
        <dt>To the shop now, to make it</dt>
        <dd className="font-mono">{dollars(upfront)}</dd>
      </div>
      <div className="flex justify-between gap-4 py-1.5">
        <dt className="flex items-center gap-1.5 font-semibold">
          <Icon name="lock" size={16} />
          Held until buyers confirm
        </dt>
        <dd className="font-mono font-semibold">{dollars(locked)}</dd>
      </div>
      {bond > 0n && (
        <div className="flex justify-between gap-4 py-1.5 text-soft">
          <dt>Shop’s bond, yours if it fails you</dt>
          <dd className="font-mono">+{dollars(bond)}</dd>
        </div>
      )}
    </dl>
  );
}

export const Note = ({ children }: { children: ReactNode }) => (
  <div className="space-y-1.5 rounded-box bg-fog px-4 py-3.5 text-[15px] text-ink">{children}</div>
);

export const Oops = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-box border-2 border-tom bg-white px-4 py-3 font-semibold text-ink">
    {children}
  </p>
);

const GROUNDS = {
  white: "bg-white text-ink",
  wall: "bg-white text-ink",
  pale: "bg-white text-ink",
  lit: "bg-white text-ink",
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
      className={`flex w-full flex-1 flex-col overflow-hidden text-[16px] leading-[1.5] ${GROUNDS[ground]}`}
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
  <p className="text-[14px] text-soft">{children}</p>
);

const navLink = "flex min-h-11 items-center whitespace-nowrap font-medium hover:underline";

export function Nav({ light = false }: { light?: boolean }) {
  const { me } = useSaved();
  const path = usePathname();
  const at = (href: string) => (path === href ? "page" : undefined);
  return (
    <nav aria-label="Main" className="flex items-center justify-between gap-x-4 py-4 text-base sm:py-5 sm:text-lg">
      <Link href="/" className="flex min-h-11 items-center" aria-label="Ask Nine, home">
        <span className="flex whitespace-nowrap sm:hidden">
          <Logo size={20} light={light} />
        </span>
        <span className="hidden sm:flex">
          <Logo size={26} light={light} />
        </span>
      </Link>
      <div className="flex gap-x-4 sm:gap-x-7">
        <Link href="/sell" aria-current={at("/sell")} className={navLink}>
          <span>
            Sell<span className="max-[359px]:sr-only"> something</span>
          </span>
        </Link>
        <Link href="/me" aria-current={at("/me")} className={navLink}>
          {me ? "My orders" : "Sign in"}
        </Link>
      </div>
    </nav>
  );
}

/** A new screen starts at the top, even if the last button was far down. */
export function useTop(...screen: unknown[]) {
  const before = useRef(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    // Say the new screen out loud for people who can't see it change.
    const title = document.querySelector<HTMLElement>("main h1");
    if (title && before.current) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
    before.current = true;
  }, screen);
}

export function useNow() {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 500);
    return () => clearInterval(t);
  }, []);
  return now;
}
