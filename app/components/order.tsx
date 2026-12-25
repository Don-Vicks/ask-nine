"use client";

// What a buyer keeps after paying: a record of the order, and a way to say it's come.
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { inUsdc, sorry } from "@/lib/live";
import { dollars, type Preorder } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { naira } from "@/lib/naira";
import { calendarUrl, sayArrived } from "@/lib/shop";
import { price } from "@/lib/words";
import { MessageShop, pill } from "./contact";
import { ItemThumb } from "./item";
import { day, Note, Oops, Row, Small } from "./ui";

/**
 * Enough to take up a problem with the shop. Who was picked is public by number, so the
 * buyer's number isn't here or in anything they'd send. Nor is the day they paid in what they'd
 * send: on a quiet day, that alone finds the number.
 */
export function YourOrder({ p, size, practice }: { p: Preorder; size?: string; practice: boolean }) {
  const paid = useSaved().paid[String(p.id)];
  const { terms: t } = p;
  const last = t.deliver_by + t.grace;
  const back = dollars(t.price - t.upfront + t.bond);
  const link = `${location.host}/p/${p.id}`;
  // The date, even today: this is to look back on.
  const on = paid ? new Date(paid * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  const words = [
    `My order on Ask Nine: ${t.item}${size ? `, size ${size}` : ""}, from ${t.shop}.`,
    `${price(t.price)} paid, preorder ${p.id}.`,
    p.orders < t.minimum && `It goes ahead if enough people order by ${day(t.order_by)}.`,
    `It should arrive by ${day(t.deliver_by)}. If the shop hasn’t said it’s delivered by ${day(last)}, I get ${back} back.`,
    `${location.origin}/p/${p.id}`,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <section aria-labelledby="your-order" className="space-y-3 rounded-[24px] border-[1.5px] border-rule p-4">
      <h2 id="your-order" className="text-[20px]">
        Your order
      </h2>
      <div className="flex gap-3.5">
        <ItemThumb p={p} className="h-28 w-24" />
        <p className="min-w-0 self-center leading-snug">
          <b className="block break-words font-semibold">{t.item}</b>
          {size && <span className="block">Size {size}</span>}
          <span className="block break-words text-[15px] text-soft">{t.shop}</span>
        </p>
      </div>
      <dl>
        <Row label={`You paid, in ${inUsdc(p) ? "test USDC" : "practice money"}`} value={dollars(t.price)} note={`About ${naira(t.price)}${on && `, on ${on}`}`} />
        <Row
          label="Arrives by"
          value={day(t.deliver_by)}
          note={`If the shop hasn’t said it’s delivered by ${day(last)}, you get ${back} back`}
        />
        <Row label="Preorder number" value={String(p.id)} note={link} />
      </dl>
      {!practice && (
        <div className="flex flex-wrap gap-2">
          <a href={calendarUrl(p.id)} className={`${pill} flex-auto`}>
            Put it in my calendar
          </a>
          <a href={`https://wa.me/?text=${encodeURIComponent(words)}`} target="_blank" rel="noreferrer" className={`${pill} flex-auto`}>
            Save to WhatsApp
          </a>
        </div>
      )}
    </section>
  );
}

/** The shop says it's sent this one. Whether it's come is only between them: it isn't the question the nine are asked. */
export function HasItCome({
  p,
  me,
  sent,
  arrived,
  look,
}: {
  p: Preorder;
  me: Person;
  sent: number;
  arrived: boolean | null;
  /** Gets what our server has now. */
  look: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function say(came: boolean) {
    setBusy(true);
    setProblem("");
    try {
      await sayArrived(me, p.id, came);
      await look();
    } catch (e) {
      setProblem(sorry(e));
    }
    setBusy(false);
  }

  return (
    <Note>
      <p>
        <b>The shop says yours is on its way.</b> Sent {day(BigInt(sent))}.
      </p>
      <h2 id="has-it-come" className="pt-1.5 text-[20px]">
        Has it come?
      </h2>
      <div role="group" aria-labelledby="has-it-come" className="flex gap-2 py-1">
        {([[true, "It’s here"], [false, "Not yet"]] as const).map(([came, words]) => (
          <button
            key={words}
            type="button"
            aria-pressed={arrived === came}
            disabled={busy}
            onClick={() => say(came)}
            className={`${pill} aria-pressed:bg-ink aria-pressed:text-white`}
          >
            {words}
          </button>
        ))}
      </div>
      {problem && <Oops>{problem}</Oops>}
      {arrived !== null && (
        <p role="status">
          {arrived
            ? "Good. The shop sees a total go up, without your name."
            : "The shop can see that yours hasn’t come yet."}{" "}
          You can change this.
        </p>
      )}
      <Small>This only tells the shop. It doesn’t move any money. The nine who are picked are asked separately, later.</Small>
      {arrived === false && (
        <div className="pt-1">
          <MessageShop p={p} about={`Hi, my ${p.terms.item} from Ask Nine hasn’t come yet. When was it sent?`} look={`${pill} bg-white`} />
        </div>
      )}
    </Note>
  );
}
