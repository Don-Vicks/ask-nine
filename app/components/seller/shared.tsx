"use client";

// What more than one of the shop's screens needs.
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { inUsdc, sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { pretendParcels } from "@/lib/pretend";
import { saveRun, useSaved } from "@/lib/saved";
import { getDeliveries, markSent, type Parcels as Parcelled, useReady } from "@/lib/shop";
import { BellButton, useBell } from "../bell";
import { Small } from "../ui";

export type Parcels = ReturnType<typeof useParcels>;
/** The shop's list, and what it takes to open it and tick it off. Kept after they go back. */
export function useParcels(p: Preorder, me: Person, practice: boolean) {
  const run = useSaved().runs[String(p.id)];
  const [kept, setKept] = useState<Parcelled | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  /** Why it isn't open yet, when nothing's wrong. */
  const [notYet, setNotYet] = useState("");
  const list = practice ? pretendParcels(p.orders, run?.seller === "shop", run?.sent, run?.size) : (kept?.parcels ?? null);
  /** Saved sign-ins run out, so this may ask for a fingerprint. Says whether it worked. `quietly` leaves the buttons alone. */
  async function load(quietly = false) {
    if (!quietly) setBusy(true);
    setProblem("");
    try {
      if (!practice) setKept(await getDeliveries(me, p.id));
      setNotYet("");
      return true;
    } catch (e) {
      const soon = (e as { status?: number }).status === 409;
      setNotYet(soon ? sorry(e) : "");
      if (!soon && !quietly) setProblem(sorry(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function tick(refs: string[], sent: boolean) {
    const at = sent ? Math.floor(Date.now() / 1000) : null;
    if (practice) {
      const before = Object.entries(run?.sent ?? {}).filter(([ref]) => !refs.includes(ref));
      return saveRun(p.id, { sent: Object.fromEntries(at ? [...before, ...refs.map((ref) => [ref, at])] : before) });
    }
    await markSent(me, p.id, refs, sent);
    setKept((k) => k && { ...k, parcels: k.parcels.map((d) => (refs.includes(d.ref) ? { ...d, sent: at } : d)) });
  }
  return { list, here: kept?.here ?? 0, busy, problem, notYet, load, tick };
}

/** Which test money the dollars on a shop's screen are. */
export const Money = ({ p }: { p: Preorder }) => (
  <Small>The dollars here are {inUsdc(p) ? "Circle’s test USDC" : "practice money"}: free, and worth nothing.</Small>
);

/** So a shop needn't keep looking. */
export function ShopBell({ p, me }: { p: Preorder; me: Person }) {
  const bell = useBell(p.id, me, useReady().bell);
  return (
    <div className="space-y-3">
      <p>
        {bell.state === "on"
          ? "We’ll notify you here when people order, when orders close, before it’s due, and when you’re paid."
          : bell.state === "off"
            ? "Don’t keep checking. We can tell you when people order, when orders close and when you’re paid."
            : null}
      </p>
      <BellButton bell={bell}>Notify me about orders</BellButton>
    </div>
  );
}

/** What the seller does next, with where they are now. */
export function NextSteps({ steps, at }: { steps: string[]; at: number }) {
  return (
    <div>
      <h2 className="mb-3 text-[20px]">What you do next</h2>
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={step} className={`flex gap-3 text-base ${i < at ? "text-soft line-through" : ""}`}>
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${i === at ? "bg-sun text-ink" : "bg-wall text-soft"}`}
            >
              {i + 1}
            </span>
            <span className={i === at ? "font-semibold" : ""}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
