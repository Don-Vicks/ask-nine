// The form's rules: what it starts with, what can be wrong with it, and the terms it turns into.
// Nothing here draws anything or asks Stellar, so it can be tested.
import type { DeliversDraft } from "../../components/choice.tsx";
import { text } from "../../lib/bytes.ts";
import type { Network } from "../../lib/chain.ts";
import { contactProblem, readContact } from "../../lib/contact.ts";
import { dates, PRACTICE_ANSWER_SECS } from "../../lib/dates.ts";
import { EXAMPLE } from "../../lib/example.ts";
import { DOLLAR, type Preorder, type Terms } from "../../lib/market.ts";
import { fromNaira, naira } from "../../lib/naira.ts";
import type { Listing } from "../../lib/shop.ts";
import { readSizes, sizesProblem } from "../../lib/sizes.ts";

export const EMPTY = {
  item: "",
  shop: "",
  photo: "",
  currency: "₦" as "₦" | "$",
  price: "",
  /** Which test money buyers pay in: our practice dollars, or Circle's test USDC. */
  paidIn: "practice" as "practice" | "usdc",
  /** 40, because with only 20 orders an honest shop often goes unpaid. See chance.ts. */
  places: "40",
  orderDays: "14",
  sizes: "",
  guide: "",
  delivers: { included: null, note: "" } as DeliversDraft,
  description: "",
  contact: "",
  share: "30",
  bonded: "" as "" | "yes" | "no",
  deliverDays: "42",
  /** 30, for the same reason: it can go ahead with this many and no more. */
  minimum: "30",
  answerDays: "3",
  email: "",
  /** The preorder this one started as a copy of. */
  again: "",
};
export type Form = typeof EMPTY;
export const PRACTICE: Form = { ...EMPTY, ...EXAMPLE, currency: "$", price: "50", places: "20", minimum: "20", bonded: "yes" };
/** What can be wrong, in the order it's on the screen. Each is the id of the thing to fix. */
export const ASKED = [
  "item", "shop", "photo", "price", "places", "orderDays", "sizes", "delivers", "deliversNote", "contact",
  "share", "bonded", "deliverDays", "minimum", "answerDays", "email",
] as const;
export type Asked = (typeof ASKED)[number];
/** The ones they've been to and left, so it's fair to say what's wrong with them. */
export type Left = Partial<Record<Asked, boolean>>;
export type Field = Exclude<Asked, "photo" | "sizes" | "delivers" | "deliversNote" | "contact" | "bonded">;

const CENT = DOLLAR / 100n;
export const DAY = 86_400;

/** What buyers will be charged, in whole cents. Nothing if it isn't a number. */
export function priceOf({ currency, price }: Form) {
  // Only the sign of the one they've chosen: "$45,000" can't be taken for naira.
  const plain = price.trim().replace(currency === "₦" ? /^(₦|NGN|N)/i : /^\$/, "").replace(/\s/g, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(plain)) return 0n;
  const typed = Number(plain.replaceAll(",", ""));
  return currency === "₦" ? fromNaira(typed) : BigInt(Math.round(typed * 100)) * CENT;
}

/** Zero while it isn't a whole number, so half-typed ones can still be shown. */
const count = (typed: string) => (/^\d{1,6}$/.test(typed) ? BigInt(typed) : 0n);

/**
 * What changes when they leave "How many": the minimum can't be more than that. Not while
 * they type, or it would drop to 20 on the way to 200.
 */
export const leftPlaces = ({ places, minimum }: Form): Partial<Form> =>
  count(places) >= 20n && count(places) < count(minimum) ? { minimum: places } : {};

/**
 * What's wrong with each thing they typed. `details` if there's somewhere to keep a photo and the rest,
 * so a shop is asked for them. `deliversNote` is what's wrong with the note about delivery.
 */
