// What happens to a shop's bond when a preorder ends without the shop being paid.
import { dollars, type Preorder } from "../../lib/market.ts";

/**
 * Whether each buyer gets the bond for their place. Only if it went ahead and the shop let them down:
 * not when too few ordered, and not when the random number for the draw never came. Before it has
 * ended, this is what happens if the shop calls it off or runs out of time.
 */
export const shared = ({ terms: t, orders, status, refund }: Preorder) =>
  t.bond > 0n && orders >= t.minimum && (status === "Refunded" ? refund > t.price - t.upfront : true);

/** What the contract sends back to the shop, in the same step that ends it: the bond for every place it isn't sharing out. */
export const bondBack = (p: Preorder) => p.terms.bond * BigInt(p.terms.places - (shared(p) ? p.orders : 0));

/** That, in words. Nothing if none of it comes back. */
export function bondLine(p: Preorder) {
  const back = bondBack(p);
  if (!back) return "";
  const comes = `${p.status === "Refunded" ? "came" : "comes"} back to you.`;
  return shared(p)
    ? `The other ${dollars(back)} of your bond, for places nobody took, ${comes}`
    : `Your whole ${dollars(back)} bond ${comes}`;
}
