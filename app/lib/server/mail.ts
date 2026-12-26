// The emails. Each one says what happened and what to do, if anything. None of
// them says where anyone lives, or tells a shop who was asked.
import { dollars, type Preorder } from "../market.ts";
import { askedEarly, plain } from "../notices.ts";
import { outcome, when } from "../words.ts";

export type Letter = { to: string; subject: string; text: string };
/** `once` stays the same when the same letters are tried again. */
export type Send = (letters: Letter[], once: string) => Promise<void>;

/** How many Resend takes at a time. */
export const LETTERS_PER_SEND = 100;

export function resend(key: string, from: string): Send {
  return async (letters, once) => {
    const answer = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        "idempotency-key": once,
        // One bad address shouldn't stop the rest.
        "x-batch-validation": "permissive",
      },
      body: JSON.stringify(letters.map(({ to, ...letter }) => ({ from, to: [to], ...letter }))),
      signal: AbortSignal.timeout(15_000),
    });
    if (!answer.ok) throw new Error(`The email service answered ${answer.status}`);
  };
}

/** `early` is how many days early the shop said it was delivered, or 0. */
type Write = (p: Preorder, link: string, early?: number) => Omit<Letter, "to">;

const letter =
  (write: (p: Preorder, item: string, shop: string, link: string, early: number) => [subject: string, ...lines: string[]]): Write =>
  (p, link, early = 0) => {
    const [subject, ...lines] = write(p, plain(p.terms.item), plain(p.terms.shop), link, early);
    return {
      subject,
      text: [
        ...lines,
        "Ask Nine\nWe’re still testing, so no real money is used. You got this because your email was given for this preorder. There’s no need to reply.",
      ].join("\n\n"),
    };
  };

const said = (p: Preorder) => `${p.yes} of the ${p.yes + p.no} buyers who answered said it came`;

/** Why buyers are getting their money back. */
function why(p: Preorder) {
  if (p.orders < p.terms.minimum) return "Not enough people ordered, so it didn’t go ahead.";
  if (!p.batches) return "The shop called it off, or didn’t deliver in time.";
  return `${outcome(p)}.`;
}

export const askedLetter = letter((p, item, shop, link, early) => [
  `Did your ${item} come?`,
  `You’ve been picked to say if your ${item} from ${shop} came.${early ? ` ${askedEarly(early)}` : ""} The shop is paid only if enough of the people we ask say yes.`,
  `Answer by ${when(p.closes, "UTC")} UTC:\n${link}`,
  "We don’t tell the shop who you are.",
]);

export const paidLetter = letter((p, item, shop, link) => [
  `${shop} has been paid`,
  `${said(p)}, so ${shop} has been paid for the ${item}. There’s nothing you need to do.`,
  link,
]);

export const refundedLetter = letter((p, item, _shop, link) => [
  `You’ve got ${dollars(p.refund)} back`,
  `${why(p)} Your ${dollars(p.refund)} for the ${item} is back in your account. There’s nothing you need to do.`,
  link,
]);

export const goingAheadLetter = letter((p, item, _shop, link) => [
  `The ${item} is going ahead`,
  `${p.orders} people have ordered the ${item}, so it’s going ahead.${
    p.terms.upfront ? ` You’ve got ${dollars(p.terms.upfront * BigInt(p.orders))} of it up front.` : ""
  }`,
  `When everyone’s has been delivered, say so here by ${when(p.terms.deliver_by, "UTC")} UTC:\n${link}`,
]);

export const sellerPaidLetter = letter((p, item, _shop, link) => [
  "You’ve been paid",
  `${said(p)}, so the locked ${dollars((p.terms.price - p.terms.upfront) * BigInt(p.orders))} for the ${item} is yours.`,
  link,
]);

export const sellerRefundedLetter = letter((p, item, _shop, link) => [
  `Buyers of the ${item} got their money back`,
  `${why(p)} Buyers have been given their ${p.orders < p.terms.minimum ? "" : "locked "}money back.`,
  link,
]);
