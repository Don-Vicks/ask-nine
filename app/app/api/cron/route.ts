import { Refused } from "@/lib/server/forms";
import { findNew, followAll, worthALook } from "@/lib/server/follow";
import { answers, say } from "@/lib/server/http";
import { catchUp, keepFollowing } from "@/lib/server/payments";
import network from "@/lib/network.json";
import { same } from "@/lib/server/secrets";
import { bell, mover, sender, shelf, site } from "@/lib/server/setup";

export const maxDuration = 300;
const WORK_SECS = 180;
/** The most of that spent finding out which ones need it. */
const LOOK_SECS = 60;
/** After that, how long it can go on reading what shops paid in USDC. */
const READ_SECS = 40;

/** Morning and evening, moves on everything that's due, in case nobody has a page open. */
export const GET = answers(async (request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    throw new Refused(401, "Only for the regular check.");
  }
  const until = Date.now() / 1000 + WORK_SECS;
  // Addresses go when we said they would, whether or not anyone looks at them again.
  await shelf().store.sweep().catch((e: Error) => console.error(`Clearing what's due stopped: ${e.name}`));
  const server = { market: await mover(), shelf: shelf(), send: sender(), ring: bell().ring, site: site(request) };
  await findNew(server, until).catch((e: Error) => console.error(`Looking for new preorders stopped: ${e.name}`));
  // A different order each time, so a long list can't leave the same ones out.
  const live = (await server.shelf.live()).sort(() => Math.random() - 0.5);
  const left = await worthALook(server, live, Math.min(until, Date.now() / 1000 + LOOK_SECS));
  const looked = await followAll(server, left, until);
  // Keep the records of payments going, so they never have a gap the network has forgotten.
  const { store } = server.shelf;
  await catchUp(store, { url: network.rpc, token: network.token }).catch((e: Error) => console.error(`Reading payments stopped: ${e.name}`));
  const usdc = { url: network.rpc, token: network.usdc, followed: true };
  await keepFollowing(store, usdc, server.market, live, new Set([network.market, network.practice]), Date.now() / 1000 + READ_SECS);
  return say({ looked });
});
