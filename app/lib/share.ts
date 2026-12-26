import { forReal, PRACTICE_ANSWER_SECS } from "./dates.ts";
import type { Terms } from "./market.ts";
import { isExample, stockPhoto } from "./photos.ts";

/** What a link shows when the page has no photo of its own. */
export const SHARE = [
  { url: "/share.png", width: 1200, height: 630, alt: "Ask Nine. Pay now. Most of it waits until your clothes come." },
];

/**
 * What a shared link to a preorder shows: the shop's own photo, or on one of our own examples the
 * photo its page shows. `said` is null if we couldn't find out whether the shop added one.
 */
export function picture(id: bigint, t: Pick<Terms, "item" | "shop" | "answer_secs">, said: { photo: string | null } | null) {
  if (said?.photo) return { images: [{ url: `/api/preorders/${id}/photo?${said.photo}`, alt: t.item }], example: false };
  // Nobody can add a photo to a practice one, so there's nothing to wait for.
  const known = !!said || !forReal(t);
  const stock = known && isExample(t.shop, t.answer_secs, PRACTICE_ANSWER_SECS) ? stockPhoto(t.item, 1200) : null;
  return stock ? { images: [{ url: stock, alt: `${t.item}, an example photo` }], example: true } : { images: SHARE, example: false };
}
