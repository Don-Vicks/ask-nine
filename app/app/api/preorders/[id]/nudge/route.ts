import { after } from "next/server";
import { Refused } from "@/lib/server/forms";
import { follow } from "@/lib/server/follow";
import { answers, idOf, notTooMany, read, say, type Route } from "@/lib/server/http";
import { bell, mover, sender, shelf, site } from "@/lib/server/setup";

export const maxDuration = 300;
/** Leaves room to finish whatever's been started. */
const WORK_SECS = 180;

/**
 * Something may have changed. Nothing in the request is believed, except how
 * many orders to wait a few seconds for: this looks on
 * Stellar, and stays about a minute if the draw is coming up. Only preorders
 * with something saved here are followed.
 */
export const POST = answers(async (request, context: Route) => {
  const id = await idOf(context);
  await notTooMany(request, "nudge", 200);
  if (!(await shelf().following(id))) return say({ ok: true });
  if (await shelf().tooMany("nudge", String(id), 6, 60)) throw new Refused(429, "We’re already looking.");
  const { orders } = ((await read(request, 100).catch(() => null)) ?? {}) as { orders?: unknown };
  const until = Date.now() / 1000 + WORK_SECS;
  const server = { market: await mover(), shelf: shelf(), send: sender(), ring: bell().ring, site: site(request) };
  after(() => follow(server, id, until, { orders: typeof orders === "number" ? orders : 0 }).catch((e: Error) => console.error(`Following ${id} stopped: ${e.name}`)));
  return say({ ok: true });
});
