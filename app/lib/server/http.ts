// What every route does: read the request, find out who's asking, and say no plainly.
import type { Preorder } from "../market.ts";
import { Refused } from "./forms.ts";
import { market, shelf } from "./setup.ts";

/** A route about one preorder. */
export type Route = { params: Promise<{ id: string }> };

export const say = (body: unknown) => Response.json(body, { headers: { "cache-control": "private, no-store" } });

/** Turns anything that goes wrong into an answer a person can read. */
export function answers<C>(handle: (request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C) => {
    try {
      return await handle(request, context);
    } catch (e) {
      if (e instanceof Refused) return Response.json({ error: e.message }, { status: e.status });
      // Only the kind of error. The rest of it could have someone's details in.
      console.error(`${request.method} failed: ${(e as Error)?.name}`);
      return Response.json({ error: "Something went wrong here. Try again in a minute." }, { status: 500 });
    }
  };
}

export async function idOf({ params }: Route) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) throw new Refused(404, "There’s no preorder with that number.");
  return BigInt(id);
}

/** The JSON that was sent, without reading more than `most` bytes of it. */
export async function read(request: Request, most: number): Promise<unknown> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > most) throw new Refused(413, "That’s too big.");
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new Refused(400, "That didn’t arrive properly. Try again.");
  }
}

/** Who's asking, from the token they got for their fingerprint. */
export async function whoIs(request: Request) {
  const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const address = token && (await shelf().whose(token, Date.now() / 1000));
  if (!address) throw new Refused(401, "Use your fingerprint again to carry on.");
  return address;
}

const TEN_MINUTES = 600;

/** Whole towns can share one address on a phone network, so this is generous. */
export async function notTooMany(request: Request, what: string, most = 100) {
  // Vercel sets this itself, so a visitor can't make one up.
  const from = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "here";
  if (await shelf().tooMany(what, from, most, TEN_MINUTES)) {
    throw new Refused(429, "That’s a lot at once. Try again in ten minutes.");
  }
}

/** Parts of Stellar can be a few seconds behind what someone has just done. */
async function soon<T>(look: () => Promise<T | null>) {
  for (let tries = 1; ; tries++) {
    const found = await look();
    if (found !== null || tries === 4) return found;
    await new Promise((r) => setTimeout(r, 1500));
  }
}

export async function preorder(id: bigint): Promise<Preorder> {
  const p = await soon(() => market().preorder(id));
  if (!p) throw new Refused(404, "There’s no preorder with that number.");
  return p;
}

export function sellerOnly(p: Preorder, address: string) {
  if (p.terms.seller !== address) throw new Refused(403, "Only this preorder’s shop can do that.");
}

export async function buyerOnly(p: Preorder, address: string) {
  if (!(await soon(() => market().placeOf(p.id, address)))) {
    throw new Refused(403, "Only someone who’s ordered this can do that.");
  }
}
