import { checkNews, Refused } from "@/lib/server/forms";
import { answers, idOf, notTooMany, preorder, read, say, sellerOnly, whoIs, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";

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
  if (!(await shelf().addNews(p, words, Date.now() / 1000))) throw new Refused(409, "That’s as many updates as one preorder can have.");
  return say({ ok: true });
});
