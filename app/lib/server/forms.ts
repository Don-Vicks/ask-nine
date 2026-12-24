// Checks what people send before any of it is kept.
import { type Delivers, type Delivery, LONGEST_DELIVERS, LONGEST_GUIDE, LONGEST_NEWS, type NewListing } from "../shop.ts";
import { contactProblem, readContact, readNumber } from "../contact.ts";
import { readSizes, sizesProblem } from "../sizes.ts";

/** Something to tell the person, with the HTTP status that goes with it. */
export class Refused extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const PHOTO_BYTES = 300 * 1024;
const JPEG_START = "data:image/jpeg;base64,";

const wrong = (message: string) => new Refused(400, message);

function words(value: unknown, what: string, most: number, { lines = false, needed = false } = {}) {
  if (value === undefined && !needed) return undefined;
  if (typeof value !== "string") throw wrong(`${what} is missing.`);
  // Hidden characters can make text show up as something it isn't. Some
  // languages and emoji need two of them.
  const tidy = value
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(lines ? /\t/g : /[\t\n]+/g, " ")
    .replace(/[^\P{C}\n\u200c\u200d]/gu, "")
    .trim();
  if (needed && !tidy) throw wrong(`${what} is missing.`);
  if (tidy.length > most) throw wrong(`${what} is too long. Keep it under ${most} letters.`);
  return tidy;
}

/** An empty one is fine: it takes away one given before. */
function email(value: unknown) {
  const tidy = words(value, "The email", 254);
  if (tidy && !/^[\w.!#$%&'*+/=?^`{|}~-]{1,64}@([a-z\d]([a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i.test(tidy)) {
    throw wrong("That email doesn’t look right.");
  }
  return tidy;
}

const object = (body: unknown) => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw wrong("That didn’t arrive properly. Try again.");
  return body as Record<string, unknown>;
};

export function checkListing(body: unknown): Omit<NewListing, "photo"> & { photo?: Uint8Array } {
  const { description, photo, sizes, contact, guide, delivery, email: to } = object(body);
  return {
    description: words(description, "The description", 1000, { lines: true }) ?? "",
    photo: photo === undefined ? undefined : checkPhoto(photo),
    sizes: sizes === undefined ? undefined : checkSizes(sizes),
    contact: checkContact(contact),
    guide: words(guide, "The size guide", LONGEST_GUIDE),
    delivery: delivery === undefined ? undefined : checkDelivers(delivery),
    email: email(to),
  };
}

function checkDelivers(delivery: unknown): Delivers {
  const { included, note } = object(delivery);
  if (typeof included !== "boolean") throw wrong("Say who pays for delivery.");
  const tidy = words(note, "The note about delivery", LONGEST_DELIVERS) ?? "";
  if (!included && !tidy) throw wrong("Say roughly what delivery costs, and where to.");
  return { included, note: tidy };
}

function checkContact(contact: unknown) {
  const typed = words(contact, "How buyers reach you", 200);
  if (typed === undefined) return undefined;
  const tidy = readContact(typed);
  if (contactProblem(tidy)) throw wrong(contactProblem(tidy));
  return tidy;
}

function checkSizes(sizes: unknown) {
  if (!Array.isArray(sizes) || sizes.length > 50) throw wrong("Those sizes didn’t work. Try again.");
  const tidy = readSizes(sizes.map((s) => words(s, "A size", 100) ?? "").join(","));
  const problem = sizesProblem(tidy);
  if (problem) throw wrong(problem);
  return tidy;
}

/**
 * `sizes` are the ones this shop offers. With none, a size means nothing and isn't kept.
 * `call` if the rider needs a number to ring.
 */
export function checkDelivery(body: unknown, sizes: string[] = [], call = false): Delivery {
  const { name, address, phone, email: to, size } = object(body);
  if (sizes.length && !sizes.includes(size as string)) throw wrong("Pick your size.");
  const number = words(phone, "The phone number", 30);
  if (call && !number) throw wrong("Add a phone number, so the rider can call.");
  if (number && !/^\+?[\d\s().-]{5,}$/.test(number)) throw wrong("That phone number doesn’t look right.");
  return {
    name: words(name, "Your name", 100, { needed: true })!,
    address: words(address, "The address", 400, { lines: true, needed: true })!,
    phone: (number && readNumber(number)) || undefined,
    email: email(to) || undefined,
    ...(sizes.length > 0 && { size: size as string }),
  };
}

export function checkNews(body: unknown) {
  const { words: said, photo } = object(body);
  return {
    words: words(said, "The update", LONGEST_NEWS, { lines: true, needed: true })!,
    photo: photo === undefined ? undefined : checkPhoto(photo),
  };
}

export function checkArrived(body: unknown) {
  const { arrived } = object(body);
  if (typeof arrived !== "boolean") throw wrong("That didn’t arrive properly. Try again.");
  return arrived;
}

/** Which parcels the shop has sent, or hasn't after all. */
export function checkSent(body: unknown): { refs: string[]; sent: boolean } {
  const { refs, sent } = object(body);
  const good = Array.isArray(refs) && refs.length > 0 && refs.length <= 200 && refs.every((r) => /^[\da-f]{24}$/.test(r));
  if (!good || typeof sent !== "boolean") throw wrong("That didn’t arrive properly. Try again.");
  return { refs, sent };
}

function checkPhoto(photo: unknown) {
  const bad = wrong("That photo didn’t work. Try another one.");
  if (typeof photo !== "string" || !photo.startsWith(JPEG_START)) throw bad;
  const coded = photo.slice(JPEG_START.length);
  if (coded.length > Math.ceil(PHOTO_BYTES / 3) * 4) throw wrong("That photo is too big.");
  if (!/^[A-Za-z\d+/]+={0,2}$/.test(coded)) throw bad;
  const clean = plainJpeg(Buffer.from(coded, "base64"));
  if (!clean) throw bad;
  return clean;
}

/**
 * The picture and nothing else, or null if it isn't a JPEG. Phones write where
 * a photo was taken into it, and everyone can see these.
 */
export function plainJpeg(b: Uint8Array): Uint8Array | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const kept = [b.subarray(0, 2)];
  let sized = false;
  for (let at = 2; at + 4 <= b.length; ) {
    const kind = b[at + 1];
    if (b[at] !== 0xff || kind < 0xc0 || kind === 0xff || (kind >= 0xd0 && kind <= 0xd9)) return null;
    const next = at + 2 + (b[at + 2] << 8) + b[at + 3];
    if (next < at + 4 || next > b.length) return null;
    // From here on it's the picture, up to the last end mark.
    if (kind === 0xda) {
      const end = Buffer.from(b.buffer, b.byteOffset, b.length).lastIndexOf(Buffer.from([0xff, 0xd9]));
      if (!sized || end < next) return null;
      return Buffer.concat([...kept, b.subarray(at, end + 2)]);
    }
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) sized = true;
    const notes = (kind >= 0xe1 && kind <= 0xef && kind !== 0xee) || kind === 0xfe;
    if (!notes) kept.push(b.subarray(at, next));
    at = next;
  }
  return null;
}
