import { after } from "next/server";
import { tapEach } from "@/lib/server/follow";
import { checkNews, Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, read, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import { said } from "@/lib/server/notices";
import { bell, shelf } from "@/lib/server/setup";
import { SELLER } from "@/lib/server/shelf";

/** What the shop has told its buyers so far, newest first. Anyone can read it. */
export const GET = answers(async (_request, context: Route) => say(await shelf().news(await idOf(context))));

/**
 * One more update. None once buyers are being asked: the shop isn't told who was
 * picked, so it shouldn't get to talk to all of them through us while they decide.
 */
export const POST = answers(async (request, context: Route) => {
  const me = whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const words = checkNews(await read(request, 8192));
  const p = await preorder(id);
  sellerOnly(p, me);
  if (p.status !== "Open") throw new Refused(409, "You’ve said they’re delivered or it’s over, so there are no more updates.");
  const now = Date.now() / 1000;
  if (!(await shelf().addNews(p, words, now))) throw new Refused(409, "That’s as many updates as one preorder can have.");
  after(async () => {
    const buyers = [...(await shelf().bells(p.id)).keys()].filter((who) => who !== SELLER);
    await tapEach({ shelf: shelf(), ring: bell().ring }, p, buyers, said(p, words, now), now);
  });
  return say({ ok: true });
});
