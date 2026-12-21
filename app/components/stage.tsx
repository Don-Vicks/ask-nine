"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import type { Preorder } from "@/lib/market";
import { Logo } from "./doors";
import { Nav } from "./ui";

/** A phone screen. On anything wider, the practice controls sit beside it. */
export function Stage({
  children,
  steps,
  side,
}: {
  children: ReactNode;
  steps?: ReactNode;
  side?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-pale">
      <div className="mx-auto max-w-[1120px] sm:px-8">
        <div className="hidden sm:block">
          <Nav />
        </div>
        <div className="flex min-h-dvh flex-col sm:min-h-0 sm:items-center sm:gap-10 sm:pb-14 sm:pt-3 lg:flex-row lg:items-start lg:justify-center lg:gap-14">
          <div className="flex w-full flex-1 flex-col sm:min-h-[600px] sm:w-[420px] sm:flex-none sm:overflow-hidden sm:rounded-[22px] sm:border sm:border-rule sm:bg-white sm:shadow-[0_8px_30px_rgba(17,17,16,0.06)]">
            {steps}
            {children}
          </div>
          {side}
        </div>
      </div>
    </div>
  );
}

/** The way home and to your orders, on a phone. Anything wider has the full menu. */
export function PhoneBar({ practice = false }: { practice?: boolean }) {
  return (
    <nav aria-label="Main" className="flex items-center justify-between border-b border-rule bg-white px-6 text-[15px] text-ink sm:hidden">
      <div className="flex items-center gap-2.5">
        <Link href="/" className="flex min-h-11 items-center" aria-label="Ask Nine, home">
          <Logo size={17} />
        </Link>
        {practice && <span className="rounded-full bg-fog px-2.5 py-0.5 text-[12px] font-semibold text-soft">Practice</span>}
      </div>
      {practice ? (
        <Link href="/" className="flex min-h-11 items-center font-medium underline">
          Leave practice
        </Link>
      ) : (
        <Link href="/me" className="flex min-h-11 items-center font-medium underline">
          My orders
        </Link>
      )}
    </nav>
  );
}

/** Reads out each new heading, for people who can't see the screen change by itself. */
export function Announce() {
  const [text, setText] = useState("");
  useEffect(() => {
    const heading = () => document.querySelector("main h1");
    let [said, focused] = [heading()?.textContent, document.activeElement];
    const t = setInterval(() => {
      const now = heading();
      if (!now || now.textContent === said) return;
      said = now.textContent;
      // One that has just been given the focus is read out anyway.
      if (document.activeElement !== now || focused === now) setText(said ?? "");
      focused = document.activeElement;
    }, 500);
    return () => clearInterval(t);
  }, []);
  return (
    <p aria-live="polite" className="sr-only">
      {text}
    </p>
  );
}

/** For when what's on the screen may be out of date. */
export const Offline = () => (
  <p role="status" className="bg-fog px-6 py-2 text-[15px] font-semibold text-ink">
    Can’t reach Stellar. Trying again.
  </p>
);

const STEPS = ["Order", "Making", "Vote", "Result"];

/** Where this preorder has got to. The same four steps on every screen. */
export function Steps({ p }: { p: Preorder }) {
  const { status, orders, terms } = p;
  const over = status === "Paid" || status === "Refunded";
  const at = over ? 3 : status === "Open" ? (orders < terms.minimum ? 0 : 1) : 2;
  return (
    <ol aria-label="Progress" className="grid grid-cols-4 gap-1.5 bg-white px-6 pb-3 pt-4 text-ink">
      {STEPS.map((name, i) => (
        <li
          key={name}
          aria-current={i === at ? "step" : undefined}
          className={`text-[13px] leading-tight ${i === at ? "font-semibold" : "text-soft"}`}
        >
          <span className={`mb-1.5 block h-1 rounded-full ${i < at || over ? "bg-ink" : i === at ? "bg-tom" : "bg-dim"}`} />
          {name}
        </li>
      ))}
    </ol>
  );
}

/** Playing the other people. Always in view, and never part of the product itself. */
export function Practice({
  title,
  children,
  selling = false,
}: {
  title: string;
  children?: ReactNode;
  selling?: boolean;
}) {
  return (
    <aside className="sticky bottom-0 z-10 w-full space-y-3 border-t border-rule bg-fog px-6 pb-5 pt-4 text-base font-medium leading-snug sm:static sm:w-[410px] sm:rounded-[14px] sm:border-0 sm:py-7 lg:w-[340px]">
      <p className="text-[13px] font-semibold text-soft">{selling ? "Practice: we play the buyers" : "Practice: we play the shop and the other buyers"}</p>
      <h2 className="text-[19px]">{title}</h2>
      {children}
    </aside>
  );
}
