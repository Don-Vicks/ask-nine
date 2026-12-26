import { after } from "next/server";
import { ringShop } from "@/lib/server/follow";
import { checkDelivery, Refused } from "@/lib/server/forms";
import { answers, buyerOnly, idOf, notTooMany, preorder, read, say, whoIs, type Route } from "@/lib/server/http";
import { taking } from "@/lib/market";
import { bell, shelf } from "@/lib/server/setup";

/** What this buyer gave, so they can check it, and when the shop sent theirs. */
export const GET = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const p = await preorder(await idOf(context));
  await buyerOnly(p, me);
  const [to, sent, arrived] = await Promise.all([shelf().delivery(p.id, me), shelf().sentAt(p.id, me), shelf().arrived(p.id, me)]);
  return say(to && { ...to, sent, arrived });
});

export const PUT = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const [body, listing] = [await read(request, 8192), await shelf().listing(id)];
  const to = checkDelivery(body, listing?.sizes, !!listing?.delivery);
  const p = await preorder(id);
  await buyerOnly(p, me);
  if (p.status !== "Open") throw new Refused(409, "It’s been delivered or it’s over, so this can’t change now.");
  const now = Date.now() / 1000;
  const closed = !taking(p, now);
  const before = to.size && closed ? await shelf().delivery(id, me) : null;
  if (before && before.size && before.size !== to.size) throw new Refused(409, "Orders have closed, so your size can’t change now.");
  await shelf().saveDelivery(p, me, to);
  if (closed) {
    await shelf().closedAt(p, now);
    // It may be the last one the shop's list was waiting for.
    after(() => ringShop({ shelf: shelf(), ring: bell().ring }, p, now));
  }
  return say({ ok: true });
});
