// What the form starts with when a shop sells something again.
import { inUsdc, market } from "@/lib/live";
import { saved } from "@/lib/saved";
import { getListing } from "@/lib/shop";
import { copyOf, type Form } from "./form";

/** What to start from when a shop sells something again. Only its own, and nothing about dates it can't still keep to. */
export async function lastTime(id: string): Promise<{ part: Partial<Form>; /** False if we couldn't read its details. */ whole: boolean }> {
  const p = await market().preorder(BigInt(id));
  if (!p || p.terms.seller !== saved().me?.address) return { part: {}, whole: true };
  let whole = true;
  const said = await getListing(p.id).catch(() => {
    whole = false;
    return null;
  });
  return { part: copyOf(p, said, inUsdc(p)), whole };
}
