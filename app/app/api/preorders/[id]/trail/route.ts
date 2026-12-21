import { answers, idOf, notTooMany, preorder, say, type Route } from "@/lib/server/http";
import { trailFor } from "@/lib/server/payments";
import { market, shelf } from "@/lib/server/setup";
import network from "@/lib/network.json";

export const maxDuration = 60;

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
  // Sellers of the preorders an account ordered from: the market pays them, so the shop's
  // money can reach them that way.
  async function sellersFrom(account: string) {
    const ids = await market().orders(account).catch(() => [] as bigint[]);
    const sold = await Promise.all(ids.filter((id) => id !== p.id).map((id) => market().preorder(id)));
    return sold.flatMap((s) => (s ? [s.terms.seller] : []));
  }
  const net = { url: network.rpc, token: network.token };
  const trail = await trailFor(shelf().store, net, p, buyers, new Set([network.market, network.practice]), sellersFrom);
  return say({ ...trail, flagged: trail.flagged.map((f) => ({ ...f })) });
});
