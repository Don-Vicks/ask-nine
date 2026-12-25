import { alreadyKnows } from "@/lib/server/follow";
import { Refused } from "@/lib/server/forms";
import { answers, buyerOnly, idOf, notTooMany, preorder, read, say, whoIs, type Route } from "@/lib/server/http";
import { checkBell } from "@/lib/server/push";
import { shelf } from "@/lib/server/setup";
import { SELLER } from "@/lib/server/shelf";

/** Where to send notifications about this preorder: to its shop, or to one buyer. The shop never sees a buyer's. */
export const PUT = answers(async (request, context: Route) => {
  const me = await whoIs(request);
  const id = await idOf(context);
  await notTooMany(request, "save");
  const to = checkBell(await read(request, 4096));
  const p = await preorder(id);
  const who = p.terms.seller === me ? SELLER : me;
  if (who !== SELLER) await buyerOnly(p, me);
  if (p.status === "Paid" || p.status === "Refunded") throw new Refused(409, "This one’s over.");
  await alreadyKnows(shelf(), p, who, Date.now() / 1000);
  await shelf().saveBell(p, who, to);
  return say({ ok: true });
});
