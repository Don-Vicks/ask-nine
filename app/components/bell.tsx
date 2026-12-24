"use client";

// Asks to send notifications, and is straight about it when this browser can't.
import { type ReactNode, useEffect, useState } from "react";
import type { Person } from "@/lib/chain";
import { sorry } from "@/lib/live";
import { bellState, saidYes, turnOnBell } from "@/lib/shop";
import { Button, Oops } from "./ui";

export function useBell(id: bigint, me: Person, key: string | null) {
  const [state, setState] = useState(() => bellState(id, me));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function turnOn() {
    if (!key) return;
    setBusy(true);
    setProblem("");
    try {
      await turnOnBell(me, id, key);
      setState(bellState(id, me));
    } catch (e) {
      setProblem(e instanceof DOMException ? "This browser couldn’t turn notifications on. You can still look here." : sorry(e));
    }
    setBusy(false);
  }
  // They've said yes on another preorder, so this one needn't ask again.
  useEffect(() => {
    if (key && state === "off" && saidYes(me)) turnOnBell(me, id, key).then(() => setState(bellState(id, me)), () => {});
  }, [key, state, me, id]);

  return { state: key ? state : ("no" as const), busy, problem, turnOn };
}

/** The button, or why there isn't one. */
export function BellButton({
  bell,
  children,
  otherwise,
  look = "line",
}: {
  bell: ReturnType<typeof useBell>;
  children: string;
  otherwise?: ReactNode;
  look?: "line" | "ink";
}) {
  const { state, busy, problem, turnOn } = bell;
  if (state === "on") return null;
  if (state === "off") {
    return (
      <>
        <Button look={look} onClick={turnOn} disabled={busy}>
          {busy ? "One moment…" : children}
        </Button>
        {problem && <Oops>{problem}</Oops>}
      </>
    );
  }
  return (
    <p>
      {state === "home-screen"
        ? "To get notifications on an iPhone, first add Ask Nine to your Home Screen: tap Share, then Add to Home Screen."
        : state === "blocked"
          ? "Notifications are blocked for this site. You can allow them in your browser’s settings."
          : (otherwise ?? "This browser can’t show notifications, so look here for news.")}
    </p>
  );
}
