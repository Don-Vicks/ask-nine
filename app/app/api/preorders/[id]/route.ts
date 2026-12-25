import { checkListing, PHOTO_BYTES, Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, read, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";
import type { Listing } from "@/lib/shop";

/** What the shop says about the item. Anyone can read it. */
export const GET = answers(async (_request, context: Route) => {
  const listing = await shelf().listing(await idOf(context));
  return say(listing && { ...listing, photo: !!listing.photo });
});

/** The shop's own, and fixed once someone has ordered: they paid for what it said. How to reach the shop can still change. */
export const PUT = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const { photo, email, ...said } = checkListing(await read(request, PHOTO_BYTES * 1.4 + 8192));
  const p = await preorder(id);
  sellerOnly(p, me);
  if (p.status === "Paid" || p.status === "Refunded") throw new Refused(409, "This one has finished, so nothing about it can change.");
  const before = await shelf().listing(id);
  const { description } = said;
  const sizes = said.sizes ?? before?.sizes ?? [];
  const contact = said.contact ?? before?.contact ?? "";
  const guide = said.guide ?? before?.guide ?? "";
  const delivery = said.delivery ?? before?.delivery ?? null;
  const promised = (l: Omit<Listing, "photo" | "contact">) => JSON.stringify([l.description, l.sizes, l.guide, l.delivery?.included, l.delivery?.note]);
  const same = before && promised(before) === promised({ description, sizes, guide, delivery });
  if ((photo || !same) && p.orders && before) throw new Refused(409, "People have already ordered, so this can’t change now.");
  // If it said nothing before, it can still say what it's making, but not add a cost.
  if (p.orders && !before && delivery && !delivery.included) throw new Refused(409, "People have already ordered, so you can’t ask them to pay for delivery now.");
  if (photo || !same || contact !== before.contact) await shelf().saveListing(p, { description, sizes, contact, guide, delivery }, photo);
  if (email !== undefined) await shelf().saveSellerEmail(p, email);
  return say({ ok: true });
});
