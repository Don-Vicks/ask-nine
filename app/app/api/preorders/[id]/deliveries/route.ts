import { after } from "next/server";
import { tapEach } from "@/lib/server/follow";
import { checkSent, Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, read, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import type { Preorder } from "@/lib/market";
import { onItsWay } from "@/lib/notices";
import { bell, shelf } from "@/lib/server/setup";

/**
 * Where the shop has to send everything, once orders have closed. In name
 * order, with nothing that says which place or account is whose: a shop that
 * knew could lean on the people who get picked. Orders are public as they come
 * in, so handing out addresses one by one would give it away: they come together,
 * once everyone has given theirs or an hour after orders close.
 */
export const GET = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const p = await preorder(await idOf(context));
  await shopSending(p, me);
  const all = await shelf().parcels(p.id);
  if (p.status === "Open") return say(all);
  // Someone who said theirs hadn't come may be one of the nine now.
  return say({ parcels: all.parcels.map((d) => ({ ...d, late: false })), here: 0 });
});

/** Ticks parcels off as sent, or takes the tick away. Each buyer sees their own. */
export const PUT = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "tick", 600);
  const { refs, sent } = checkSent(await read(request, 8192));
  const p = await preorder(id);
  await shopSending(p, me);
  if (p.status !== "Open") throw new Refused(409, "You’ve said they’re delivered, so this can’t change now.");
  const now = Date.now() / 1000;
  const buyers = await shelf().markSent(p, refs, sent, now);
  if (sent) after(() => tapEach({ shelf: shelf(), ring: bell().ring }, p, buyers, onItsWay(p, now), now));
  return say({ ok: true });
});

async function shopSending(p: Preorder, me: string) {
  sellerOnly(p, me);
  if (p.orders < p.terms.minimum) throw new Refused(409, "You’ll get the addresses once enough people have ordered.");
  if (p.status === "Refunded") throw new Refused(409, "Buyers got their money back, so there’s nothing to send.");
  const now = Date.now() / 1000;
  const opens = await shelf().opensAt(p, now);
  if (opens === null) throw new Refused(409, "You’ll get the addresses after orders close.");
  if (now < opens) {
    // The same words whoever is missing, and however many.
    const minutes = Math.ceil((opens - now) / 60);
    throw new Refused(409, `Orders have closed, and some addresses may still be on their way. You’ll get them together, within ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
}
