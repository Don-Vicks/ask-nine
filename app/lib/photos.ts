// Product photos for the examples, from Unsplash (free to use under the Unsplash licence).
// A seller's own photo always comes first; these only fill in when there isn't one.

const BASE = "https://images.unsplash.com/photo-";

export const PHOTOS = {
  raincoat: "1622630893218-52686fbdde23",
  suit: "1790862303813-8fdee084284d",
  bag: "1691480150204-66dd1eb77391",
  sneakers: "1525966222134-fcfa99b8ae77",
  dress: "1760907949889-eb62b7fd9f75",
} as const;

export type Photo = keyof typeof PHOTOS;

export const photo = (name: Photo, width = 800) =>
  `${BASE}${PHOTOS[name]}?w=${width}&q=80&auto=format&fit=crop`;

const MATCH: [RegExp, Photo][] = [
  [/jacket|coat|rain/i, "raincoat"],
  [/bag|satchel|purse/i, "bag"],
  [/sneaker|shoe|trainer/i, "sneakers"],
  [/dress|gown/i, "dress"],
  [/suit|ankara|agbada|kaftan/i, "suit"],
];

/** A stand-in photo for an item, if one fits its name. */
export function stockPhoto(item: string, width?: number) {
  const hit = MATCH.find(([re]) => re.test(item));
  return hit ? photo(hit[1], width) : null;
}
