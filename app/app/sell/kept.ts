// What the form starts with: what they'd typed, their shop's name, or their last preorder.
import { market } from "@/lib/live";
import { saved } from "@/lib/saved";
import { getListing } from "@/lib/shop";
import { copyOf, type Form } from "./form";

/**
 * `opened` is the preorder it became, by this account, if its details still have to be saved.
 * `older` if that was an earlier try, with other terms.
 */
type Kept = Partial<Form> & { opened?: string; by?: string; older?: boolean };
const remember = (key: string, where: () => Storage) => ({
  read(): Kept {
    try {
      return JSON.parse(where().getItem(key) ?? "{}");
    } catch {
      return {};
    }
  },
  write(part: Kept) {
    try {
      where().setItem(key, JSON.stringify(part));
    } catch {
      // A private window may refuse. It's still on the screen.
    }
  },
  clear() {
    try {
      where().removeItem(key);
    } catch {
      // Nothing was kept.
    }
  },
});
export const draft = remember("ask-nine:new-preorder", () => sessionStorage);
/** So a second preorder doesn't start with typing the shop's name again. */
export const lastShop = remember("ask-nine:last-shop", () => localStorage);

/** What to start from when a shop sells something again. Only its own, and nothing about dates it can't still keep to. */
export async function lastTime(id: string): Promise<{ part: Partial<Form>; /** False if we couldn't read its details. */ whole: boolean }> {
  const p = await market().preorder(BigInt(id));
  if (!p || p.terms.seller !== saved().me?.address) return { part: {}, whole: true };
  let whole = true;
  const said = await getListing(p.id).catch(() => {
    whole = false;
    return null;
  });
  return { part: copyOf(p, said), whole };
}
