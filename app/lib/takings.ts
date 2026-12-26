// What a shop's preorders in one kind of money add up to: what it has, what's still held, and its bond.
import type { Preorder } from "./market.ts";

export type Takings = { yours: bigint; held: bigint; bond: bigint };

export function takings(preorders: Preorder[]): Takings {
  const sum = { yours: 0n, held: 0n, bond: 0n };
  for (const { status, orders, terms: t } of preorders) {
    const n = BigInt(orders);
    const ahead = orders >= t.minimum;
    const over = status === "Paid" || status === "Refunded";
    if (ahead) sum.yours += t.upfront * n;
    if (status === "Paid") sum.yours += (t.price - t.upfront) * n;
    // Until enough people order, all of it is held.
    if (!over) sum.held += (ahead ? t.price - t.upfront : t.price) * n;
    if (!over) sum.bond += t.bond * BigInt(t.places);
  }
  return sum;
}
