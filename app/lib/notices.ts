// What each notification says, and who it's for. Nothing here tells a shop who was
// picked, and a phone's maker only ever carries it sealed (see push.ts).
import { daysEarly, NEARLY_DUE } from "./early.ts";
import { dollars, type Preorder } from "./market.ts";
import { FEWEST_ANSWERS } from "./rules.ts";
import { day } from "./words.ts";

export type Notice = { title: string; body: string; url: string; /** A newer one with the same tag takes its place. */ tag: string };
/** `once` is what it's remembered by, so nobody hears the same thing twice. */
export type Due = { once: string; write: (zone?: string) => Notice };

/** Sellers choose these names, so they can't be allowed to turn into links. "No.5" and "A.B.C." can't. */
export const plain = (name: string) =>
  name.replace(/[\p{C}\s]+/gu, " ").replace(/:\/\/|\.(?=[\p{L}-])(?!\p{L}(?![\p{L}\p{N}-]))/gu, " ").trim();

/** Anything with "://", "www." at the start, or that ends like a site's name, with or without a page after it. */
const ADDRESS = /:\/\/|^\W*www[.。．｡]|[\p{L}\d-][.。．｡](xn--[\w-]+|\p{Ll}{2,}|\p{Lu}{2,})(?!\p{L})|\d+(\.\d+){3}/u;
/** A shop's own words with the web addresses left out. They're still there to read on the page. */
const withoutLinks = (words: string) =>
  words
    .replace(/\S+/g, (part) => (ADDRESS.test(part.replace(/\p{C}/gu, "")) ? "[see the page]" : part))
    // Whatever's left is a sentence with no space after it, or an address in disguise.
    .replace(/([.。．｡])(?=\p{C}|\p{L}[\p{L}\p{C}])/gu, "$1 ");

const DAY = 86_400;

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
  const item = plain(t.item);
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
      ? notice(p, "shop:more", () => [p.split ? "It’s close, so more buyers are being asked" : "Not enough answers yet, so more buyers are being asked", `Remind everyone who ordered the ${item} to look.`], now)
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
  if (closed && now >= Number(t.deliver_by) - NEARLY_DUE) {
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
  const item = plain(t.item);
  if (p.status === "Paid") {
    return notice(p, "ended", () => [`${p.yes} of ${p.yes + p.no} said it came`, `The shop has been paid for the ${item}.`], now);
  }
  if (p.status === "Refunded") {
    return notice(p, "ended", () => [`You’re getting ${dollars(p.refund)} back`, `For the ${item} you ordered.`], now);
  }
  if (p.status === "Open" && p.orders >= t.minimum && now < Number(t.deliver_by)) {
    return notice(p, "ahead", (by) => [`Your ${item} is going ahead`, `Enough people ordered. It should arrive by ${by(t.deliver_by)}.`], now);
  }
  // Past the last day it's about money instead, and the page says what to do.
  const last = t.deliver_by + t.grace;
  if (p.status === "Open" && p.orders >= t.minimum && now < Number(last)) {
    return notice(p, "late", (by) => [`Your ${item} is running late`, `If the shop hasn’t said it’s delivered by ${by(last)}, you get ${dollars(t.price - t.upfront + t.bond)} back.`], now);
  }
  return null;
}

/** For the buyers who weren't picked. It mustn't read like the question itself, or they'll think they've answered. */
export const passedOver = (p: Preorder, now: number, early = daysEarly(p)) =>
  notice(p, "delivered", (by) => [`The shop says every ${plain(p.terms.item)} has come`, `${early ? `That’s ${early} days early. ` : ""}You weren’t picked to answer this time. If yours hasn’t come, message the shop before ${by(p.closes)}.`], now);

/** For a buyer who's asked days before they expected it. The email and the screen say the same. */
export const askedEarly = (days: number) => `The shop says it’s delivered, ${days} days early. If yours hasn’t come, say no.`;

/** Only for the buyers who were picked and haven't answered. */
export const picked = (p: Preorder, now: number, early = daysEarly(p)) =>
  notice(
    p,
    "picked",
    (by) => [
      `Did your ${plain(p.terms.item)} come?`,
      `You’ve been picked. ${early ? `${askedEarly(early)} Answer` : "Say yes or no"} by ${by(p.closes)}.`,
    ],
    now,
  );

export const onItsWay = (p: Preorder, now: number) =>
  notice(p, "sent", (by) => [`Your ${plain(p.terms.item)} is on its way`, `The shop says it’s been sent.${now < Number(p.terms.deliver_by) ? ` It should arrive by ${by(p.terms.deliver_by)}.` : ""}`], now);

/** The shop's own words, so it says so first: a shop can call itself anything, even Ask Nine. */
export const said = (p: Preorder, words: string, now: number) =>
  notice(p, `news:${Math.floor(now * 1000)}`, () => [`Update from the shop: ${plain(p.terms.shop)}`, `${plain(p.terms.item)}: ${withoutLinks(words)}`], now, "news");
