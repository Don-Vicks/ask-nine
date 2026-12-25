import { after } from "next/server";
import { tapEach } from "@/lib/server/follow";
import { checkNews, PHOTO_BYTES, Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, read, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import { said } from "@/lib/notices";
import { bell, shelf } from "@/lib/server/setup";
import { MOST_NEWS_PHOTOS, SELLER } from "@/lib/server/shelf";

/** What the shop has told its buyers so far, newest first, and how many it has sent. Anyone can read it. */
export const GET = answers(async (_request, context: Route) => {
  const id = await idOf(context);
  const [news, sent] = await Promise.all([shelf().news(id), shelf().sentCount(id)]);
  return say({ news, sent });
});

/**
 * One more update. None once buyers are being asked: the shop isn't told who was
 * picked, so it shouldn't get to talk to all of them through us while they decide.
 */
export const POST = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const { words, photo } = checkNews(await read(request, PHOTO_BYTES * 1.4 + 8192));
  const p = await preorder(id);
  sellerOnly(p, me);
  if (p.status !== "Open") throw new Refused(409, "You’ve said they’re delivered or it’s over, so there are no more updates.");
  const now = Date.now() / 1000;
  const added = await shelf().addNews(p, words, now, photo);
  if (added === "full") throw new Refused(409, "That’s as many updates as one preorder can have.");
  if (added === "photos full") throw new Refused(409, `${MOST_NEWS_PHOTOS} photos is the most for one preorder. Send this one without it.`);
  after(async () => {
    const buyers = [...(await shelf().bells(p.id)).keys()].filter((who) => who !== SELLER);
    await tapEach({ shelf: shelf(), ring: bell().ring }, p, buyers, said(p, words, now), now);
  });
  return say({ ok: true });
});
