"use client";

import { useState } from "react";
import { Nav } from "@/components/ui";
import { pick } from "@/lib/rules";

const PLACES = 200;
const CHOICES = [40, 80, 100, 120, 160];
const random = () => crypto.getRandomValues(new Uint8Array(32));
// The same code that picks buyers for real.
const mix = () => pick(random(), PLACES, [], PLACES);

export default function Cheat() {
  const [bribed, setBribed] = useState(80);
  // Anyone could be in your pocket, so it doesn't matter who: the draw is what's random.
  const [line, setLine] = useState(() => pick(new Uint8Array(32), PLACES, [], PLACES));
  const [asked, setAsked] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const [wins, setWins] = useState(0);

  const pocket = new Set(line.slice(0, bribed));
  const yesIn = (who: number[]) => who.filter((n) => pocket.has(n)).length;
  const yes = yesIn(asked);
  const won = asked.length > 9 ? yes >= 14 : yes >= 7;

  function run(times: number) {
    let got = 0;
    let who: number[] = [];
    for (let i = 0; i < times; i++) {
      who = pick(random(), PLACES, [], 9);
      const first = yesIn(who);
      if (first > 3 && first < 7) who = [...who, ...pick(random(), PLACES, who, 12)];
      if (who.length > 9 ? yesIn(who) >= 14 : first >= 7) got++;
    }
    setAsked(who);
    setTries(tries + times);
    setWins(wins + got);
  }

  function bribe(n: number) {
    setBribed(n);
    setLine(mix());
    setAsked([]);
    setTries(0);
    setWins(0);
  }

  const head = !asked.length
    ? `${bribed} buyers are in your pocket`
    : won
      ? "You got away with it"
      : "Caught. You get nothing.";

  return (
    <div className="min-h-dvh bg-wall text-lg font-medium leading-[1.45] text-white">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-8">
        <Nav light />
        <main className="grid gap-10 pb-16 pt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-12">
          <div>
            <h1 className="text-[44px] sm:text-[56px]">You’re the crook</h1>
            <p className="mb-7 mt-4 text-[19px]">
              You sold 200 jackets and sent none of them. $7,000 is locked. Pay some buyers to say it came,
              then see if you get it.
            </p>
            <p id="bribe" className="mb-2.5 text-[17px] font-semibold">
              How many will you bribe?
            </p>
            <div role="group" aria-labelledby="bribe" className="grid grid-cols-5 gap-2">
              {CHOICES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === bribed}
                  onClick={() => bribe(n)}
                  className={`min-h-[54px] rounded-box border-2 border-lit text-[19px] font-bold ${n === bribed ? "bg-lit text-ink" : ""}`}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => run(1)}
              className="mt-3.5 min-h-[62px] w-full rounded-box bg-lit text-xl font-extrabold text-ink"
            >
              Say “delivered” and ask nine
            </button>
            <div
              aria-live="polite"
              className={`mt-6 min-h-[132px] rounded-box px-6 py-5 ${!asked.length ? "bg-ink" : won ? "bg-lit text-ink" : "bg-tom text-ink"}`}
            >
              <p className="text-3xl font-extrabold leading-[1.05] tracking-[-0.04em]">{head}</p>
              <p className="mt-2 text-[19px] font-bold">
                {!asked.length ? (
                  "You don’t know which nine will be asked."
                ) : (
                  <>
                    {asked.length > 9 && "The first nine were split, so 12 more were asked. "}
                    {yes} of {asked.length} said it came.{" "}
                    {won
                      ? `You had to bribe ${bribed} people to do it.`
                      : "The $7,000 went back to the buyers."}
                  </>
                )}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 text-[17px] font-semibold">
              <p>
                Got away with it {wins.toLocaleString("en-GB")} of {tries.toLocaleString("en-GB")} times
                {tries >= 1000 && ` (${((wins / tries) * 100).toFixed(1)}%)`}
              </p>
              <button type="button" onClick={() => run(1000)} className="min-h-11 underline underline-offset-4">
                Try 1,000 times
              </button>
            </div>
          </div>
          <div>
            <div aria-hidden className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-x-1 gap-y-1.5 sm:gap-x-1.5 sm:gap-y-2">
              {Array.from({ length: PLACES }, (_, i) => {
                const isAsked = asked.includes(i + 1);
                const isBribed = pocket.has(i + 1);
                const fill = isAsked ? (isBribed ? "bg-lit" : "bg-tom") : isBribed ? "bg-[#f49bb4]" : "bg-dim";
                return (
                  <span
                    key={i}
                    className={`block aspect-[5/8] rounded-b-[2px] rounded-t-full ${fill} ${isAsked ? "ring-[3px] ring-white" : ""}`}
                  />
                );
              })}
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2.5 text-base font-semibold">
              {[
                ["bg-[#f49bb4]", "Bribed"],
                ["bg-dim", "Not bribed"],
                ["bg-lit", "Asked, said yes"],
                ["bg-tom", "Asked, said no"],
              ].map(([fill, what]) => (
                <li key={what} className="flex items-center gap-2">
                  <span className={`h-6 w-[15px] rounded-b-[2px] rounded-t-full ${fill}`} />
                  {what}
                </li>
              ))}
            </ul>
          </div>
        </main>
      </div>
    </div>
  );
}
