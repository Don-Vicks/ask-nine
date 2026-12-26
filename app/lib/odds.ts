// Plays out the contract's rules with made-up buyers, to see how often lying works.
import { FEWEST_ANSWERS, pick } from "./rules.ts";

const FIRST_ASK = 9;
const FULL_ASK = 21;
const MOST_GROUPS = 8;

export type Said = "yes" | "no" | "nothing";
export type Round = { asked: Map<number, Said>; paid: boolean; yes: number; no: number };

/**
 * `liars` all answer, and say `lie`: "yes" for a shop that sent nothing, "no" against one that
 * sent everything. Everyone else tells the truth, if they answer: `replies` is the share who do.
 */
export function play(places: number, liars: Set<number>, replies: number, lie: "yes" | "no" = "yes"): Round {
  const truth = lie === "yes" ? "no" : "yes";
  const asked = new Map<number, Said>();
  let yes = 0;
  let no = 0;
  let split = false;
  for (let group = 1; ; group++) {
    const missing = (split ? FULL_ASK : FIRST_ASK) - yes - no;
    for (const n of pick(crypto.getRandomValues(new Uint8Array(32)), places, [...asked.keys()], missing)) {
      const said = liars.has(n) ? lie : Math.random() < replies ? truth : "nothing";
      asked.set(n, said);
      if (said === "yes") yes++;
      if (said === "no") no++;
    }
    const answers = yes + no;
    if (!split && answers === FIRST_ASK) {
      if (yes >= 7 || yes <= 3) return { asked, paid: yes >= 7, yes, no };
      split = true;
    }
    if (answers === (split ? FULL_ASK : FIRST_ASK) || asked.size >= places || group === MOST_GROUPS) {
      return { asked, paid: answers >= FEWEST_ANSWERS && yes * 3 >= answers * 2, yes, no };
    }
  }
}

/** Which of these many liars is nearest to `share` of the places. */
export const closest = (liars: number[], share: number, places: number) =>
  liars.reduce((best, n) => (Math.abs(n / places - share) < Math.abs(best / places - share) ? n : best));
