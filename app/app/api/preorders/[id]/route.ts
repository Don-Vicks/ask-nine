import { checkListing, PHOTO_BYTES, Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, read, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";

/** What the shop says about the item. Anyone can read it. */
export const GET = answers(async (_request, context: Route) => {
  const listing = await shelf().listing(await idOf(context));
  return say(listing && { description: listing.description, photo: !!listing.photo, sizes: listing.sizes });
});

/** The shop's own, and fixed once someone has ordered: they paid for what it said. */
export const PUT = answers(async (request, context: Route) => {
  const me = whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const { description, photo, sizes: given, email } = checkListing(await read(request, PHOTO_BYTES * 1.4 + 8192));
  const p = await preorder(id);
  sellerOnly(p, me);
  const before = await shelf().listing(id);
  const sizes = given ?? before?.sizes ?? [];
  const same = before && before.description === description && before.sizes.join() === sizes.join();
  if (photo || !same) {
    if (p.orders && before) throw new Refused(409, "People have already ordered, so this can’t change now.");
    await shelf().saveListing(p, description, sizes, photo);
  }
  if (email !== undefined) await shelf().saveSellerEmail(p, email);
  return say({ ok: true });
});
