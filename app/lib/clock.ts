// The time, in seconds. A phone's own clock can be minutes out, which would hide
// "Did yours come?" too early, so it's corrected from our server's.
let ahead = 0;

export const now = () => Math.floor(Date.now() / 1000 - ahead);

/** `date` is the Date header of an answer that's just arrived. */
export function setClock(date: string | null) {
  const theirs = Date.parse(date ?? "") / 1000;
  const out = Date.now() / 1000 - theirs;
  // A few seconds is just the trip here.
  if (Math.abs(out) > 5) ahead = out;
}
