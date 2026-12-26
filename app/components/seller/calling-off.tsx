"use client";

// Making sure before the shop calls it off.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { market, onlyHere, sorry } from "@/lib/live";
import { dollars, type Preorder } from "@/lib/market";
import { nudge } from "@/lib/shop";
import { Button, Note, Oops, Screen } from "../ui";
import { bondLine } from "./bond";
import { Money } from "./shared";

export function CallOff({ p, me, back }: { p: Preorder; me: Person; back: () => void }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { terms: t } = p;
  const ahead = p.orders >= t.minimum;
  const bond = bondLine(p);

  async function cancel() {
    setBusy(true);
    setProblem("");
    try {
      await market().cancel(p.id, me);
      nudge(p.id);
      await client.invalidateQueries({ queryKey: ["preorder"] });
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button icon={onlyHere(me) ? undefined : "finger"} onClick={cancel} disabled={busy}>
            {busy ? "One moment…" : "Yes, call it off"}
          </Button>
          <Button look="line" onClick={back} disabled={busy}>
            Keep it going
          </Button>
        </>
      }
    >
      <h1 className="text-[34px]">Call it off?</h1>
      <p>
        {p.orders === 0
          ? "Nobody has ordered yet, so there’s no money to give back."
          : ahead
            ? `Buyers each get ${dollars(t.price - t.upfront + t.bond)} back${t.bond > 0n ? ", the held part and your bond" : ", the held part"}.`
            : `Buyers each get all ${dollars(t.price)} back.`}{" "}
        You can’t undo this.
      </p>
      {bond && <p>{bond}</p>}
      {ahead && t.upfront > t.bond && (
        <Note>
          <p>
            <b>You’ve already been paid {dollars(t.upfront * BigInt(p.orders))} to make them.</b> Ask Nine can’t take that
            back, so each buyer is still {dollars(t.upfront - t.bond)} short. Returning it is up to you.
          </p>
        </Note>
      )}
      <Money p={p} />
    </Screen>
  );
}
