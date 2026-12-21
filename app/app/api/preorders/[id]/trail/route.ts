import { answers, idOf, notTooMany, preorder, say, type Route } from "@/lib/server/http";
import { trailFor } from "@/lib/server/payments";
import { market, shelf } from "@/lib/server/setup";
import network from "@/lib/network.json";

export const maxDuration = 60;
/** An account with more orders than this is followed through its newest ones only. */
const MOST_ORDERS = 400;

/** Whether the shop's own money paid for any orders, from the site's record of payments. */
export const GET = answers(async (request, context: Route) => {
  await notTooMany(request, "trail", 30);
  const p = await preorder(await idOf(context));
  const buyers = new Map<string, number>();
  for (let n = 1; n <= p.orders; n += 10) {
    const got = await Promise.all(
      Array.from({ length: Math.min(10, p.orders - n + 1) }, (_, i) => market().place(p.id, n + i)),
    );
    got.forEach((place, i) => place && buyers.set(place.buyer, n + i));
  }
  // Sellers of the preorders an account ordered from, where the market paid the seller (the
  // preorder went ahead), so the shop's money can reach them that way. Every order, 20 at a time.
  async function sellersFrom(account: string) {
    const ids: bigint[] = [];
    for (let skip = 0; skip < MOST_ORDERS; skip += 20) {
      const page = await market().orders(account, skip).catch(() => [] as bigint[]);
      ids.push(...page);
      if (page.length < 20) break;
    }
    const sold = await Promise.all(ids.filter((id) => id !== p.id).map((id) => market().preorder(id).catch(() => null)));
    return sold.flatMap((s) => (s && s.orders >= s.terms.minimum ? [s.terms.seller] : []));
  }
  const net = { url: network.rpc, token: network.token };
  const trail = await trailFor(shelf().store, net, p, buyers, new Set([network.market, network.practice]), sellersFrom);
  return say({ ...trail, flagged: trail.flagged.map((f) => ({ ...f })) });
});
