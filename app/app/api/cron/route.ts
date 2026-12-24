import { Refused } from "@/lib/server/forms";
import { findNew, follow } from "@/lib/server/follow";
import { answers, say } from "@/lib/server/http";
import { catchUp } from "@/lib/server/payments";
import network from "@/lib/network.json";
import { same } from "@/lib/server/secrets";
import { bell, mover, sender, shelf, site } from "@/lib/server/setup";

export const maxDuration = 300;
const WORK_SECS = 180;
const AT_ONCE = 5;

/** Morning and evening, moves on everything that's due, in case nobody has a page open. */
export const GET = answers(async (request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    throw new Refused(401, "Only for the regular check.");
  }
  const until = Date.now() / 1000 + WORK_SECS;
  // Addresses go when we said they would, whether or not anyone looks at them again.
  await shelf().store.sweep().catch((e: Error) => console.error(`Clearing what's due stopped: ${e.name}`));
  // Keep the record of payments going, so it never has a gap the network has forgotten.
  await catchUp(shelf().store, { url: network.rpc, token: network.token }).catch((e: Error) => console.error(`Reading payments stopped: ${e.name}`));
  const server = { market: await mover(), shelf: shelf(), send: sender(), ring: bell().ring, site: site(request) };
  await findNew(server, until).catch((e: Error) => console.error(`Looking for new preorders stopped: ${e.name}`));
  // A different order each time, so a long list can't leave the same ones out.
  const left = (await server.shelf.live()).sort(() => Math.random() - 0.5);
  let looked = 0;
  async function work() {
    for (let id = left.pop(); id !== undefined && Date.now() / 1000 < until; id = left.pop()) {
      await follow(server, id, until).catch((e: Error) => console.error(`Following ${id} stopped: ${e.name}`));
      looked += 1;
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return say({ looked });
});