export function check(form: Form, details: boolean, deliversNote?: string): Partial<Record<Asked, string>> {
  const whole = (k: Field, from: number, to: number) =>
    /^\d+$/.test(form[k]) && Number(form[k]) >= from && Number(form[k]) <= to;
  const wrong: Partial<Record<Asked, string>> = {};
  // The contract counts bytes, and some letters take more than one.
  for (const k of ["item", "shop"] as const) {
    if (text(form[k].trim()).length > 64) wrong[k] = "That’s a bit long. Shorten it.";
  }
  if (!form.item.trim()) wrong.item = "Say what it is.";
  if (!form.shop.trim()) wrong.shop = "Say who’s selling it.";
  const price = priceOf(form);
  const most = 10_000n * DOLLAR;
  if (!form.price.trim()) wrong.price = "Say the price.";
  else if (!price && !/^0+(\.0+)?$/.test(form.price.trim())) wrong.price = form.currency === "₦" ? "Use numbers, like 45,000." : "Use numbers, like 49.99.";
  else if (price < DOLLAR || price > most)
    wrong.price = form.currency === "₦" ? `From about ${naira(DOLLAR)} to ${naira(most)}, which is $1 to $10,000.` : "From $1 to $10,000.";
  if (!whole("places", 20, 200)) wrong.places = "From 20 to 200.";
  else if (!whole("minimum", 20, Number(form.places)))
    wrong.minimum = form.places === "20" ? "It has to be 20." : `From 20 to ${form.places}.`;
  if (!whole("share", 0, 49)) wrong.share = "From 0 to 49%, so most of it is held.";
  else if (form.bonded === "yes" && (price * BigInt(form.share) * count(form.places)) / 100n > most)
    wrong.share = "With a bond, the up-front part for every place can be $10,000 at most for now. Lower it, or choose no bond.";
  if (Number(form.share) > 0 && !form.bonded) wrong.bonded = "Choose one.";
  // The contract stops at 90 days, by its own clock. This leaves room for a fast one.
  if (!whole("orderDays", 1, 89)) wrong.orderDays = "From 1 to 89 days.";
  else {
    const close = Number(form.orderDays);
    if (!whole("deliverDays", close + 1, close + 180))
      wrong.deliverDays = `Count from today: ${close + 1} to ${close + 180} days.`;
  }
  if (details) {
    if (!form.photo) wrong.photo = "Add a photo, so buyers can see it.";
    wrong.sizes = sizesProblem(readSizes(form.sizes));
    if (form.delivers.included === null) wrong.delivers = "Say who pays for delivery.";
    wrong.deliversNote = deliversNote;
    const contact = readContact(form.contact);
    if (!contact) wrong.contact = "Add one, so buyers can reach you.";
    else if (contactProblem(contact)) wrong.contact = contactProblem(contact);
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) wrong.email = "Check the email address.";
  }
  if (!whole("answerDays", 1, 7)) wrong.answerDays = "From 1 to 7 days.";
  return wrong;
}

/** What it opens with, once nothing is wrong. Until then it fills in what buyers would see. */
export function termsOf(form: Form, practice: boolean) {
  const price = priceOf(form);
  const upfront = ((price / CENT) * count(form.share) / 100n) * CENT;
  return {
    item: form.item.trim(),
    shop: form.shop.trim(),
    price,
    upfront,
    bond: form.bonded === "yes" ? upfront : 0n,
    places: Number(form.places),
    minimum: Number(form.minimum),
    ...dates(
      Number(count(form.orderDays)) || 1,
      Number(count(form.deliverDays)) || 2,
      practice ? PRACTICE_ANSWER_SECS : Number(count(form.answerDays)) * DAY,
    ),
  };
}

export type NewTerms = ReturnType<typeof termsOf>;

/** The money it opens in. Practice money where there's no USDC to choose, whatever an old draft says. */
export const tokenOf = ({ paidIn }: Pick<Form, "paidIn">, practice: boolean, { token, usdc }: Pick<Network, "token" | "usdc">) =>
  (!practice && paidIn === "usdc" && usdc) || token;

/** The dates move a little between one try and the next, so they only have to be close. */
export function sameDeal(a: Terms, b: Terms) {
  const close = (one: bigint, two: bigint) => Math.abs(Number(one - two)) < 3600;
  return (
    a.item === b.item &&
    a.shop === b.shop &&
    a.token === b.token &&
    a.price === b.price &&
    a.places === b.places &&
    a.bond === b.bond &&
    a.upfront === b.upfront &&
    a.minimum === b.minimum &&
    a.answer_secs === b.answer_secs &&
    close(a.order_by, b.order_by) &&
    close(a.deliver_by, b.deliver_by)
  );
}

/** What a new one starts with when it's a copy of `p`. `said` is what our server has about it. `usdc` if it was paid in that. */
export function copyOf({ id, terms: t }: Preorder, said: Listing | null, usdc: boolean): Partial<Form> {
  return {
    again: String(id),
    item: t.item,
    shop: t.shop,
    currency: "$",
    price: (Number(t.price) / Number(DOLLAR)).toFixed(2).replace(".00", ""),
    paidIn: usdc ? "usdc" : "practice",
    places: String(t.places),
    minimum: String(t.minimum),
    deliverDays: String(Number(EMPTY.orderDays) + Math.round(Number(t.deliver_by - t.order_by) / DAY)),
    share: String(Math.round((Number(t.upfront) / Number(t.price)) * 100)),
    bonded: t.bond > 0n ? "yes" : "no",
    ...(said && {
      sizes: said.sizes.join(", "),
      guide: said.guide,
      description: said.description,
      contact: said.contact,
      ...(said.delivery && { delivers: said.delivery }),
    }),
  };
}
