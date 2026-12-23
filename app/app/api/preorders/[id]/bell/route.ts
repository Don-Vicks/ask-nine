import { Refused } from "@/lib/server/forms";
import { answers, buyerOnly, idOf, notTooMany, preorder, read, say, whoIs, type Route } from "@/lib/server/http";
import { checkBell } from "@/lib/server/push";
import { shelf } from "@/lib/server/setup";

/** Where to send a notification if this buyer's picked. The shop never sees this. */
export const PUT = answers(async (request, context: Route) => {
  const me = whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const endpoint = checkBell(await read(request, 4096));
  const p = await preorder(id);
  await buyerOnly(p, me);
  if (p.status === "Paid" || p.status === "Refunded") throw new Refused(409, "This one’s over.");
  await shelf().saveBell(p, me, endpoint);
  return say({ ok: true });
});
