import { checkDelivery, Refused } from "@/lib/server/forms";
import { answers, buyerOnly, idOf, notTooMany, preorder, read, say, whoIs, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";

/** What this buyer gave, so they can check it. */
export const GET = answers(async (request, context: Route) => {
  const me = whoIs(request);
  const p = await preorder(await idOf(context));
  await buyerOnly(p, me);
  return say(await shelf().delivery(p.id, me));
});

export const PUT = answers(async (request, context: Route) => {
  const me = whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const to = checkDelivery(await read(request, 8192));
  const p = await preorder(id);
  await buyerOnly(p, me);
  if (p.status !== "Open") throw new Refused(409, "It’s been delivered or it’s over, so this can’t change now.");
  await shelf().saveDelivery(p, me, to);
  return say({ ok: true });
});
