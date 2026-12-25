import { checkArrived, Refused } from "@/lib/server/forms";
import { answers, buyerOnly, idOf, notTooMany, preorder, read, say, whoIs, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";

/**
 * Whether a parcel the shop sent has come, before the shop says they all have. It isn't the vote.
 * The shop sees a total of who has theirs, and by name only who's still waiting: they want to be found.
 */
export const PUT = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const arrived = checkArrived(await read(request, 1024));
  const p = await preorder(id);
  await buyerOnly(p, me);
  if (p.status !== "Open") throw new Refused(409, "The shop has said they’re delivered, so this can’t change now.");
  if (!(await shelf().sentAt(id, me))) throw new Refused(409, "The shop hasn’t sent yours yet.");
  await shelf().saveArrived(p, me, arrived);
  return say({ ok: true });
});
