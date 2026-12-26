// Product photos for the examples, from Unsplash (free to use under the Unsplash licence).
// Only our own examples and practice runs use them, always labelled. A real seller's preorder
// shows the seller's photo or a drawing, never someone else's picture of the product.

import { MADE_UP } from "./example.ts";

const BASE = "https://images.unsplash.com/photo-";

export const PHOTOS = {
  raincoat: "1504616267454-5460d659c9be",
  suit: "1790862303813-8fdee084284d",
  shirt: "1567898551277-e20520e859e7",
  maker: "1791511241332-a712092ecfe1",
  dress: "1760907949889-eb62b7fd9f75",
} as const;

export type Photo = keyof typeof PHOTOS;

export const photo = (name: Photo, width = 800) =>
  `${BASE}${PHOTOS[name]}?w=${width}&q=80&auto=format&fit=crop`;

/** Where to look in a photo that's mostly background, for when the product is what matters. */
const CLOSER: Partial<Record<Photo, string>> = {
  suit: "&ar=1:1&crop=focalpoint&fp-x=0.51&fp-y=0.35&fp-z=1.2",
  raincoat: "&ar=1:1&crop=focalpoint&fp-x=0.45&fp-y=0.67&fp-z=1.5",
  dress: "&ar=1:1&crop=focalpoint&fp-x=0.5&fp-y=0.43",
};

const MATCH: [RegExp, Photo][] = [
  [/jacket|coat|rain/i, "raincoat"],
  [/shirt/i, "shirt"],
  [/dress|gown/i, "dress"],
  [/two-piece|suit|ankara/i, "suit"],
];

/** A stand-in photo for an item, if one fits its name. */
export function stockPhoto(item: string, width?: number) {
  const hit = MATCH.find(([re]) => re.test(item));
  return hit ? closeUp(hit[1], width) : null;
}

/** The same photo, framed on the product. */
export const closeUp = (name: Photo, width?: number) => photo(name, width) + (CLOSER[name] ?? "");

/** Our own examples: the README's preorders, the demos and practice runs. */
export const isExample = (shop: string, answerSecs: bigint, practiceSecs: number) =>
  MADE_UP.includes(shop) || answerSecs <= BigInt(practiceSecs);
