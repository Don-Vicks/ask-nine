"use client";

// A finished preorder from Stellar, played back in under a minute.
import { useEffect, useState } from "react";
import network from "@/lib/network.json";
import replays from "@/lib/replays.json";
import { MoneyTrack, type Spot, type Tile, Tiles } from "./board";
import { Icon } from "./icons";
import { ButtonLink } from "./ui";

type Replay = (typeof replays)[number] & { refunded?: string };
type Scene = {
  title: string;
  what: string;
  tiles: Tile[];
  at: Spot;
  amount: string;
  /** What the shop has so far. */
  shop?: string;
  tx?: string;
  /** What the link shows, when it's only the first of several. */
  first?: string;
  tone?: "yes" | "tom";
  phones: { shop: Phone; buyers: Phone };
};
/** `rings` if it comes as a notification. If not, it's what the screen says. */
type Phone = { rings?: boolean; says: string };
const rings = (says: string): Phone => ({ rings: true, says });
const shows = (says: string): Phone => ({ says });

const ITEM = "Ankara two-piece";
const NAMES: Record<string, string> = { "196": "It came", "195": "Nothing came", "20": "It’s close", "231": "Few reply", "246": "No bond" };
/** How long each scene stays, in milliseconds. */
const STAY = 4000;

/** Every scene comes from what happened on Stellar. Nothing's made up on the way. */
function scenes(r: Replay): Scene[] {
  /** What's held from each buyer, and what each gets back if they're refunded. */
  const rest = r.price - r.upfront;
  const back = rest + r.bond;
  const said = new Map<number, Tile["state"]>();
  const everyone = (asked: number[] = []): Tile[] =>
    Array.from({ length: r.orders }, (_, i) => ({ n: i + 1, state: asked.includes(i + 1) ? "asked" : (said.get(i + 1) ?? "shut") }));
  const held = { at: "held" as const, amount: `$${rest} each`, shop: `Has $${r.upfront} each` };
  const list: Scene[] = [
    {
      title: `${r.orders} people pay $${r.price} each`,
      what: `The shop gets $${r.upfront} from each to make them${r.bond ? "" : ", and puts up no bond"}. The other $${rest} is held, and nobody can move it early.`,
      tiles: everyone(),
      ...held,
      phones: { shop: rings(`Orders have closed: ${r.orders} to make`), buyers: rings(`Your ${ITEM} is going ahead`) },
      tx: r.goesAhead,
    },
    {
      title: "The shop says it’s delivered",
      what: "Nobody’s been picked yet, not even in secret. The random number that picks them comes out a minute later.",
      tiles: everyone(),
      ...held,
      phones: { shop: shows("They’ve all been delivered"), buyers: shows("You might be asked") },
      tx: r.delivered,
    },
  ];
  let yes = 0;
  let all = 0;
  let asked = 0;
  // When most don't reply it asks round after round. The first is shown in full, then one scene each.
  const quiet = r.groups[0].silent.length > 0;
  r.groups.forEach((g, i) => {
    const places = [...g.places].sort((a, b) => a - b);
    const answered = places.length - g.silent.length;
    const state = (of: (n: number) => Tile["state"]) => places.map((n) => ({ n, state: of(n) }));
    const opened = (n: number): Tile["state"] => (g.silent.includes(n) ? "shut" : g.yes.includes(n) ? "came" : "missing");
    yes += g.yes.length;
    all += answered;
    asked += places.length;
    const picked = everyone(places);
    for (const n of places) said.set(n, opened(n));
    if (quiet && i) {
      list.push({
        title: `${places.length} more ${places.length === 1 ? "is" : "are"} asked, and ${answered} ${answered === 1 ? "answers" : "answer"}`,
        what: `That’s ${all} ${all === 1 ? "answer" : "answers"} from ${asked} people asked. ${all < 9 ? "It keeps going until it has nine." : `${yes} of them say it came, and seven is enough.`}`,
        tiles: picked,
        ...held,
        phones: { shop: rings("Not enough answers yet, so more buyers are being asked"), buyers: rings(`Did your ${ITEM} come?`) },
        tx: g.draw,
      });
      return;
    }
    list.push(
      {
        title: i ? `Too close, so ${places.length} more are asked` : "Nine are picked at random",
        what: i ? "A new random number picks them, from everyone who hasn’t been asked." : "Each gets one question: did yours come?",
        tiles: picked,
        ...held,
        phones: {
          shop: i ? rings("It’s close, so more buyers are being asked") : shows("Asking nine buyers: did it come?"),
          buyers: rings(`Did your ${ITEM} come?`),
        },
        tx: g.draw,
      },
      {
        title: quiet ? `Only ${answered} of them answer` : "They answer, sealed",
        what: "Nobody can read an answer until time’s up, so nobody sees how the others in their group did.",
        tiles: state((n) => (g.silent.includes(n) ? "shut" : "sealed")),
        ...held,
        phones: { shop: shows("Remind all your buyers"), buyers: shows("Yes, it came, or No, it didn’t") },
        tx: g.sealed,
        first: "answer",
      },
    );
    if (quiet) return;
    list.push({
      title: `${g.yes.length} of ${places.length} say it came`,
      what: i ? `With the first nine, that’s ${yes} of ${all}. Two in three is enough.` : g.yes.length >= 7 ? "Seven is enough." : g.yes.length <= 3 ? r.bond ? "Three or fewer means buyers get their money back." : `Three or fewer means buyers get back the $${rest} that was held.` : "Four, five or six is too close to call.",
      tiles: state(opened),
      ...held,
      phones: { shop: shows(`${yes} of ${all} said it came`), buyers: shows(`${yes} of ${all} said it came`) },
      tx: g.opened,
    });
  });
  const last = quiet ? everyone() : list[list.length - 1].tiles;
  list.push(
    r.paid
      ? { title: "The shop gets the rest", what: `$${rest} from each buyer${r.bond ? ", and its own bond back" : ""}.`, tiles: last, at: "shop", amount: `$${rest} each`, shop: `And $${r.upfront} before`, tx: r.settled, tone: "yes", phones: { shop: rings(`You’ve been paid $${(rest * r.orders).toLocaleString("en-US")}`), buyers: rings(`${yes} of ${all} said it came`) } }
      : { title: `Every buyer gets $${back} back`, what: r.bond ? `The $${rest} that was held, and $${r.bond} from the bond the shop put up.` : `The $${rest} that was held. The shop put up no bond, so the $${r.upfront} it got at the start is gone.`, tiles: last, at: "buyers", amount: `$${back} each`, shop: r.bond ? undefined : `Keeps $${r.upfront} each`, tx: r.refunded, first: "refund", tone: "tom", phones: { shop: rings(`Buyers of your ${ITEM} were refunded`), buyers: rings(`You’re getting $${back} back`) } },
  );
  return list;
}

