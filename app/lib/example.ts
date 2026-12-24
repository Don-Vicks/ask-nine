/** The made-up shop in every example, demo and practice run. */
export type Goods = { item: string; price: bigint; photo: "suit" | "shirt" | "dress"; /** Where the clothes are in the photo. */ at: string };
/** What it sews. Any of them can be practised with. */
export const GOODS: Goods[] = [
  { item: "Ankara two-piece", price: 500_000_000n, photo: "suit", at: "object-[50%_20%]" },
  { item: "Print shirt", price: 350_000_000n, photo: "shirt", at: "object-[50%_30%]" },
  { item: "Wax-print dress", price: 600_000_000n, photo: "dress", at: "object-[50%_25%]" },
];
export const EXAMPLE = { item: "Ankara two-piece", shop: "Palmgrove Studio, Lagos" };

/** Shops that aren't real. The first is on examples played before 23 December, testnet's included. */
export const MADE_UP = ["Northgate Goods", EXAMPLE.shop];
