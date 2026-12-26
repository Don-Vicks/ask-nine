// What this browser keeps while a shop fills in the form.
import type { Form } from "./form.ts";

/** Something small kept in the browser's storage. Nothing breaks if it can't be. */
export const remember = <T extends object>(key: string, where: () => Pick<Storage, "getItem" | "setItem" | "removeItem">) => ({
  read(): Partial<T> {
    try {
      return JSON.parse(where().getItem(key) ?? "{}");
    } catch {
      return {};
    }
  },
  write(part: Partial<T>) {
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
export type Remembered<T extends object> = ReturnType<typeof remember<T>>;

/**
 * `opened` is the preorder it became, by this account, if its details still have to be saved.
 * `older` if that was an earlier try, with other terms.
 */
type Kept = Partial<Form> & { opened?: string; by?: string; older?: boolean };
export const draft = remember<Kept>("ask-nine:new-preorder", () => sessionStorage);
/** So a second preorder doesn't start with typing the shop's name again. */
export const lastShop = remember<Kept>("ask-nine:last-shop", () => localStorage);
