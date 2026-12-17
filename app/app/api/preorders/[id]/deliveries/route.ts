import { Refused } from "@/lib/server/forms";
import { answers, idOf, preorder, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";

/**
 * Where the shop has to send everything, once orders have closed. In name
 * order, with nothing that says which place or account is whose: a shop that
 * knew could lean on the people who get picked. Orders are public as they come
 * in, so handing out addresses one by one would give it away.
 */
export const GET = answers(async (request, context: Route) => {
  const me = whoIs(request);
  const p = await preorder(await idOf(context));
  sellerOnly(p, me);
  if (p.orders < p.terms.minimum) throw new Refused(409, "You’ll get the addresses once enough people have ordered.");
  const taking = p.orders < p.terms.places && Date.now() / 1000 < Number(p.terms.order_by);
  if (taking) throw new Refused(409, "You’ll get the addresses when orders close.");
  if (p.status === "Refunded") throw new Refused(409, "Buyers got their money back, so there’s nothing to send.");
  const { buyers } = await shelf().people(p.id);
  return say([...buyers.values()].sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address)));
});
