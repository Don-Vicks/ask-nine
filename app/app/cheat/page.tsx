"use client";

import { useRef, useState } from "react";
import { Nav } from "@/components/ui";
import { play, type Round } from "@/lib/odds";
import { pick } from "@/lib/rules";

const PLACES = 200;
const CHOICES = [10, 40, 80, 120, 160];
const REPLIES: [string, number][] = [
  ["All", 1],
  ["Half", 0.5],
  ["None", 0],
];
const random = () => crypto.getRandomValues(new Uint8Array(32));
// The same code that picks buyers for real.
const mix = () => pick(random(), PLACES, [], PLACES);

export default function Cheat() {
  const [bribed, setBribed] = useState(80);
  // Anyone could be in your pocket, so it doesn't matter who: the draw is what's random.
  const [line, setLine] = useState(() => pick(new Uint8Array(32), PLACES, [], PLACES));
  const [replies, setReplies] = useState(1);
  const [round, setRound] = useState<Round | null>(null);
  const [tries, setTries] = useState(0);
  const [wins, setWins] = useState(0);
  const result = useRef<HTMLDivElement>(null);

  const pocket = new Set(line.slice(0, bribed));

  function run(times: number) {
    let got = 0;
    let last: Round | null = null;
    for (let i = 0; i < times; i++) {
      last = play(PLACES, pocket, replies);
      if (last.paid) got++;
    }
    setRound(last);
    setTries(tries + times);
    setWins(wins + got);
  }

  function startOver() {
    setLine(mix());
    setRound(null);
    setTries(0);
    setWins(0);
  }

  const head = !round
    ? `${bribed} of 200 buyers would lie for the shop`
    : round.paid
      ? "This time the lie got through"
      : "Buyers protected. The $7,000 went back.";

  return (
    <div className="min-h-dvh text-[17px] leading-[1.45]">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Nav />
        <main className="grid gap-x-12 gap-y-5 pb-16 pt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[auto_1fr]">
          <div>
            <h1 className="text-[34px] sm:text-[56px]">Try to cheat it</h1>
            <p className="mb-5 mt-3 text-[17px] sm:mb-7 sm:mt-4 sm:text-[19px]">
              A shop takes 200 orders and sends none. It has $3,000 from the start, and $7,000
              is held. Say how many buyers it gets to lie for it, and watch the random pick at work.
            </p>
            <p id="bribe" className="mb-2.5 text-[17px] font-semibold">
              How many buyers lie for the shop?
            </p>
            <div role="group" aria-labelledby="bribe" className="grid grid-cols-5 gap-2">
              {CHOICES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === bribed}
                  onClick={() => {
                    setBribed(n);
                    startOver();
                  }}
                  className={`min-h-[54px] rounded-box border-[1.5px] border-ink text-[19px] font-semibold ${n === bribed ? "bg-ink text-white" : ""}`}
                >
                  {n}
                </button>
              ))}
            </div>
            <p id="replies" className="mb-2.5 mt-5 text-[17px] font-semibold">
              How many of the others answer?
            </p>
            <div role="group" aria-labelledby="replies" className="grid grid-cols-3 gap-2">
              {REPLIES.map(([name, share]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={share === replies}
                  onClick={() => {
                    setReplies(share);
                    startOver();
                  }}
                  className={`min-h-[54px] rounded-box border-[1.5px] border-ink text-[19px] font-semibold ${share === replies ? "bg-ink text-white" : ""}`}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                run(1);
                // In one column it can be partly below the screen.
                if (matchMedia("(max-width: 767px)").matches) {
                  requestAnimationFrame(() => result.current?.scrollIntoView({ block: "nearest" }));
                }
              }}
              className="mt-3.5 min-h-14 w-full rounded-full bg-ink text-[17px] font-semibold text-white"
            >
              Ask nine buyers at random
            </button>
            <div
              ref={result}
              aria-live="polite"
              className={`mt-6 min-h-[132px] scroll-my-3 rounded-box px-6 py-5 ${!round ? "bg-ink text-white" : round.paid ? "bg-tom text-white" : "bg-yes text-white"}`}
            >
              <p className="text-3xl font-semibold leading-[1.05] tracking-[-0.04em]">{head}</p>
              <p className="mt-2 text-[19px] font-semibold">
                {!round ? (
                  "Nobody knows which nine will be asked."
                ) : (
                  <>
                    {round.asked.size > 9 && `${round.asked.size} were asked in the end. `}
                    {round.yes} of the {round.yes + round.no} who answered said it came.{" "}
                    {round.paid
                      ? round.no * 3 < round.yes
                        ? "Hardly anyone was there to say no."
                        : "Enough of the nine were in on it."
                      : "The shop keeps only the $3,000 from the start."}
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="md:row-span-2">
            <div aria-hidden className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-x-1 gap-y-1.5 sm:gap-x-1.5 sm:gap-y-2">
              {Array.from({ length: PLACES }, (_, i) => {
                const said = round?.asked.get(i + 1);
                const isBribed = pocket.has(i + 1);
                const fill =
                  said === "yes" ? "bg-yes" : said === "no" ? "bg-tom" : isBribed ? "bg-[#e8b48c]" : "bg-dim";
                return (
                  <span
                    key={i}
                    className={`block aspect-square rounded-[4px] ${fill} ${said ? "ring-2 ring-ink ring-offset-1" : ""}`}
                  />
                );
              })}
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2.5 text-base font-semibold">
              {[
                ["bg-[#e8b48c]", "Would lie"],
                ["bg-dim", "Honest"],
                ["bg-yes", "Asked, said yes"],
                ["bg-tom", "Asked, said no"],
                ["bg-dim ring-2 ring-ink ring-offset-1", "Asked, didn’t answer"],
              ].map(([fill, what]) => (
                <li key={what} className="flex items-center gap-2">
                  <span className={`size-4 rounded-[4px] ${fill}`} />
                  {what}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 text-[17px] font-semibold md:self-start">
            <p>
              {tries ? `Buyers protected ${(tries - wins).toLocaleString("en-GB")} of ${tries.toLocaleString("en-GB")} times` : "Not tried yet"}
              {tries >= 1000 && ` (${(((tries - wins) / tries) * 100).toFixed(1)}%)`}
            </p>
            <button type="button" onClick={() => run(1000)} className="min-h-11 underline underline-offset-4">
              Try 1,000 times
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
