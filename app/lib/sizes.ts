// The sizes a shop offers, and how many of each it has to make.

export const MOST_SIZES = 12;
export const LONGEST_SIZE = 12;

/** What a shop typed, like "S, M, L", as a list. A size typed twice counts once. */
export function readSizes(typed: string): string[] {
  const found = new Map<string, string>();
  for (const part of typed.split(/[,\n]/)) {
    const size = part.trim().replace(/\s+/g, " ");
    if (size && !found.has(size.toLowerCase())) found.set(size.toLowerCase(), size);
  }
  return [...found.values()];
}

/** What's wrong with them, if anything. */
export function sizesProblem(sizes: string[]): string | undefined {
  if (sizes.length === 1) return "Add at least two sizes, or leave this empty.";
  if (sizes.length > MOST_SIZES) return `${MOST_SIZES} sizes at most.`;
  if (sizes.some((s) => s.length > LONGEST_SIZE)) return "Keep each size short, and put commas between them.";
}

/** How many of each to make, in the shop's own order. */
export function countSizes(sizes: string[], orders: { size?: string }[]) {
  return sizes.map((size) => ({ size, count: orders.filter((o) => o.size === size).length }));
}
