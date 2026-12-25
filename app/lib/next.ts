// What's due next: for a preorder, and for someone about to order or sell.
import type { Preorder } from "./market.ts";
import type { Run, Saved } from "./saved.ts";

type Looking = {
  /** What this browser remembers about it, if anything. */
  run: Pick<Run, "practice" | "fillTo" | "answered"> | undefined;
  /** Their account, and their place in it. */
  me: string | undefined;
  mine: number | null | undefined;
  /** Everything it owes people has gone out. */
  sent: boolean;
};

/**
 * What this browser should do for a preorder now, if anything. Plays the other people only in
 * practice. "move on" is whatever the contract says is due by then, which may be nothing.
 */
export function nextStep(p: Preorder, { run, me, mine, sent }: Looking): "send" | "fill" | "answer" | "move on" | null {
  const playing = run?.practice ? run : null;
  if (p.status === "Refunded" || p.status === "Paid") {
    return sent || !(playing || mine || p.terms.seller === me) ? null : "send";
  }
  if (p.status === "Open" && playing && p.orders < Math.min(playing.fillTo, p.terms.places)) return "fill";
  if (p.status === "Asking" && playing && !playing.answered.includes(p.batches)) return "answer";
  return "move on";
}

/** Whether they still have to choose how to open their account: they have none, or only one for practice. */
export const mustChoose = ({ me, quick }: Pick<Saved, "me" | "quick">, practice: boolean) => !me || (quick && !practice);
