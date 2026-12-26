// Dates, times and where a preorder has got to, in plain words and the reader's
// own time zone.
import { daysEarly } from "./early.ts";
import { dollars, type Preorder, type Terms } from "./market.ts";
import { naira } from "./naira.ts";
import { FEWEST_ANSWERS } from "./rules.ts";
import type { Listing } from "./shop.ts";

type Time = bigint | number;

function parts(time: Time, zone?: string) {
  const all = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone,
  }).formatToParts(new Date(Number(time) * 1000));
  const get = (type: Intl.DateTimeFormatPartTypes) => all.find((p) => p.type === type)?.value ?? "";
  return {
    weekday: get("weekday"),
    date: `${get("day")} ${get("month")}`,
    year: get("year"),
    clock: `${get("hour")}:${get("minute")}`,
  };
}

const thisMoment = () => Date.now() / 1000;

/** "Fri 19 Dec, 18:40", for when the time of day matters. */
export function when(time: Time, zone?: string) {
  const { weekday, date, clock } = parts(time, zone);
  return `${weekday} ${date}, ${clock}`;
}

/** "18:40" today, "Fri 19 Dec, 18:40" about a day away, "20 Feb" after that. Reads well after "by". */
export function day(time: Time, now = thisMoment(), zone?: string) {
  const then = parts(time, zone);
  const today = parts(Math.floor(now), zone);
  if (then.date === today.date && then.year === today.year) return then.clock;
  const away = Math.abs(Number(time) - now);
  if (away < 36 * 3600) return when(time, zone);
  // Nobody reads "20 Feb" as any but the nearest one.
  return away < 300 * 86_400 ? then.date : `${then.date} ${then.year}`;
}

