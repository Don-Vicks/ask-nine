// Works a whole preorder out again from scratch, trusting nothing the app says.
import { toHex } from "./bytes.ts";
import { fetchSignature, randomness, roundAt } from "./drand.ts";
import type { Market, Preorder } from "./market.ts";
import { drawSeed, pick, readAnswer } from "./rules.ts";

export type GroupCheck = {
  group: number;
  round: number;
  /** The random number on record is the one drand published for that round. */
  randomReal: boolean;
  /** Putting it through the rule picks the same buyers, in the same order. */
  pickSame: boolean;
  places: number[];
  /** Answers opened here, from the sealed ones on record. */
  yes: number;
  no: number;
  silent: number;
  /** What's inside every sealed answer is what was counted. Null until closed. */
  answersSame: boolean | null;
};

export async function checkGroup(
  market: Market,
  p: Preorder,
  group: number,
  before: number[],
): Promise<GroupCheck> {
  const contract = market.chain.network.market;
  const batch = await market.batch(p.id, group);
  if (!batch) throw new Error("That group isn’t on record.");
  const round = Number(batch.round);
  const random = randomness(await published(round));
  const seed = drawSeed(contract, p.id, group - 1, random);
  const again = pick(seed, p.orders, before, batch.places.length);

  let [yes, no, silent] = [0, 0, 0];
  let answersSame: boolean | null = null;
  const closes = Number(batch.closes);
  const open = Date.now() / 1000 > closes ? await published(roundAt(closes)) : null;
  if (open) {
    answersSame = true;
    // Once the contract has moved on, an answer nobody opened in time counts as none.
    const over = group < p.batches || p.status === "Paid" || p.status === "Refunded" || p.status === "Drawing";
    const letters = await Promise.all(batch.places.map((place) => market.answer(p.id, place)));
    for (const [i, place] of batch.places.entries()) {
      const letter = letters[i];
      const missed = over && letter?.came === null;
      const inside = letter && !missed && readAnswer(contract, p.id, place, open, letter);
      if (!inside) silent++;
      else if (inside.came) yes++;
      else no++;
      // Answers on record as not opened yet are still being opened.
      if (letter && letter.came !== null && letter.came !== (inside ? inside.came : null)) answersSame = false;
    }
  }
  return {
    group,
    round,
    randomReal: toHex(random) === toHex(batch.randomness),
    pickSame: `${again}` === `${batch.places}`,
    places: batch.places,
    yes,
    no,
    silent,
    answersSame,
  };
}

/** Not hearing back isn't the same as not matching. */
async function published(round: number) {
  let signature = await fetchSignature(round);
  for (let tries = 0; !signature && tries < 4; tries++) signature = await fetchSignature(round);
  if (!signature) throw new Error("The random number’s site isn’t answering. Try again.");
  return signature;
}

export async function checkAll(market: Market, p: Preorder) {
  const done: GroupCheck[] = [];
  for (let group = 1; group <= p.batches; group++) {
    done.push(await checkGroup(market, p, group, done.flatMap((d) => d.places)));
  }
  return done;
}
