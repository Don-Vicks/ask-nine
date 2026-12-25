import { Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, say, type Route } from "@/lib/server/http";
import { fewAtOnce, sellersFrom, trailFor } from "@/lib/server/payments";
import { market, shelf } from "@/lib/server/setup";
import network from "@/lib/network.json";

export const maxDuration = 60;
/** The page waits 30 seconds for this. Looking up who's who stops here and says what it has; reading new payments isn't limited. */
const LOOK_MS = 20_000;
const AT_ONCE = 10;

/** Whether the shop's own money paid for any orders, from the site's record of payments. */
export const GET = answers(async (request, context: Route) => {
  await notTooMany(request, "trail");
  const p = await preorder(await idOf(context));
  if (p.terms.token !== network.token) throw new Refused(404, "We only follow payments in our own practice dollar.");
  const look = fewAtOnce(AT_ONCE, LOOK_MS);
  const buyers = new Map<string, number>();
  const places = Array.from({ length: p.orders }, (_, i) => i + 1);
  // Without these there's nothing to say. The page looks for itself instead.
  const got = await Promise.all(places.map((n) => look(() => market().place(p.id, n))));
  got.forEach((place, i) => place && buyers.set(place.buyer, places[i]));
  const net = { url: network.rpc, token: network.token };
  const skip = new Set([network.market, network.practice]);
  const trail = await trailFor(shelf().store, net, p, buyers, skip, sellersFrom(market(), p.id, look));
  // Every place up to the last has a buyer, so a missing one is Stellar being behind.
  return say(got.includes(null) ? { ...trail, partial: true } : trail);
});
