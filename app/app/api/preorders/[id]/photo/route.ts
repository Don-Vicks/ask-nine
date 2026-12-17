import { Refused } from "@/lib/server/forms";
import { answers, idOf, type Route } from "@/lib/server/http";
import { shelf } from "@/lib/server/setup";

/** The item's photo. Browsers keep it, but ask each time if it's changed. */
export const GET = answers(async (request, context: Route) => {
  const id = await idOf(context);
  const mark = (await shelf().listing(id))?.photo;
  if (!mark) throw new Refused(404, "There’s no photo.");
  const headers = {
    etag: `"${mark}"`,
    // Vercel can hand out its copy for half a minute before it looks again.
    "cache-control": "public, max-age=0, s-maxage=30, must-revalidate",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'",
  };
  if (request.headers.get("if-none-match")?.includes(headers.etag)) return new Response(null, { status: 304, headers });
  const photo = await shelf().photo(id);
  if (!photo) throw new Refused(404, "There’s no photo.");
  return new Response(photo, { headers: { ...headers, "content-type": "image/jpeg" } });
});
