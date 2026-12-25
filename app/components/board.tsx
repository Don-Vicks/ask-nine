"use client";

// What's happening, drawn the same way everywhere: a parcel for every buyer, and where the money is.
import { useAsked } from "@/lib/live";
import { dollars, type Preorder, secondAsk } from "@/lib/market";
import { Icon } from "./icons";
import { ItemPicture } from "./item";
import { Parcel, type ParcelState, Places } from "./parcels";

export type Tile = { n: number; state: ParcelState };

const COLUMNS = { 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5", 7: "grid-cols-7", 10: "grid-cols-10" };
const columns = (n: number): keyof typeof COLUMNS => (n <= 9 ? 3 : n <= 12 ? 4 : n <= 20 ? 5 : n <= 42 ? 7 : 10);

/** Buyers side by side. `you` stands out. Fills the height it's given, or sets its own. */
export function Tiles({
  tiles,
  you,
  alt,
  fill = false,
  numbered = false,
}: {
  tiles: Tile[];
  you?: number | null;
  alt: string;
  fill?: boolean;
  /** Numbers on every one, however small. */
  numbered?: boolean;
}) {
  const across = columns(tiles.length);
  const small = across > 5;
  const height = fill ? "min-h-0" : across === 3 ? "h-[92px]" : across === 4 ? "h-[80px]" : small ? (numbered ? "h-[68px]" : "h-[46px]") : "h-[62px]";
  return (
    <div
      role="img"
      aria-label={alt}
      className={`grid auto-rows-fr ${COLUMNS[across]} ${small ? "gap-1.5" : "gap-2"} ${fill ? "h-full min-h-0 lg:gap-2.5" : ""}`}
    >
      {tiles.map(({ n, state }, i) => {
        const mine = n === you;
        const label = mine ? "You" : across <= 4 && state !== "empty" ? `Buyer ${n}`   : numbered ? String(n) : null;
        return (
          <div
            key={n}
            className={`relative flex flex-col items-center justify-center gap-1 overflow-hidden px-1 text-ink transition-colors duration-300 ${fill ? "py-0.5 sm:py-2" : "py-2"} ${height} ${small ? "rounded-[10px]" : fill ? "rounded-[12px] sm:rounded-[18px]" : "rounded-[18px]"} ${state === "empty" ? "bg-white/45" : "bg-white"} ${mine ? "outline-3 -outline-offset-3 outline-ink" : ""}`}
          >
            <span key={state} className="pop flex min-h-0 flex-1 items-center" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
              <Parcel state={state} className={`h-full w-full ${fill ? "max-h-24" : "max-h-14"}`} />
            </span>
            {label && (
              <span className={`shrink-0 whitespace-nowrap leading-none ${mine ? `rounded-full bg-ink px-2 py-1 text-[12px] font-semibold text-white ${across > 4 ? "absolute bottom-1.5" : "-my-1"}` : `text-[13px] text-soft ${fill ? "hidden sm:block" : ""}`}`}>
                {label}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export type Spot = "buyers" | "held" | "shop";
const AT: Record<Spot, string> = { buyers: "left-0", held: "left-1/2 -translate-x-1/2", shop: "left-full -translate-x-full" };

/** Where the money is: with the buyers, held, or with the shop. */
export function MoneyTrack({ at, amount, light = false, shop }: { at: Spot; amount: string; light?: boolean; shop?: string }) {
  return (
    <div className="text-[14px] leading-tight sm:text-[15px]" role="img" aria-label={`${amount} is ${at === "held" ? "held" : `with the ${at}`}`}>
      <div className="relative h-11">
        <span className="absolute inset-x-3 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-current opacity-25" />
        <span
          className={`absolute top-0 flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[18px] font-semibold tracking-[-0.02em] transition-[left,translate] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${AT[at]} ${light ? "bg-white text-ink" : "bg-ink text-white"}`}
        >
          {at === "held" && <Icon name="lock" size={17} />}
          {amount}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3">
        {(["buyers", "held", "shop"] as const).map((spot, i) => (
          <span key={spot} className={`${["text-left", "text-center", "text-right"][i]} ${spot === at ? "font-semibold" : "opacity-90"}`}>
            {{ buyers: "Buyers", held: "Held", shop: "Shop" }[spot]}
            {spot === "shop" && shop && <span className="block text-[13px] font-normal">{shop}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** One preorder, right now. `full` is the big one beside the screen; the other sits in a phone's screen. */
export function Board({ p, you, full = false }: { p: Preorder; you?: number | null; full?: boolean }) {
  const { data: asked = [] } = useAsked(p);
  const { terms: t, status, orders } = p;
  const locked = t.price - t.upfront;
  const ahead = orders >= t.minimum;
  const over = status === "Paid" || status === "Refunded";
  const group = asked.filter((a) => a.group === p.batches);
  const said = asked.filter((a) => a.came !== null);
  const seats = status === "Open" ? t.places : orders;

  const everyone = (): Tile[] =>
    range(seats).map((n) => {
      const came = asked.find((a) => a.place === n)?.came;
      return { n, state: n > orders ? "empty" : came == null ? "shut" : came ? "came" : "missing" };
    });
  const tiles: Tile[] =
    status === "Asking"
      ? group.length
        ? group.map((a) => ({ n: a.place, state: a.answered ? "sealed" : "asked" }))
        : p.asked.slice(asked.length).map((n) => ({ n, state: "asked" }))
      : over && p.batches
        ? asked.length
          ? said.map((a) => ({ n: a.place, state: a.came ? "came" : "missing" }))
          : // The count is known before each answer has been looked up, so don't draw a parcel yet.
            p.asked.map((n) => ({ n, state: "empty" }))
        : everyone();
  tiles.sort((a, b) => a.n - b.n);

  const title =
    status === "Open"
      ? orders < t.places
        ? `${orders} of ${t.places} ordered`
        : `All ${orders} ordered`
      : status === "Drawing"
        ? p.asked.length
          ? p.split && secondAsk(orders) >= orders - p.asked.length
            ? `The other ${orders - p.asked.length} will be asked`
            : `Any of the other ${orders - p.asked.length} could be picked`
          : `Any of these ${orders} could be picked`
        : status === "Asking"
          ? // The contract's own count drops to none as the answers open.
            `${Math.max(p.sealed, group.filter((a) => a.answered).length)} of ${tiles.length} have answered`
          : !p.batches
            ? "It didn’t go ahead"
            : p.yes + p.no
              ? `${p.yes} of ${p.yes + p.no} said it came`
              : "Nobody answered";
  const at: Spot = status === "Paid" ? "shop" : status === "Refunded" || !orders ? "buyers" : "held";
  const amount = status === "Refunded" ? p.refund : ahead ? locked : t.price;
  const tone = status === "Paid" ? "bg-yes text-white" : status === "Refunded" ? "bg-tom text-white" : "bg-sun text-ink";
  const crowd = tiles.length > 60;

  return (
    <section
      aria-label="Where it’s got to"
      className={`flex flex-col gap-4 transition-colors duration-500 ${tone} ${full ? "h-full p-8" : "rounded-[24px] p-4 lg:hidden"}`}
    >
      {full && (
        <div className="flex items-center gap-3.5 text-[16px] leading-tight">
          <span className="size-14 shrink-0 overflow-hidden rounded-[14px]">
            <ItemPicture p={p} small />
          </span>
          <span className="min-w-0">
            <b className="block truncate font-semibold">{t.item}</b>
            <span className="block truncate opacity-90">{t.shop}</span>
          </span>
        </div>
      )}
      <p className={`font-semibold tracking-[-0.03em] ${full ? "text-[34px] leading-none" : "text-[20px] leading-tight"}`}>{title}</p>
      <div className={full ? "min-h-0 flex-1" : ""}>
        {crowd ? <Places taken={orders} places={seats} /> : <Tiles tiles={tiles} you={you} alt={title} fill={full} />}
      </div>
      {(orders > 0 || status !== "Refunded") && (
        <MoneyTrack
          at={at}
          light={over}
          amount={`${dollars(amount)} each`}
          shop={
            ahead && t.upfront > 0n && status !== "Refunded"
              ? status === "Paid"
                ? `And ${dollars(t.upfront)} before`
                : `Has ${dollars(t.upfront)} each`
              : undefined
          }
        />
      )}
    </section>
  );
}

/** On the page that checks the pick: who was asked, and what they said. */
export function DrawTiles({ p }: { p: Preorder }) {
  const { data: asked = [] } = useAsked(p);
  const tiles = asked
    .map((a): Tile => ({ n: a.place, state: a.came === null ? (a.answered ? "sealed" : "asked") : a.came ? "came" : "missing" }))
    .sort((a, b) => a.n - b.n);
  return tiles.length ? (
    <div className="rounded-[28px] bg-sun p-5 sm:p-6">
      <Tiles tiles={tiles} alt={`${p.yes} said it came, ${p.no} said it didn’t`} numbered />
    </div>
  ) : null;
}
