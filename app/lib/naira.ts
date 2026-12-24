// What dollars come to in naira. Prices are fixed in dollars on Stellar, so this is only
// ever a guide: one published rate, with its date, and never a price anyone is held to.
import { DOLLAR } from "./market.ts";

export const RATE = {
  naira: 1397.46,
  on: "24 Dec 2026",
  /** The weighted average for the day. */
  from: "Central Bank of Nigeria",
  link: "https://www.cbn.gov.ng/rates/ExchRateByCurrency.html",
};

/** "₦45,000", to the nearest hundred. Always say "about" in front of it. */
export function naira(dollars: bigint) {
  const exact = (Number(dollars) / Number(DOLLAR)) * RATE.naira;
  return `₦${(exact < 1000 ? Math.round(exact) : Math.round(exact / 100) * 100).toLocaleString("en-NG")}`;
}

/** What a price in naira is in dollars, to the cent. */
export const fromNaira = (typed: number) => (BigInt(Math.round((typed / RATE.naira) * 100)) * DOLLAR) / 100n;
