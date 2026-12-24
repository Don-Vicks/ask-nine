// What each notification says, and who it's for. Nothing here tells a shop who was
// picked, and a phone's maker only ever carries it sealed (see push.ts).
import { dollars, type Preorder } from "./market.ts";
import { FEWEST_ANSWERS } from "./rules.ts";
import { day } from "./words.ts";

export type Notice = { title: string; body: string; url: string; /** A newer one with the same tag takes its place. */ tag: string };
/** `once` is what it's remembered by, so nobody hears the same thing twice. */
export type Due = { once: string; write: (zone?: string) => Notice };

const DAY = 86_400;
const SOON = 2 * DAY;

const people = (n: number) => (n === 1 ? "1 person has" : `${n} people have`);

function notice(p: Preorder, once: string, write: (by: (time: bigint) => string) => [title: string, body: string], now: number, tag = once): Due {
  return {
    once,
    write: (zone) => {
      const [title, body] = write((time) => day(time, now, zone));
      return { title, body, url: `/p/${p.id}`, tag: `${p.id}:${tag}` };
    },
  };
}

/** A shop that hasn't told its buyers anything for this long gets a nudge. */
const QUIET = 10 * DAY;

/**
 * What the shop should hear about now. Only the newest: an old one it missed is no use.
 * `spoke` is when it last posted an update, as a unix time.
 */
export function forShop(p: Preorder, now: number, spoke = 0): Due | null {
  const { terms: t } = p;
  const item = t.item;
  const held = dollars((t.price - t.upfront) * BigInt(p.orders));
  if (p.status === "Paid") {
    return notice(p, "shop:ended", () => [`You’ve been paid ${held}`, `${p.yes} of ${p.yes + p.no} buyers said their ${item} came.`], now);
  }
  if (p.status === "Refunded") {
    if (!p.orders) return null;
    const why = !p.asked.length
      ? "It didn’t go ahead."
      : p.yes + p.no < FEWEST_ANSWERS
        ? `Only ${p.yes + p.no} answered, and it takes ${FEWEST_ANSWERS}.`
        : `${p.yes} of ${p.yes + p.no} said it came.`;
    return notice(p, "shop:ended", () => [`Buyers of your ${item} were refunded`, why], now);
  }
  if (p.status === "Asking") {
    return p.batches > 1
      ? notice(p, "shop:more", () => ["It’s close, so more buyers are being asked", `Remind everyone who ordered the ${item} to look.`], now)
      : null;
  }
  if (p.status !== "Open" || !p.orders) return null;
  const closed = p.orders === t.places || now >= Number(t.order_by);
  if (p.orders < t.minimum) {
    if (closed) return null;
    const more = t.minimum - p.orders;
    return notice(p, `shop:orders:${p.orders}`, (by) => [`${people(p.orders)} ordered your ${item}`, `${more} more by ${by(t.order_by)} and it goes ahead.`], now, "orders");
  }
  const last = t.deliver_by + t.grace;
  if (now >= Number(last)) return null;
  if (now >= Number(t.deliver_by)) {
    return notice(p, "shop:late", (by) => [`Has everyone got their ${item}?`, `Say so by ${by(last)}, or buyers get their held money back.`], now);
  }
  if (closed && now >= Number(t.deliver_by) - SOON) {
    return notice(p, "shop:soon", (by) => [`Your ${item} is due by ${by(t.deliver_by)}`, "When everyone has theirs, say they’re delivered."], now);
  }
  if (closed && now >= Math.max(Number(t.order_by), spoke) + QUIET) {
    return notice(p, `shop:quiet:${spoke}`, () => [`Buyers of your ${item} are waiting to hear`, "Post an update. A photo of the cloth is enough."], now);
  }
  if (closed) {
    return notice(p, "shop:closed", (by) => [`Orders have closed: ${p.orders} to make`, `See who to send your ${item} to. Deliver by ${by(t.deliver_by)}.`], now);
  }
  const first = t.upfront > 0n ? `You have ${dollars(t.upfront * BigInt(p.orders))} to start making them.` : "You can start making them.";
  return notice(p, "shop:ahead", () => [`Your ${item} is going ahead`, `${people(p.orders)} ordered. ${first}`], now);
}

/** What every buyer should hear about now, picked or not. */
export function forBuyers(p: Preorder, now: number): Due | null {
  const { terms: t } = p;
  if (p.status === "Paid") {
    return notice(p, "ended", () => [`${p.yes} of ${p.yes + p.no} said it came`, `The shop has been paid for the ${t.item}.`], now);
  }
  if (p.status === "Refunded") {
    return notice(p, "ended", () => [`You’re getting ${dollars(p.refund)} back`, `For the ${t.item} you ordered.`], now);
  }
  if (p.status === "Open" && p.orders >= t.minimum && now < Number(t.deliver_by)) {
    return notice(p, "ahead", (by) => [`Your ${t.item} is going ahead`, `Enough people ordered. It should arrive by ${by(t.deliver_by)}.`], now);
  }
  // Past the last day it's about money instead, and the page says what to do.
  const last = t.deliver_by + t.grace;
  if (p.status === "Open" && p.orders >= t.minimum && now < Number(last)) {
    return notice(p, "late", (by) => [`Your ${t.item} is running late`, `If the shop hasn’t said it’s delivered by ${by(last)}, you get ${dollars(t.price - t.upfront + t.bond)} back.`], now);
  }
  return null;
}

/** For the buyers who weren't picked. Someone whose parcel never came can still speak up. */
export const passedOver = (p: Preorder, now: number) =>
  notice(p, "delivered", (by) => [`Has your ${p.terms.item} come?`, `The shop says they all have. If yours hasn’t, message the shop before ${by(p.closes)}.`], now);

/** Only for the buyers who were picked and haven't answered. */
export const picked = (p: Preorder, now: number) =>
  notice(p, "picked", (by) => [`Did your ${p.terms.item} come?`, `You’ve been picked. Say yes or no by ${by(p.closes)}.`], now);

export const onItsWay = (p: Preorder, now: number) =>
  notice(p, "sent", (by) => [`Your ${p.terms.item} is on its way`, `The shop says it’s been sent.${now < Number(p.terms.deliver_by) ? ` It should arrive by ${by(p.terms.deliver_by)}.` : ""}`], now);

export const said = (p: Preorder, words: string, now: number) =>
  notice(p, `news:${Math.floor(now * 1000)}`, () => [`${p.terms.shop}: ${p.terms.item}`, words], now, "news");
