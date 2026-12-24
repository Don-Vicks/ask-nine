// Made-up orders for a practice shop, so anyone can see what a shop works with
// without 20 people ordering first. None of this is saved, or leaves the browser.
import type { Parcel } from "./shop.ts";

export const PRETEND_SIZES = ["S", "M", "L", "XL"];
const NAMES = ["Ada", "Bola", "Chidi", "Dayo", "Efe", "Femi", "Gozie", "Halima", "Ife", "Jide", "Kemi", "Lara", "Musa", "Ngozi", "Ola", "Peju", "Sade", "Tobi", "Uche", "Zainab"];
const STREETS = ["Sample Street", "Practice Road", "Example Close"];
/** More M and L than S and XL, like a real batch. */
const SPREAD = [1, 2, 0, 1, 2, 1, 3, 2, 1, 0];

export function pretendParcels(orders: number): Parcel[] {
  return Array.from({ length: orders }, (_, i) => {
    const round = Math.floor(i / NAMES.length);
    return {
      name: `${NAMES[i % NAMES.length]} Sample${round ? ` ${round + 1}` : ""}`,
      address: `${i + 1} ${STREETS[i % STREETS.length]}, Lagos, Nigeria`,
      size: PRETEND_SIZES[SPREAD[i % SPREAD.length]],
      ref: `pretend-${i}`,
      sent: null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