/** "18:40" today, "Fri 19 Dec, 18:40" any other day. For a deadline. */
function deadline(time: Time, now: number, zone?: string) {
  const clock = day(time, now, zone);
  return clock.length === 5 && clock.includes(":") ? clock : when(time, zone);
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "43 seconds", "12 minutes", "5 hours", "2 days" */
export function left(until: number, now: number) {
  const s = Math.max(0, until - now);
  if (s < 100) return count(s, "second");
  if (s < 90 * 60) return count(Math.round(s / 60), "minute");
  if (s < 47.5 * 3600) return count(Math.round(s / 3600), "hour");
  return count(Math.round(s / 86_400), "day");
}

/** One line about a preorder. `act` if it's waiting for the person reading it. */
export type Line = { text: string; act?: boolean };

/** What only this buyer's own place can say. */
export type Mine = { asked: boolean; answered: boolean; refunded: boolean; /** The shop ticked it off as sent. */ sent?: boolean };

export function orderLine(p: Preorder, mine: Mine, now: number, zone?: string): Line {
  const { terms: t } = p;
  // Late is the shop's doing, so its bond comes too.
  const back = dollars(t.price - t.upfront + t.bond);
  const by = (time: Time) => day(time, now, zone);

  if (p.status === "Open") {
    if (p.orders < t.minimum) {
      return now < Number(t.order_by)
        ? { text: `You’re in. It goes ahead if ${t.minimum - p.orders} more order by ${by(t.order_by)}.` }
        : { text: `Not enough people ordered. Open this to get your ${dollars(t.price)} back.`, act: true };
    }
    const last = t.deliver_by + t.grace;
    if (now < Number(t.deliver_by)) {
      return { text: `${mine.sent ? "The shop says it’s on its way" : "Being made"}. Arrives by ${by(t.deliver_by)}.` };
    }
    return now < Number(last)
      ? { text: `Running late. If it isn’t delivered by ${by(last)}, you get ${back} back.` }
      : { text: `It wasn’t delivered in time. Open this to get your ${back} back.`, act: true };
  }
  if (p.status === "Drawing" || p.status === "Asking") return checking(p, mine, now, zone);
  if (p.status === "Paid") {
    return { text: `Finished. ${p.yes} of ${p.yes + p.no} said it came, so the shop was paid.` };
  }
  return mine.refunded
    ? { text: `Your ${dollars(p.refund)} is back with you.` }
    : { text: `You’re getting ${dollars(p.refund)} back. Open this to collect it.`, act: true };
}

/** Why buyers were refunded, as the start of a sentence, once they'd been asked. */
export function outcome(p: Preorder) {
  const answers = p.yes + p.no;
  if (answers < FEWEST_ANSWERS) return `${answers ? `Only ${answers}` : "Nobody"} answered, and it takes ${FEWEST_ANSWERS}`;
  return `${p.yes ? `Only ${p.yes}` : "None"} of the ${answers} buyers who answered said it came`;
}

/** ", 31 days early", or nothing. After a second draw it can't be told from this alone. */
const howEarly = (p: Preorder) => (daysEarly(p) ? `, ${daysEarly(p)} days early` : "");

/** For someone refunded in practice: what the shop's bond did for them. Nothing if it wasn't used. */
export function withoutBond({ status, orders, refund, terms: t }: Preorder) {
  const held = t.price - t.upfront;
  if (status !== "Refunded" || orders < t.minimum || refund <= held) return "";
  return `That’s with the shop’s bond. With no bond, you’d get ${dollars(held)} back, not ${dollars(refund)}.`;
}

/** Where a preorder has got to, for someone who's just opened its link. */
export function glance(p: Preorder, now: number, zone = "Africa/Lagos"): string {
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const said = `${p.yes} of ${p.yes + p.no} buyers said it came`;
  if (p.status === "Paid") return `${said}, so the shop was paid the ${dollars(locked * BigInt(p.orders))} that was held.`;
  if (p.status === "Refunded") {
    const why = p.batches ? outcome(p) : p.orders < t.minimum ? "It didn’t go ahead" : "The shop didn’t deliver";
    return `${why}, so every buyer gets ${dollars(p.refund)} back.`;
  }
  if (p.status !== "Open") return `The shop says it’s delivered${howEarly(p)}. Buyers picked at random are being asked if theirs came.`;
  const count = `${p.orders} of ${t.places} ordered.`;
  if (now >= Number(t.order_by) || p.orders === t.places) {
    return p.orders < t.minimum ? `${count} Not enough people ordered, so everyone gets their money back.` : `${count} It’s being made.`;
  }
  // Every shop shares its link before anyone has ordered, so the count waits until it says something good.
  const ahead = p.orders < t.minimum ? `Goes ahead at ${t.minimum} orders, by ${day(t.order_by, now, zone)}.` : `${count} It’s going ahead.`;
  return `${ahead} ${dollars(locked)} of the ${dollars(t.price)} is held until buyers say it came.`;
}

/** "$32.20 (about ₦45,000)" */
export const price = (amount: bigint) => `${dollars(amount)} (about ${naira(amount)})`;

/** "Delivery included: Lagos only" or "You pay for delivery: about ₦3,000 in Lagos" */
export const deliveryLine = ({ included, note }: NonNullable<Listing["delivery"]>) =>
  included ? `Delivery included${note ? `: ${note}` : ""}` : `You pay for delivery: ${note}`;

/** What a shop sends its customers with the link. */
export function pitch({ terms: t }: Pick<Preorder, "terms">, listing: Listing | null, now: number, zone?: string) {
  const by = (time: Time) => day(time, now, zone);
  return [
    `${t.item} by ${t.shop}. ${price(t.price)}.`,
    listing?.sizes.length && `Sizes ${listing.sizes.join(", ")}.`,
    listing?.delivery && `${deliveryLine(listing.delivery)}.`,
    `Order by ${by(t.order_by)}, arrives by ${by(t.deliver_by)}.`,
    `${dollars(t.price - t.upfront)} of it is held until buyers say it came.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The three ways it can go wrong, for someone deciding whether to pay. */
export function ifItGoesWrong(t: Terms, now: number, zone?: string): { when: string; then: string }[] {
  const back = dollars(t.price - t.upfront + t.bond);
  const gap = t.upfront - t.bond;
  return [
    { when: "The shop goes quiet", then: `You get ${back} back after ${day(t.deliver_by + t.grace, now, zone)}.` },
    { when: "Buyers say it didn’t come", then: `Nine are asked. If 3 or fewer say yes, or fewer than 7 answer, everyone gets ${back} back. In between, more are asked.` },
    { when: "Only yours is missing", then: "The shop is still paid, so you’d have to sort it out with them." },
    ...(gap > 0n ? [{ when: `The other ${dollars(gap)}`, then: "The shop keeps it once this goes ahead, whatever happens." }] : []),
  ];
}

/** How many of a preorder's orders the shop's money could have paid for. We can see where it went, not what it was for. */
export function paidByShop(n: number, orders: number, whose: string) {
  const which = orders === 1 ? "The only order" : `${n} of ${orders} orders`;
  return `${which} came from ${n === 1 ? "an account" : "accounts"} ${whose} money reached`;
}

/** How a shop's other preorders went, for someone deciding whether to trust it. */
export function recordLine(others: Preorder[], more = false) {
  if (!others.length) return more ? "" : "This is the shop’s first preorder on Ask Nine.";
  const [paid, refunded, short, going] = [0, 0, 0, 0].map((_, i) => others.filter((p) => ending(p) === i).length);
  const parts = [
    paid && `${paid} delivered and paid`,
    refunded && `${refunded} refunded`,
    short && `${short} didn’t get enough orders`,
    going && `${going} still going`,
  ].filter(Boolean);
  return `The shop’s ${more ? "latest" : "other"} preorders here: ${parts.join(", ")}.`;
}
const ending = (p: Preorder) => (p.status === "Paid" ? 0 : p.status !== "Refunded" ? 3 : p.orders < p.terms.minimum ? 2 : 1);

export function saleLine(p: Preorder, now: number, zone?: string): Line {
  const { terms: t } = p;
  const by = (time: Time) => day(time, now, zone);

  if (p.status === "Open") {
    const closed = p.orders === t.places || now >= Number(t.order_by);
    const more = t.minimum - p.orders;
    if (more > 0) {
      if (closed) return { text: `Not enough orders, so it isn’t going ahead. Buyers get all their money back.` };
      return p.orders
        ? { text: `${count(p.orders, "order")}. It goes ahead with ${more} more by ${by(t.order_by)}.` }
        : { text: `No orders yet. It needs ${more} by ${by(t.order_by)}.` };
    }
    if (!closed) return { text: `${count(p.orders, "order")}, so it’s going ahead. Open until ${by(t.order_by)}.` };
    const last = t.deliver_by + t.grace;
    if (now < Number(t.deliver_by)) {
      return { text: `${p.orders} sold. Say when they’re delivered, by ${by(t.deliver_by)}.`, act: true };
    }
    return now < Number(last)
      ? { text: `Running late. Deliver by ${by(last)}, or buyers get their held money back.`, act: true }
      : { text: "It wasn’t delivered in time. Buyers get their held money back." };
  }
  if (p.status === "Drawing" || p.status === "Asking") return checking(p, null, now, zone);
  if (p.status === "Paid") {
    return { text: `${p.yes} of ${p.yes + p.no} said it came. You got the held ${dollars((t.price - t.upfront) * BigInt(p.orders))}.` };
  }
  if (p.orders < t.minimum) return { text: "It didn’t go ahead. Buyers get their money back." };
  return { text: `${p.batches ? outcome(p) : "It wasn’t delivered"}. Buyers get their held money back.` };
}

/** From "it's delivered" to the result. */
function checking(p: Preorder, mine: Mine | null, now: number, zone?: string): Line {
  if (p.status === "Drawing") {
    return { text: p.batches ? "More buyers are being picked to ask." : `Marked as delivered${howEarly(p)}. Nine buyers are being picked to ask.` };
  }
  if (now >= Number(p.closes)) return { text: "Time’s up for answers. Open this to see what they said." };
  const by = deadline(p.closes, now, zone);
  if (mine?.asked) {
    return mine.answered
      ? { text: `Thanks for answering. Results after ${by}.` }
      : { text: `${daysEarly(p) ? `The shop says it’s delivered${howEarly(p)}. ` : ""}Did yours come? Answer by ${by}.`, act: true };
  }
  return { text: `${p.split ? "More" : "Nine"} buyers are being asked if it came. Results after ${by}.` };
}
