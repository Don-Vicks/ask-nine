"use client";

import { useState } from "react";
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
    ? `${bribed} buyers are in your pocket`
    : round.paid
      ? "You got away with it"
      : "Caught. The $7,000 went back.";

  return (
    <div className="min-h-dvh bg-wall text-lg font-medium leading-[1.45] text-white">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-8">
        <Nav light />
        <main className="grid gap-10 pb-16 pt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-12">
          <div>
            <h1 className="text-[44px] sm:text-[56px]">You’re the crook</h1>
            <p className="mb-7 mt-4 text-[19px]">
              You sold 200 jackets and sent none of them. You already have $3,000, and $7,000 is
              locked. Pay some buyers to say it came, then see if you get the rest.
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
                  onClick={() => {
                    setBribed(n);
                    startOver();
                  }}
                  className={`min-h-[54px] rounded-box border-2 border-lit text-[19px] font-bold ${n === bribed ? "bg-lit text-ink" : ""}`}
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
                  className={`min-h-[54px] rounded-box border-2 border-lit text-[19px] font-bold ${share === replies ? "bg-lit text-ink" : ""}`}
                >
                  {name}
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
              className={`mt-6 min-h-[132px] rounded-box px-6 py-5 ${!round ? "bg-ink" : round.paid ? "bg-lit text-ink" : "bg-tom text-ink"}`}
            >
              <p className="text-3xl font-extrabold leading-[1.05] tracking-[-0.04em]">{head}</p>
              <p className="mt-2 text-[19px] font-bold">
                {!round ? (
                  "You don’t know which nine will be asked."
                ) : (
                  <>
                    {round.asked.size > 9 && `${round.asked.size} were asked in the end. `}
                    {round.yes} of the {round.yes + round.no} who answered said it came.{" "}
                    {round.paid
                      ? round.no * 3 < round.yes
                        ? "Hardly anyone was there to say no."
                        : "You bribed enough people."
                      : "You keep the $3,000 from the start. That part isn’t covered."}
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
                const said = round?.asked.get(i + 1);
                const isBribed = pocket.has(i + 1);
                const fill =
                  said === "yes" ? "bg-lit" : said === "no" ? "bg-tom" : isBribed ? "bg-[#f49bb4]" : "bg-dim";
                return (
                  <span
                    key={i}
                    className={`block aspect-[5/8] rounded-b-[2px] rounded-t-full ${fill} ${said ? "ring-[3px] ring-white" : ""}`}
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
                ["bg-dim ring-2 ring-white", "Asked, didn’t answer"],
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
