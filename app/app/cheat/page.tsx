"use client";

import { useRef, useState } from "react";
import { Nav } from "@/components/ui";
import { closest, play, type Round } from "@/lib/odds";
import { pick } from "@/lib/rules";

/** For each size of preorder, how many can lie, and how wide it's drawn. */
const SIZES: Record<number, { liars: number[]; grid: string }> = {
  20: { liars: [2, 5, 7, 10, 14], grid: "grid-cols-5 gap-2.5 sm:gap-3 [&>span]:rounded-[12px]" },
  40: { liars: [5, 7, 10, 14, 20], grid: "grid-cols-8 gap-2 sm:gap-2.5 [&>span]:rounded-[9px]" },
  50: { liars: [5, 10, 18, 25, 35], grid: "grid-cols-10 gap-1.5 sm:gap-2.5 [&>span]:rounded-[8px]" },
  200: { liars: [20, 40, 70, 100, 140], grid: "grid-cols-[repeat(20,minmax(0,1fr))] gap-x-1 gap-y-1.5 sm:gap-x-1.5 sm:gap-y-2 [&>span]:rounded-[4px]" },
};
const REPLIES: [number, string][] = [
  [1, "All"],
  [0.5, "Half"],
  [0.3, "3 in 10"],
  [0, "None"],
];
/** Each place is $50, with $15 up front. */
const dollars = (each: number, places: number) => `$${(each * places).toLocaleString("en-GB")}`;

const random = () => crypto.getRandomValues(new Uint8Array(32));

type Who = "shop" | "buyers";

export default function Cheat() {
  const [who, setWho] = useState<Who>("shop");
  const [places, setPlaces] = useState(40);
  const [liars, setLiars] = useState(14);
  const [replies, setReplies] = useState(0.5);
  // Anyone could be lying, so it doesn't matter who: the draw is what's random.
  // The same code that picks buyers for real.
  const [line, setLine] = useState(() => pick(new Uint8Array(32), 40, [], 40));
  const [round, setRound] = useState<Round | null>(null);
  const [tries, setTries] = useState(0);
  const [paid, setPaid] = useState(0);
  const result = useRef<HTMLDivElement>(null);

  const lying = new Set(line.slice(0, liars));
  const cheating = who === "shop";
  const [upfront, held] = [dollars(15, places), dollars(35, places)];

  function run(times: number) {
    let got = 0;
    let last: Round | null = null;
    for (let i = 0; i < times; i++) {
      last = play(places, lying, replies, cheating ? "yes" : "no");
      if (last.paid) got++;
    }
    setRound(last);
    setTries(tries + times);
    setPaid(paid + got);
  }

  /** Any change starts the count again. */
  function change(to: { who?: Who; places?: number; liars?: number; replies?: number }) {
    const size = to.places ?? places;
    setWho(to.who ?? who);
    setPlaces(size);
    // Keeps about the same share of them lying.
    setLiars(to.liars ?? closest(SIZES[size].liars, liars / places, size));
    setReplies(to.replies ?? replies);
    setLine(pick(random(), size, [], size));
    setRound(null);
    setTries(0);
    setPaid(0);
  }

  // Right is what should have happened: a shop that sent nothing isn't paid, and one that sent everything is.
  const right = round && round.paid !== cheating;
  const head = !round
    ? cheating
      ? `${liars} of ${places} buyers would lie for the shop`
      : `${liars} of ${places} buyers would lie to get refunded`
    : cheating
      ? round.paid
        ? "This time the lie got through"
        : `Buyers protected. The ${held} went back.`
      : round.paid
        ? `The shop was paid its ${held}`
        : "This time the lie got through";
  const why = !round
    ? "Nobody knows which nine will be asked."
    : `${round.asked.size > 9 ? `${round.asked.size} were asked in the end. ` : ""}${round.yes} of the ${round.yes + round.no} who answered said it came. ${
        cheating
          ? round.paid
            ? round.no * 3 < round.yes
              ? "Hardly anyone was there to say no."
              : "Enough of them were in on it."
            : `The shop keeps only the ${upfront} from the start.`
          : round.paid
            ? "There weren’t enough liars among them."
            : round.yes + round.no < 7
              ? "Under seven answers always means a refund."
              : "The shop did nothing wrong, and buyers got the held money back."
      }`;
  const good = tries - paid;
  const count = cheating ? good : paid;

  return (
    <div className="min-h-dvh text-[17px] leading-[1.45]">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Nav />
        <main className="grid gap-x-12 gap-y-5 pb-16 pt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[auto_1fr]">
          <div>
            <h1 className="text-[34px] sm:text-[52px]">Try to cheat it</h1>
            <div className="mt-4 space-y-4">
              <Options label="Who lies?" value={who} options={[["shop", "Friends of the shop"], ["buyers", "Real buyers"]]} set={(v) => change({ who: v })} />
              <p className="min-h-[74px]">
                {cheating
                  ? `A shop takes ${places} orders at $50 and sends none. It has ${upfront} from the start, and wants the ${held} that’s held. Some buyers are its friends, and say theirs came.`
                  : `A shop sends all ${places} orders. Some buyers say theirs never came, to get their money back and keep the clothes. The shop is owed the ${held} that’s held.`}
              </p>
              <Options label="How many orders?" value={places} options={[20, 40, 50, 200].map((n) => [n, String(n)])} set={(v) => change({ places: v })} />
              <Options label="How many lie?" value={liars} options={SIZES[places].liars.map((n) => [n, String(n)])} set={(v) => change({ liars: v })} />
              <Options label="How many of the others answer?" value={replies} options={REPLIES} set={(v) => change({ replies: v })} />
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
              className="mt-5 min-h-14 w-full rounded-full bg-ink text-[17px] font-semibold text-white"
            >
              Ask nine buyers at random
            </button>
            <div
              ref={result}
              aria-live="polite"
              className={`mt-5 min-h-[132px] scroll-my-3 rounded-box px-6 py-5 ${!round ? "bg-wall" : right ? "bg-yes text-white" : "bg-tom text-white"}`}
            >
              <p className="text-[26px] font-semibold leading-[1.05] tracking-[-0.035em]">{head}</p>
              <p className="mt-2">{why}</p>
            </div>
          </div>
          <div className="md:row-span-2 md:pt-3">
            <div aria-hidden className={`grid ${SIZES[places].grid}`}>
              {line.map((_, i) => {
                const said = round?.asked.get(i + 1);
                const fill =
                  said === "yes" ? "bg-yes" : said === "no" ? "bg-tom" : lying.has(i + 1) ? "bg-[#e8b48c]" : "bg-dim";
                return <span key={i} className={`block aspect-square ${fill} ${said ? "ring-2 ring-ink ring-offset-1" : ""}`} />;
              })}
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2.5 text-[15px] font-medium">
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
          <div className="flex flex-wrap items-center justify-between gap-x-6 font-semibold md:self-start">
            <p>
              {tries
                ? `${cheating ? "Buyers protected" : "Shop paid"} ${count.toLocaleString("en-GB")} of ${tries.toLocaleString("en-GB")} times`
                : "Not tried yet"}
              {tries >= 1000 && ` (${((count / tries) * 100).toFixed(1)}%)`}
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

function Options<T extends string | number>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set: (value: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[15px] font-semibold">{label}</legend>
      <div className="flex gap-2">
        {options.map(([option, name]) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => set(option)}
            className={`min-h-11 flex-1 whitespace-nowrap rounded-[14px] border-[1.5px] border-ink px-2 text-[16px] font-semibold ${option === value ? "bg-ink text-white" : ""}`}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
