import { Refused } from "@/lib/server/forms";
import { answers, idOf, type Route } from "@/lib/server/http";
import { plainJpeg } from "@/lib/server/jpeg";
import { shelf } from "@/lib/server/setup";

/** The item's photo, or the one on an update (`?news=` and when it was posted). Browsers keep it, but ask each time if it's changed. */
export const GET = answers(async (request, context: Route) => {
  const id = await idOf(context);
  const at = new URL(request.url).searchParams.get("news");
  if (at !== null && !/^\d{1,15}$/.test(at)) throw new Refused(404, "There’s no photo.");
  const mark = at ?? (await shelf().listing(id))?.photo;
  if (!mark) throw new Refused(404, "There’s no photo.");
  const headers = {
    etag: `"${mark}"`,
    // Vercel can hand out its copy for half a minute before it looks again.
    "cache-control": "public, max-age=0, s-maxage=30, must-revalidate",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'",
  };
  if (request.headers.get("if-none-match")?.includes(headers.etag)) return new Response(null, { status: 304, headers });
  const kept = await (at ? shelf().newsPhoto(id, at) : shelf().photo(id));
  // Ones saved before 26 Dec 2026 could still have a second picture in them.
  const photo = kept && plainJpeg(kept);
  if (!photo) throw new Refused(404, "There’s no photo.");
  return new Response(photo, { headers: { ...headers, "content-type": "image/jpeg" } });
});
