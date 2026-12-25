// How often a shop that delivered everything is paid, when few of its buyers answer.
import { FEWEST_ANSWERS } from "../../lib/rules.ts";

const FROM = 20;
/**
 * Times in 100 it's paid when 3 in 10 people reply, with 20 orders, 21, and so on up to 40.
 * Playing it out takes seconds, too slow while someone types. The test checks these against lib/odds.ts.
 */
const PAID = [39, 45, 51, 56, 61, 66, 70, 74, 78, 81, 84, 87, 89, 91, 92, 93, 95, 96, 96, 97, 97];
/** Orders it takes for silence to hardly matter. */
export const ENOUGH = FROM + PAID.length - 1;

/** Nothing for a number that isn't in the table. */
export const paidOf100 = (orders: number): number | undefined => PAID[orders - FROM];

/** What a shop should know before it goes ahead with that many orders. */
export function chanceNote(orders: number, bond: boolean) {
  const [paid, best] = [paidOf100(orders)!, paidOf100(ENOUGH)!];
  return (
    `If only 3 in 10 people reply when asked, a shop with ${orders} orders that delivered them all is paid about ${paid} times in 100.` +
    `${paid < best ? ` With ${ENOUGH} it’s about ${best}.` : ""} ` +
    `Plan to remind your buyers: if fewer than ${FEWEST_ANSWERS} answer, you aren’t paid${bond ? ", and each buyer gets a share of your bond" : ""}.`
  );
}