export function ReplayPlayer({ first = 0 }: { first?: number }) {
  const [which, setWhich] = useState(first);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const list = scenes(replays[which]);
  const scene = list[at];
  const over = at === list.length - 1;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);
  useEffect(() => {
    if (!playing || over) return;
    const t = setTimeout(() => setAt(at + 1), STAY);
    return () => clearTimeout(t);
  }, [playing, over, at, which]);

  const go = (n: number) => {
    setPlaying(false);
    setAt(n);
  };
  const start = (n: number) => {
    setWhich(n);
    setAt(0);
    setPlaying(true);
  };
  const tone = scene.tone === "yes" ? "bg-yes text-white" : scene.tone === "tom" ? "bg-tom text-white" : "bg-sun text-ink";
  const round = "flex size-12 items-center justify-center rounded-full border-[1.5px] border-line disabled:opacity-30";

  return (
    <div>
      <div role="group" aria-label="Choose which to watch" className="grid max-w-[720px] grid-cols-6 gap-1 rounded-[26px] bg-wall p-1 sm:grid-cols-5">
        {replays.map((r, i) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={i === which}
            onClick={() => start(i)}
            className={`${i < 3 ? "col-span-2" : "col-span-3"} min-h-11 rounded-full px-1 text-[14px] sm:col-span-1 sm:px-2 sm:text-[15px] font-semibold leading-tight ${i === which ? "bg-ink text-white" : "text-ink"}`}
          >
            {NAMES[r.id]}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-x-14 gap-y-4 sm:mt-5 lg:grid-cols-[1.25fr_1fr] lg:grid-rows-[1fr_auto]">
        <div className={`order-2 flex h-[max(300px,min(400px,calc(100dvh-598px)))] flex-col gap-4 rounded-[28px] p-4 transition-colors duration-500 sm:h-[max(440px,min(600px,calc(100dvh-270px)))] sm:gap-5 sm:rounded-[32px] sm:p-7 lg:order-1 lg:row-span-2 ${tone}`}>
          <div className="min-h-0 flex-1">
            <Tiles fill alt={scene.title} tiles={scene.tiles} />
          </div>
          <MoneyTrack at={scene.at} amount={scene.amount} shop={scene.shop} light={!!scene.tone} />
        </div>

        <div className="order-1 lg:order-2">
          <ol aria-label="Steps" className="flex gap-1">
            {list.map((s, i) => (
              <li key={s.title + i} className="flex-1">
                <button type="button" onClick={() => go(i)} aria-label={s.title} aria-current={i === at ? "step" : undefined} className="flex h-11 w-full items-center">
                  <span className={`h-1.5 w-full rounded-full ${i <= at ? "bg-ink" : "bg-dim"}`} />
                </button>
              </li>
            ))}
          </ol>
          <div aria-live="polite" className="mt-1 min-h-[134px] sm:mt-3 sm:min-h-[200px]">
            <h2 className="text-[28px] sm:text-[44px]">{scene.title}</h2>
            <p className="mt-2 max-w-[460px] text-[16px] leading-[1.4] text-soft sm:mt-3 sm:text-[18px]">{scene.what}</p>
            {scene.tx && (
              <a href={`${network.txPage}${scene.tx}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center text-[16px] font-medium underline">
                {scene.first ? `See the first ${scene.first} on Stellar` : "See this step on Stellar"}
              </a>
            )}
          </div>
        </div>
        <div className="order-3">
          <dl className="mb-3 grid grid-cols-2 gap-2.5 sm:mb-4">
            <PhoneSays name="The shop’s phone" {...scene.phones.shop} />
            <PhoneSays name={scene.phones.buyers.says.startsWith("Did your") ? "Their phones" : "Buyers’ phones"} {...scene.phones.buyers} />
          </dl>
          <div className="flex items-center gap-2.5">
            <button type="button" className={round} onClick={() => go(at - 1)} disabled={!at} aria-label="Back">
              <Icon name="back" size={22} />
            </button>
            <button
              type="button"
              className="min-h-12 min-w-[108px] rounded-full border-[1.5px] border-ink bg-ink px-6 text-[16px] font-semibold text-white"
              onClick={() => (over ? start(which) : setPlaying(!playing))}
            >
              {over ? "Replay" : playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={`${round} [&>svg]:rotate-180`} onClick={() => go(at + 1)} disabled={over} aria-label="Next">
              <Icon name="back" size={22} />
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-3 border-t border-rule pt-6 sm:flex-row">
            <ButtonLink href="/try" look={over ? "sun" : "line"}>
              Try it yourself
            </ButtonLink>
            <ButtonLink href={`/p/${replays[which].id}/draw`} look="line">
              Check this one
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}

const PhoneSays = ({ name, says, rings }: Phone & { name: string }) => (
  <div className="min-h-[84px] rounded-[18px] bg-wall px-3.5 py-2.5 leading-tight sm:min-h-[92px] sm:py-3">
    <dt className="flex items-center gap-1.5 text-[13px] text-soft">
      {name}
      {rings && (
        <span title="A notification">
          <Icon name="bell" size={15} weight={2.2} />
          <span className="sr-only">, a notification</span>
        </span>
      )}
    </dt>
    <dd className="mt-1 text-[14px] font-semibold sm:text-[15px]">{says}</dd>
  </div>
);
