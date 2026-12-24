import { cache } from "react";
import { dollars } from "@/lib/market";
import { market } from "@/lib/server/setup";
import { glance } from "@/lib/words";

const PATIENCE_MS = 2000;
/** Null if it isn't there in time. */
export const soon = <T,>(it: Promise<T>) =>
  Promise.race([it.catch(() => null), new Promise<null>((r) => setTimeout(r, PATIENCE_MS, null))]);

export const find = cache((id: string) => (/^[1-9]\d{0,17}$/.test(id) ? soon(market().preorder(BigInt(id))) : null));
export const say = (p: NonNullable<Awaited<ReturnType<typeof find>>>) => glance(p, Date.now() / 1000);

/** What our server knows already, to read while the page itself is still loading. */
export async function Glance({ id, children }: { id: string; children?: React.ReactNode }) {
  const p = await find(id);
  if (!p) return <h1 className="text-[32px]">One moment</h1>;
  return (
    <>
      <h1 className="text-[32px]">{p.terms.item}</h1>
      <p className="text-soft">
        {dollars(p.terms.price)}, from {p.terms.shop}
      </p>
      <p>{say(p)}</p>
      {children}
    </>
  );
}
