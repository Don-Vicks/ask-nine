import { answers, idOf, notTooMany, preorder, say, type Route } from "@/lib/server/http";
import { fewAtOnce, paidThrough, trailFor } from "@/lib/server/payments";
import { market, shelf } from "@/lib/server/setup";
import network from "@/lib/network.json";

export const maxDuration = 60;
/** The page waits 30 seconds for this. Looking up who's who stops here and says what it has. */
const LOOK_MS = 20_000;
/** So does reading what a shop paid in USDC. The next check carries on from there. */
const READ_MS = 15_000;
const AT_ONCE = 10;

/** Which orders came from accounts the shop's money had reached, from the site's record of payments. */
export const GET = answers(async (request, context: Route) => {
  await notTooMany(request, "trail");
  const p = await preorder(await idOf(context));
  const look = fewAtOnce(AT_ONCE, LOOK_MS);
  const buyers = new Map<string, number>();
  const places = Array.from({ length: p.orders }, (_, i) => i + 1);
  // Without these there's nothing to say. The page looks for itself instead.
  const got = await Promise.all(places.map((n) => look(() => market().place(p.id, n))));
  got.forEach((place, i) => place && buyers.set(place.buyer, places[i]));
  // It follows the money the preorder is priced in. lib/server/payments.ts says why USDC's record is a smaller one.
  const { token } = p.terms;
  const net = { url: network.rpc, token, followed: token === network.usdc, market: network.market };
  const skip = new Set([network.market, network.practice]);
  const trail = await trailFor(shelf().store, net, p, buyers, skip, paidThrough(market(), p.id, look, token), { ms: READ_MS });
  // Every place up to the last has a buyer, so a missing one is Stellar being behind.
  return say(got.includes(null) ? { ...trail, partial: true } : trail);
});
