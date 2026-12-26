"use client";

// Still taking orders, and the link to share.
import Link from "next/link";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { dollars, type Preorder } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { useListing, useReady, useSizes } from "@/lib/shop";
import { pitch } from "@/lib/words";
import { Board } from "../board";
import { ItemLine } from "../item";
import { News, PostNews } from "../news";
import { ShopMoney } from "../trail";
import { Button, day, Oops, quietLink, Screen, useNow, useTop, when } from "../ui";
import { CallOff } from "./calling-off";
import { EditListing, fixed } from "./editing";
import { Money, NextSteps, ShopBell } from "./shared";

export function Selling({ p, me, practice }: { p: Preorder; me: Person; practice: boolean }) {
  // Trying it from the buyer's side, there's a switch for this at the top.
  const bothSides = useSaved().runs[String(p.id)]?.seller === "shop" && practice;
  const { terms: t } = p;
  const now = useNow();
  const { store } = useReady();
  const [view, setView] = useState<"orders" | "edit" | "news" | "cancel">("orders");
  const listing = useListing(p.id);
  const { known, failed } = useSizes(p.id);
  const more = t.minimum - p.orders;
  const places = t.places - p.orders;
  const ifNot = `If not, buyers get all their money back${t.bond > 0n ? ", and you get your bond back" : ""}.`;
  useTop(view);
  const missing = [
    !listing?.photo && !fixed(p, listing) && "a photo",
    !listing?.delivery && !fixed(p, listing) && "who pays for delivery",
    !listing?.contact && "how to reach you",
  ].filter((m) => m !== false);

  if (view === "edit") return <EditListing p={p} me={me} back={() => setView("orders")} />;
  if (view === "news") return <PostNews p={p} me={me} practice={practice} back={() => setView("orders")} />;
  if (view === "cancel") return <CallOff p={p} me={me} back={() => setView("orders")} />;
  const share = (
    <Share p={p} words={pitch(p, listing, now)}>
      Share the link
    </Share>
  );
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      // In practice the pretend buyers are what's next, and they have that spot.
      next={!practice && share}
      actions={
        <>
          {practice && share}
          <div>
            {!bothSides && (
              <Link href={`/p/${p.id}?buyer`} className={quietLink}>
                See what buyers see
              </Link>
            )}
            {store && !practice && (
              <button type="button" className={quietLink} onClick={() => setView("edit")}>
                {fixed(p, listing) ? "Change how buyers reach you" : "Change the photo, sizes or delivery"}
              </button>
            )}
            {(store || practice) && p.orders > 0 && (
              <button type="button" className={quietLink} onClick={() => setView("news")}>
                Post an update for buyers
              </button>
            )}
            <button type="button" className={quietLink} onClick={() => setView("cancel")}>
              Call it off
            </button>
          </div>
        </>
      }
    >
      <h1 className="text-[34px]">
        {p.orders ? `${p.orders} order${p.orders === 1 ? "" : "s"}` : "Your preorder is open"}
      </h1>
      <p>
        {!p.orders
          ? `Send the link to your buyers. ${t.minimum} orders by ${day(t.order_by)} and it goes ahead. ${ifNot}`
          : more > 0
          ? `${more} more by ${day(t.order_by)} and it goes ahead. ${ifNot}`
          : `It’s going ahead. ${places} ${places === 1 ? "place" : "places"} left.`}
      </p>
      <Board p={p} />
      {more > 0 && (
        <NextSteps
          at={0}
          steps={[
            `${more} more order${more === 1 ? "" : "s"} and it goes ahead.`,
            t.upfront > 0n
              ? `Then you get ${dollars(t.upfront * BigInt(t.minimum))}${t.places > t.minimum ? " or more" : ""} to make them.`
              : "Then you make them.",
            "Deliver them, and nine buyers confirm. Then the rest is yours.",
          ]}
        />
      )}
      {more <= 0 && (
        <p>
          {t.upfront > 0n && `You have ${dollars(t.upfront * BigInt(p.orders))} to start making them. `}
          You can say they’re delivered once every place is taken, or after orders close: {when(t.order_by)}.
          {store && !practice && " You’ll get the addresses within an hour of orders closing."}
        </p>
      )}
      <Money p={p} />
      {!practice && <ShopBell p={p} me={me} />}
      {store && !practice && known && !failed && missing.length > 0 && (
        <p>
          {listing ? (
            <>
              <b>Buyers can’t see {new Intl.ListFormat("en-GB", { type: "disjunction" }).format(missing)} yet.</b> Add {missing.length > 1 ? "them" : "it"} below.
            </>
          ) : (
            <>
              <b>Buyers can’t see your photo, sizes, delivery or how to reach you yet.</b> Add them below.
            </>
          )}
        </p>
      )}
      <News p={p} />
      <ShopMoney p={p} seller />
    </Screen>
  );
}

/** Opens a phone's share menu. A computer's is mostly things nobody uses, so there it copies. */
export function Share({ p, words, children }: { p: Preorder; words: string; children: string }) {
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");

  async function share() {
    const url = `${location.origin}/p/${p.id}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      return navigator.share({ title: p.terms.item, text: words, url }).catch(() => {});
    }
    const copy = `${words} ${url}`;
    try {
      await navigator.clipboard.writeText(copy);
      setCopied(true);
    } catch {
      setProblem(`Copy this: ${copy}`);
    }
  }

  return (
    <>
      {problem && <Oops>{problem}</Oops>}
      <Button icon="share" onClick={share}>
        {copied ? "Copied" : children}
      </Button>
    </>
  );
}
