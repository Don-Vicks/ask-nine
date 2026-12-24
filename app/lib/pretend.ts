// Made-up orders for a practice shop, so anyone can see what a shop works with
// without 20 people ordering first. None of it leaves the browser.
import type { Parcel } from "./shop.ts";

export const PRETEND_SIZES = ["S", "M", "L", "XL"];
const NAMES = ["Ada", "Bola", "Chidi", "Dayo", "Efe", "Femi", "Gozie", "Halima", "Ife", "Jide", "Kemi", "Lara", "Musa", "Ngozi", "Ola", "Peju", "Sade", "Tobi", "Uche", "Zainab"];
const STREETS = ["Sample Street", "Practice Road", "Example Close"];
/** More M and L than S and XL, like a real batch. */
const SPREAD = [1, 2, 0, 1, 2, 1, 3, 2, 1, 0];

/** The person trying it out, when they're one of the buyers. */
export const YOU = "you";

export function pretendParcels(orders: number, you: boolean, sent: Record<string, number> = {}, size?: string): Parcel[] {
  return Array.from({ length: orders }, (_, i) => {
    const round = Math.floor(i / NAMES.length);
    return {
      name: `${NAMES[i % NAMES.length]} Sample${round ? ` ${round + 1}` : ""}`,
      address: `${i + 1} ${STREETS[i % STREETS.length]}, Lagos, Nigeria`,
      size: PRETEND_SIZES[SPREAD[i % SPREAD.length]],
      ref: `pretend-${i}`,
    };
  })
    .map((d, i) => (you && i === 0 ? { ...d, name: "You", ref: YOU, size: size ?? d.size } : d))
    .map((d) => ({ ...d, sent: sent[d.ref] ?? null, late: false }))
    .sort((a, b) => Number(b.ref === YOU) - Number(a.ref === YOU) || a.name.localeCompare(b.name));
}
