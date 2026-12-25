import { StrKey } from "@stellar/stellar-sdk";
import { fromHex } from "@/lib/bytes";
import { Refused } from "@/lib/server/forms";
import { answers, notTooMany, read, say, whoIs } from "@/lib/server/http";
import { PROOF_SECS, proofOf } from "@/lib/server/proof";
import { market, origins, shelf } from "@/lib/server/setup";
import { signedHere } from "@/lib/server/webauthn";

const hex = (value: unknown, most: number) => {
  if (typeof value !== "string" || value.length > most * 2 || !/^([\da-f]{2})+$/.test(value)) {
    throw new Refused(400, "That didn’t arrive properly. Try again.");
  }
  return fromHex(value);
};

/** Swaps a fingerprint for a token that's good for a month. */
export const POST = answers(async (request) => {
  const { secrets } = shelf();
  await notTooMany(request, "session", 60);
  const body = ((await read(request, 8192)) ?? {}) as Record<string, unknown>;
  const { address, at } = body;
  if (typeof address !== "string" || !StrKey.isValidContract(address) || !Number.isSafeInteger(at)) {
    throw new Refused(400, "That didn’t arrive properly. Try again.");
  }
  const signed = {
    authenticator_data: hex(body.authenticator_data, 1024),
    client_data: hex(body.client_data, 2048),
    signature: hex(body.signature, 64),
  };
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - (at as number)) > PROOF_SECS) {
    throw new Refused(401, "That took too long, or your phone’s clock is wrong. Try again.");
  }
  // Anyone can put up a contract that says it has any key. This one says no if
  // the account isn't running our code.
  const key = await market()
    .chain.accountKey(address)
    .catch((e) => {
      if (e instanceof Error && "isAxiosError" in e) throw e;
      return null;
    });
  if (!key || !signedHere(key, proofOf(address, at as number), signed, origins(request))) {
    throw new Refused(401, "That fingerprint doesn’t open this account.");
  }
  // Only once it's been checked, or a stranger could use up somebody else's.
  const used = await shelf().useProof(address, at as number);
  if (used === "used") throw new Refused(401, "That fingerprint has been used already. Use your fingerprint again to sign in.");
  if (used === "signed out") {
    throw new Refused(401, "You’ve signed out since then. Use your fingerprint again to sign in. If it keeps saying this, check your phone’s clock.");
  }
  return say(secrets.session(address, now));
});

/** Signs this account out everywhere, so a copy of its token stops working too. */
export const DELETE = answers(async (request) => {
  // Taken first, so signing in again while this looks them up isn't undone.
  const now = Date.now() / 1000;
  await shelf().signOut(await whoIs(request), now);
  return say({ ok: true });
});
