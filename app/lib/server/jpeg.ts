// Takes everything out of a photo but the picture. Phones write where it was taken into it, and
// everyone can see these. The browser does it before a photo is sent, and the server before it's kept.
import { text } from "../bytes.ts";

export const JPEG_START = "data:image/jpeg;base64,";

/** The tables, sizes and scans it takes to draw the picture. Any other kind of part is left out. */
const needed = (kind: number) => (kind >= 0xc0 && kind <= 0xcf && kind !== 0xc8) || (kind >= 0xda && kind <= 0xdd);
const isSize = (kind: number) => kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind);

const startsWith = (part: Uint8Array, name: string) => text(name).every((byte, i) => part[4 + i] === byte);

/** Two others say how to read the colours. Only that much of them is kept: a small second picture can follow it. */
function colours(kind: number, part: Uint8Array) {
  const size = kind === 0xe0 && startsWith(part, "JFIF\0") ? 18 : kind === 0xee && startsWith(part, "Adobe") ? 16 : 0;
  if (!size || part.length < size) return null;
  const kept = part.slice(0, size);
  [kept[2], kept[3]] = [0, size - 2];
  // How wide and tall the small picture is: there isn't one now.
  if (kind === 0xe0) kept[16] = kept[17] = 0;
  return kept;
}

/**
 * The picture and nothing else, or null if it isn't a JPEG. It stops at the first end mark: some phones
 * put a second whole picture after it, with its own note of where it was taken.
 */
export function plainJpeg(b: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const kept = [b.subarray(0, 2)];
  let [sized, drawn] = [false, false];
  for (let at = 2; at + 1 < b.length; ) {
    const kind = b[at + 1];
    if (b[at] !== 0xff) return null;
    if (kind === 0xff) {
      // Only padding.
      at += 1;
      continue;
    }
    if (kind === 0xd9) return drawn ? together([...kept, b.subarray(at, at + 2)]) : null;
    if (kind < 0xc0 || (kind >= 0xd0 && kind <= 0xd8)) return null;
    let next = at + 2 + (b[at + 2] << 8) + b[at + 3];
    // Written so that a length cut off by the end of the file fails too.
    if (!(next >= at + 4 && next <= b.length)) return null;
    if (isSize(kind)) sized = true;
    if (kind === 0xda) {
      if (!sized) return null;
      drawn = true;
      next = endOfScan(b, next);
    }
    const part = needed(kind) ? b.subarray(at, next) : colours(kind, b.subarray(at, next));
    if (part) kept.push(part);
    at = next;
  }
  return null;
}

/** Where the next part starts. Inside a scan, 0xff is always followed by a zero, or by a mark for starting again. */
function endOfScan(b: Uint8Array, from: number) {
  for (let at = from; at + 1 < b.length; at++) {
    const kind = b[at + 1];
    if (b[at] === 0xff && kind !== 0 && kind !== 0xff && !(kind >= 0xd0 && kind <= 0xd7)) return at;
  }
  return b.length;
}

function together(parts: Uint8Array[]) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** The same for a photo as the browser holds it, as a data URL. */
export function plainPhoto(url: string) {
  if (!url.startsWith(JPEG_START)) return null;
  const clean = plainJpeg(Uint8Array.from(atob(url.slice(JPEG_START.length)), (c) => c.charCodeAt(0)));
  return clean && JPEG_START + btoa(Array.from(clean, (byte) => String.fromCharCode(byte)).join(""));
}
