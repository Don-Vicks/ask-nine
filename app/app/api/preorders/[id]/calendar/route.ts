import { calendar } from "@/lib/calendar";
import { answers, idOf, preorder, type Route } from "@/lib/server/http";
import { site } from "@/lib/server/setup";

/** A calendar file with when it's due. A normal address, because iPhones won't open one made in the page. */
export const GET = answers(async (request, context: Route) => {
  const p = await preorder(await idOf(context));
  return new Response(calendar(p, `${site(request)}/p/${p.id}`, Date.now() / 1000), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `inline; filename="ask-nine-${p.id}.ics"`,
      "cache-control": "private, no-store",
    },
  });
});
