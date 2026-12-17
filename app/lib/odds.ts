// Plays out the contract's rules with made-up buyers, to see how often a shop
// that delivered nothing is paid.
import { pick } from "./rules.ts";

const FIRST_ASK = 9;
const FULL_ASK = 21;
const MOST_GROUPS = 8;
/** The shop is never paid on fewer answers than this. */
export const FEWEST_ANSWERS = 7;

export type Said = "yes" | "no" | "nothing";
export type Round = { asked: Map<number, Said>; paid: boolean; yes: number; no: number };

/**
 * `fakes` always say it came. Everyone else says it didn't, if they answer:
 * `replies` is the share who do.
 */
export function play(places: number, fakes: Set<number>, replies: number): Round {
  const asked = new Map<number, Said>();
  let yes = 0;
  let no = 0;
  let split = false;
  for (let group = 1; ; group++) {
    const missing = (split ? FULL_ASK : FIRST_ASK) - yes - no;
    for (const n of pick(crypto.getRandomValues(new Uint8Array(32)), places, [...asked.keys()], missing)) {
      const said = fakes.has(n) ? "yes" : Math.random() < replies ? "no" : "nothing";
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
