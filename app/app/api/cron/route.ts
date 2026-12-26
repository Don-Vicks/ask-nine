import { Refused } from "@/lib/server/forms";
import { findNew, followAll, worthALook } from "@/lib/server/follow";
import { answers, say } from "@/lib/server/http";
import { catchUp, keepFollowing } from "@/lib/server/payments";
import network from "@/lib/network.json";
import { same } from "@/lib/server/secrets";
import { bell, checkFees, mover, sender, shelf, site } from "@/lib/server/setup";

export const maxDuration = 300;
const WORK_SECS = 180;
/** The most of that spent finding out which ones need it. */
const LOOK_SECS = 60;
/** After that, how long it can go on reading what shops paid in USDC. */
const READ_SECS = 40;

/**
 * Morning and evening, moves on everything that's due, in case nobody has a page open. `failed` is how
 * many preorders had a step it couldn't take, and jobs of its own that stopped. The log says which.
 */
export const GET = answers(async (request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    throw new Refused(401, "Only for the regular check.");
  }
  const until = Date.now() / 1000 + WORK_SECS;
  let failed = 0;
  const stopped = (what: string) => (e: Error) => {
    failed += 1;
    console.error(`${what} stopped: ${e.name}`);
  };
  // Addresses go when we said they would, whether or not anyone looks at them again.
  await shelf().store.sweep().catch(stopped("Clearing what's due"));
  await checkFees().catch((e: Error) => {
    failed += 1;
    console.error(`Checking the fee account stopped: ${e.message}`);
  });
  const server = { market: await mover(), shelf: shelf(), send: sender(), ring: bell().ring, site: site(request) };
  await findNew(server, until).catch(stopped("Looking for new preorders"));
  // A different order each time, so a long list can't leave the same ones out.
  const live = (await server.shelf.live()).sort(() => Math.random() - 0.5);
  const left = await worthALook(server, live, Math.min(until, Date.now() / 1000 + LOOK_SECS));
  const followed = await followAll(server, left, until);
  // Keep the records of payments going, so they never have a gap the network has forgotten.
  const { store } = server.shelf;
  await catchUp(store, { url: network.rpc, token: network.token }).catch(stopped("Reading payments"));
  const usdc = { url: network.rpc, token: network.usdc, followed: true };
  await keepFollowing(store, usdc, server.market, live, new Set([network.market, network.practice]), Date.now() / 1000 + READ_SECS).catch(stopped("Reading what shops paid"));
  return say({ looked: followed.looked, failed: failed + followed.failed });
});
