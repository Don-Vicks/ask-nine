"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import type { Person } from "@/lib/chain";
import { market, PRACTICE_ANSWER_SECS, sorry } from "@/lib/live";
import { dollars, needed, type Preorder, secondAsk } from "@/lib/market";
import { FEWEST_ANSWERS } from "@/lib/rules";
import { saveRun, useSaved } from "@/lib/saved";
import { contactProblem, readContact } from "@/lib/contact";
import { readSizes, sizesProblem } from "@/lib/sizes";
import { PRETEND_SIZES, pretendParcels } from "@/lib/pretend";
import { getDeliveries, type Listing, markSent, nudge, type Parcels as Parcelled, photoUrl, saidWho, saveListing, useListing, useReady, useSizes } from "@/lib/shop";
import { pitch } from "@/lib/words";
import { BellButton, useBell } from "./bell";
import { type DeliversDraft, DeliversInput, deliversProblem, readDelivers } from "./choice";
import { ItemLine } from "./item";
import { Board } from "./board";
import { PickEnding } from "./practice";
import { News, PostNews } from "./news";
import { ContactInput, DescriptionInput, GuideInput, PhotoInput, SizesInput } from "./photo-input";
import { Arrived, CuttingList, ToSend } from "./to-send";
import { ShopMoney } from "./trail";
import { answers, Counting, Drawing, isSoon, Rule, Tally, Went } from "./results";
import { Button, ButtonLink, day, Held, left, Note, Oops, quietLink, Row, Screen, Small, useNow, useTop, when } from "./ui";

export function SellerScreen({ p, me }: { p: Preorder; me: Person }) {
  const now = useNow();
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const all = dollars(locked * BigInt(p.orders));
  const first = dollars(t.upfront * BigInt(p.orders));
  const top: [ReactNode, ReactNode] = [<ItemLine key="item" p={p} />, <Held key="held" amount={locked * BigInt(p.orders)} />];
  const { runs } = useSaved();
  const practice = runs[String(p.id)]?.practice || t.answer_secs <= PRACTICE_ANSWER_SECS;
  const { store } = useReady();
  const parcels = useParcels(p, me, practice);
  const [looking, setLooking] = useState(false);
  useTop(looking);
  const orders = (store || practice) && (
    <>
      {parcels.problem && <Oops>{parcels.problem}</Oops>}
      <button type="button" className={quietLink} disabled={parcels.busy} onClick={async () => setLooking(await parcels.load())}>
        {parcels.busy ? "One moment…" : "See who ordered"}
      </button>
    </>
  );
  if (looking && parcels.list && (p.status === "Asking" || p.status === "Paid")) {
    return <ToSend p={p} parcels={parcels} practice={practice} back={() => setLooking(false)} />;
  }

  if (p.status === "Open") {
    const closed = p.orders === t.places || now > Number(t.order_by);
    if (!closed) return <Selling p={p} me={me} practice={practice} />;
    if (p.orders < t.minimum || now > Number(t.deliver_by + t.grace)) return <NotGoingAhead p={p} practice={practice} />;
    return <Making p={p} me={me} practice={practice} parcels={parcels} />;
  }
  if (p.status === "Drawing") return <Drawing p={p} top={top} seller />;
  if (p.status === "Asking") {
    if (now > Number(p.closes)) return <Counting p={p} top={top} />;
    return (
      <Screen
        top={top}
        actions={
          <>
            {!practice && <Remind p={p} />}
            {orders}
            <Link href={`/p/${p.id}/draw`} className={quietLink}>
              See how they were picked
            </Link>
          </>
        }
      >
        <h1 className="text-[32px]">
          {p.batches > 1 ? "Asking more buyers: did it come?" : "Asking nine buyers: did it come?"}
        </h1>
        <p>
          {p.sealed} {p.sealed === 1 ? "has" : "have"} answered.{" "}
          {isSoon(p.closes, now) ? `Results in ${left(Number(p.closes), now)}.` : `They have until ${when(p.closes)}.`}
        </p>
        <Board p={p} />
        <Rule p={p} seller />
        <ShopMoney p={p} seller />
        {!practice && <p>You’re only paid if at least {FEWEST_ANSWERS} answer. A reminder helps.</p>}
      </Screen>
    );
  }
  if (p.status === "Paid") {
    return (
      <Screen
        top={[<ItemLine key="item" p={p} />]}
        actions={
          <>
            {!practice && <SellAgain p={p} />}
            <Link href={`/p/${p.id}/draw`} className={quietLink}>
              Check who was picked
            </Link>
            {orders}
          </>
        }
      >
        <Tally p={p} />
        <h1 className="text-[34px]">You’ve been paid {all}</h1>
        <p>
          {p.yes} of {answers(p)} buyers said it came, so the held money is yours.
        </p>
        <Board p={p} />
        <Went>
          <Row label="At the start, to make them" value={first} />
          <Row label="Once buyers said it came" value={all} />
          <Row big label="Paid for the orders" value={dollars(t.price * BigInt(p.orders))} />
          {t.bond > 0n && <Row label="And your bond, back to you" value={dollars(t.bond * BigInt(t.places))} />}
        </Went>
      </Screen>
    );
  }
  if (!p.asked.length) return <NotGoingAhead p={p} practice={practice} />;
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      actions={
        <>
          {!practice && <SellAgain p={p} />}
          <Link href={`/p/${p.id}/draw`} className={quietLink}>
            Check who was picked
          </Link>
        </>
      }
    >
      <Tally p={p} />
      <h1 className="text-[34px]">
        {answers(p) < FEWEST_ANSWERS ? "Too few buyers answered" : `${p.yes ? `Only ${p.yes}` : "None"} of ${answers(p)} said it came`}
      </h1>
      <p>
        {answers(p) < FEWEST_ANSWERS
          ? `${answers(p)} answered and it takes ${FEWEST_ANSWERS}`
          : `You needed ${needed(answers(p), p.split)}`}
        , so the held {all} goes back to your buyers.
      </p>
      <Board p={p} />
      <Went>
        <Row big label="Back to each buyer" value={dollars(p.refund)} />
        {t.upfront > 0n && <Row label="Yours to keep, from the start" value={first} />}
        {t.bond > 0n && (
          <Row
            label="Your bond, shared among buyers"
            value={dollars(t.bond * BigInt(p.orders))}
            note={t.places > p.orders ? "The bond for places nobody took came back to you" : undefined}
          />
        )}
      </Went>
    </Screen>
  );
}

const SellAgain = ({ p }: { p: Preorder }) => (
  <>
    <ButtonLink href={`/sell?again=${p.id}`}>Sell this again</ButtonLink>
    <Link href="/sell" className={quietLink}>
      Start a different preorder
    </Link>
  </>
);

/** Called off, or about to be: too few orders, the shop gave up, or time ran out. */
function NotGoingAhead({ p, practice }: { p: Preorder; practice: boolean }) {
  const now = useNow();
  const { terms: t } = p;
  const ahead = p.orders >= t.minimum;
  const each = dollars(p.status === "Refunded" ? p.refund : ahead ? t.price - t.upfront + t.bond : t.price);
  const buyers = p.orders === 1 ? "Your one buyer gets" : `Your ${p.orders} buyers each get`;
  const late = p.status === "Open" && ahead;
  // Stellar doesn't say it was called off, but only the shop can end it before orders close.
  const off = p.status === "Refunded" && !ahead && now < Number(t.order_by);
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      actions={!practice && <SellAgain p={p} />}
    >
      <h1 className="text-[34px]">
        {late ? "Time ran out" : p.status === "Open" && now > Number(t.order_by) ? "Not enough people ordered" : off ? "You called it off" : "It isn’t going ahead"}
      </h1>
      {late && <p>You had until {when(t.deliver_by + t.grace)} to say they’d been delivered.</p>}
      {!ahead && !off && p.orders > 0 && (
        <p>
          It needed {t.minimum} orders and got {p.orders}.
        </p>
      )}
      <p>
        {p.orders === 0
          ? "Nobody had ordered, so there’s no money to give back."
          : ahead
            ? `${buyers} ${each} back${t.bond > 0n ? ": the held part and your bond" : ", the held part"}.`
            : `${buyers} all ${each} back.`}
      </p>
      {ahead && t.upfront > t.bond && (
        <p>The {dollars(t.upfront * BigInt(p.orders))} you got at the start isn’t part of that. Ask Nine can’t take it back from you.</p>
      )}
    </Screen>
  );
}

function Selling({ p, me, practice }: { p: Preorder; me: Person; practice: boolean }) {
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
          ? `Send the link to your buyers. ${t.minimum} orders by ${day(t.order_by)} and it goes ahead. If not, buyers get all their money back.`
          : more > 0
          ? `${more} more by ${day(t.order_by)} and it goes ahead. If not, buyers get all their money back.`
          : `It’s going ahead. ${places} ${places === 1 ? "place" : "places"} left.`}
      </p>
      <Board p={p} />
      {more > 0 && (
        <NextSteps
          at={0}
          steps={[
            `${more} more order${more === 1 ? "" : "s"} and it goes ahead.`,
            t.upfront > 0n
              ? `Then you get ${dollars(t.upfront * BigInt(t.minimum))} or more to make them.`
              : "Then you make them.",
            "Deliver them, and nine buyers confirm. Then the rest is yours.",
          ]}
        />
      )}
      {more <= 0 && (
        <p>
          {t.upfront > 0n && `You have ${dollars(t.upfront * BigInt(p.orders))} to start making them. `}
          You can say they’re delivered once every place is taken, or after orders close: {when(t.order_by)}.
          {store && !practice && " You’ll get the addresses when orders close."}
        </p>
      )}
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
function Share({ p, words, children }: { p: Preorder; words: string; children: string }) {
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

/** For every buyer, because a shop mustn't seem to know who was picked. */
function Remind({ p }: { p: Preorder }) {
  const who = p.batches > 1 ? "more of you were" : "nine of you were";
  return (
    <>
      <Share p={p} words={`${p.terms.item}: ${who} picked to say if your order came. Check if it’s you:`}>
        Remind all your buyers
      </Share>
      <Small>Send it to everyone who ordered. Don’t ask who was picked.</Small>
    </>
  );
}

function CallOff({ p, me, back }: { p: Preorder; me: Person; back: () => void }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { terms: t } = p;
  const ahead = p.orders >= t.minimum;

  async function cancel() {
    setBusy(true);
    setProblem("");
    try {
      await market().cancel(p.id, me);
      nudge(p.id);
      await client.invalidateQueries({ queryKey: ["preorder"] });
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button icon="finger" onClick={cancel} disabled={busy}>
            {busy ? "One moment…" : "Yes, call it off"}
          </Button>
          <Button look="line" onClick={back} disabled={busy}>
            Keep it going
          </Button>
        </>
      }
    >
      <h1 className="text-[34px]">Call it off?</h1>
      <p>
        {p.orders === 0
          ? "Nobody has ordered yet, so there’s no money to give back."
          : ahead
            ? `Buyers each get ${dollars(t.price - t.upfront + t.bond)} back${t.bond > 0n ? ", the held part and your bond" : ", the held part"}.`
            : `Buyers each get all ${dollars(t.price)} back.`}{" "}
        You can’t undo this.
      </p>
      {ahead && t.upfront > t.bond && (
        <Note>
          <p>
            <b>You’ve already been paid {dollars(t.upfront * BigInt(p.orders))} to make them.</b> Ask Nine can’t take that
            back, so each buyer is still {dollars(t.upfront - t.bond)} short. Returning it is up to you.
          </p>
        </Note>
      )}
    </Screen>
  );
}

/** People have paid for what it says, so only how to reach the shop can change. */
const fixed = (p: Preorder, listing: Listing | null) => p.orders > 0 && !!listing;

function EditListing({ p, me, back }: { p: Preorder; me: Person; back: () => void }) {
  const client = useQueryClient();
  const listing = useListing(p.id);
  const before = listing?.photo ? photoUrl(p.id) : "";
  // Nothing here until it's changed, so what was saved can still arrive.
  const [words, setWords] = useState<string>();
  const [photo, setPhoto] = useState<string>();
  const [typed, setTyped] = useState<string>();
  const [guide, setGuide] = useState<string>();
  const [delivers, setDelivers] = useState<DeliversDraft>();
  const [reach, setReach] = useState<string>();
  const [preparing, setPreparing] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const sizes = typed === undefined ? undefined : readSizes(typed);
  const contact = reach === undefined ? undefined : readContact(reach);
  const wrong = sizes && sizesProblem(sizes);
  const wrongContact = contact === undefined ? "" : contact ? contactProblem(contact) : listing?.contact ? "Buyers need a way to reach you." : "";
  const wrongNote = delivers && deliversProblem(delivers);
  const sized = (sizes ?? listing?.sizes ?? []).length > 0;

  async function keep() {
    setTried(true);
    if (wrong) return document.getElementById("sizes")?.focus();
    if (wrongNote) return document.getElementById("deliversNote")?.focus();
    if (wrongContact) return document.getElementById("contact")?.focus();
    setBusy(true);
    setProblem("");
    try {
      await saveListing(me, p.id, {
        description: (words ?? listing?.description ?? "").trim(),
        photo,
        sizes,
        // Without sizes there's nothing for it to measure.
        guide: sizes && !sized ? "" : guide,
        delivery: delivers && readDelivers(delivers),
        contact,
      });
      await client.invalidateQueries({ queryKey: ["listing", String(p.id)] });
      back();
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button onClick={keep} disabled={busy || preparing || [words, photo, typed, guide, delivers, reach].every((part) => part === undefined)}>
            {busy ? "Saving…" : preparing ? "One moment…" : "Save"}
          </Button>
        </>
      }
    >
      <h1 className="text-[32px]">What buyers see</h1>
      {!fixed(p, listing) && (
        <>
          <PhotoInput value={photo ?? before} saved={before} onChange={(next) => setPhoto(next || undefined)} onBusy={setPreparing} />
          <SizesInput value={typed ?? listing?.sizes.join(", ") ?? ""} onChange={setTyped} wrong={tried ? wrong : undefined} />
          {sized && <GuideInput value={guide ?? listing?.guide ?? ""} onChange={setGuide} />}
          <DeliversInput value={delivers ?? listing?.delivery ?? { included: null, note: "" }} onChange={setDelivers} wrongNote={tried ? wrongNote : undefined} />
          <DescriptionInput value={words ?? listing?.description ?? ""} onChange={setWords} />
        </>
      )}
      <ContactInput needed={!!listing?.contact} value={reach ?? listing?.contact ?? ""} onChange={setReach} wrong={tried ? wrongContact : undefined} />
      <Small>
        {fixed(p, listing)
          ? "People have ordered, so the rest can’t change now."
          : "Once someone orders, only how to reach you can change. The price and dates already can’t."}
      </Small>
    </Screen>
  );
}

export type Parcels = ReturnType<typeof useParcels>;
/** The shop's list, and what it takes to open it and tick it off. Kept after they go back. */
function useParcels(p: Preorder, me: Person, practice: boolean) {
  const run = useSaved().runs[String(p.id)];
  const [kept, setKept] = useState<Parcelled | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const list = practice ? pretendParcels(p.orders, run?.seller === "shop", run?.sent, run?.size) : (kept?.parcels ?? null);
  /** Saved sign-ins run out, so this may ask for a fingerprint. Says whether it worked. */
  async function load() {
    setBusy(true);
    setProblem("");
    try {
      if (!practice) setKept(await getDeliveries(me, p.id));
      return true;
    } catch (e) {
      setProblem(sorry(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function tick(refs: string[], sent: boolean) {
    const at = sent ? Math.floor(Date.now() / 1000) : null;
    if (practice) {
      const before = Object.entries(run?.sent ?? {}).filter(([ref]) => !refs.includes(ref));
      return saveRun(p.id, { sent: Object.fromEntries(at ? [...before, ...refs.map((ref) => [ref, at])] : before) });
    }
    await markSent(me, p.id, refs, sent);
    setKept((k) => k && { ...k, parcels: k.parcels.map((d) => (refs.includes(d.ref) ? { ...d, sent: at } : d)) });
  }
  return { list, here: kept?.here ?? 0, busy, problem, load, tick };
}

function Making({ p, me, practice, parcels }: { p: Preorder; me: Person; practice: boolean; parcels: Parcels }) {
  const client = useQueryClient();
  const now = useNow();
  const { store } = useReady();
  const [view, setView] = useState<"making" | "list" | "edit" | "news" | "sure" | "cancel">("making");
  const { list } = parcels;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { terms: t } = p;
  const each = t.price - t.upfront;
  const backEach = each + t.bond;
  const last = t.deliver_by + t.grace;
  const late = now > Number(t.deliver_by);
  useTop(view);
  const saved = useSizes(p.id).sizes;
  const sizes = practice ? PRETEND_SIZES : saved;
  // Someone with no address on the list hasn't been sent anything either.
  const toGo = list ? p.orders - list.filter((d) => d.sent).length : p.orders;
  // But there's nothing to tick for them, so only the rest can keep the shop here.
  const toTick = list?.length ? list.filter((d) => !d.sent).length : p.orders;
  const noAddress = list ? p.orders - list.length : 0;
  const unsent = list && !practice ? toGo : 0;
  const lists = store || practice;
  // Orders have closed by now, so the shop can see its list, if that takes no fingerprint.
  useEffect(() => {
    if (store && !practice && !list && saidWho(me)) void parcels.load();
  }, [store, practice, me.address]);
  const all = dollars(each * BigInt(p.orders));

  async function ask() {
    setBusy(true);
    setProblem("");
    try {
      await market().delivered(p.id, me);
      nudge(p.id);
      await client.invalidateQueries({ queryKey: ["preorder"] });
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  if (view === "list" && list) {
    return (
      <ToSend p={p} parcels={parcels} practice={practice} back={() => setView("making")} />
    );
  }
  if (view === "edit") return <EditListing p={p} me={me} back={() => setView("making")} />;
  if (view === "news") return <PostNews p={p} me={me} practice={practice} back={() => setView("making")} />;
  if (view === "cancel") return <CallOff p={p} me={me} back={() => setView("making")} />;
  if (view === "sure") {
    return (
      <Screen
        back={() => setView("making")}
        actions={
          <>
            {problem && <Oops>{problem}</Oops>}
            <Button icon={practice ? undefined : "finger"} onClick={ask} disabled={busy}>
              {busy ? "One moment…" : "Yes, ask nine buyers"}
            </Button>
            <Button look="line" onClick={() => setView("making")} disabled={busy}>
              Not yet
            </Button>
          </>
        }
      >
        <h1 className="text-[34px]">Has everyone got theirs?</h1>
        <p>
          Nine random buyers will be asked. You can only do this once, so wait until they’ve all landed.
        </p>
        {list && <Arrived p={p} list={list} here={parcels.here} />}
        {unsent > 0 && (
          <Oops>
            {unsent} of {p.orders} {unsent === 1 ? "isn’t" : "aren’t"} ticked as sent. If {unsent === 1 ? "it hasn’t" : "they haven’t"}{" "}
            gone out yet, wait.
          </Oops>
        )}
        <Note>
          <p>
            <b>7 or more say yes:</b> you get {all}
          </p>
          <p>
            <b>3 or fewer:</b> buyers get it back
          </p>
          <p>
            <b>In between:</b> {secondAsk(p.orders)} more are asked
          </p>
        </Note>
        {practice && <PickEnding p={p} />}
      </Screen>
    );
  }
  const toSend = (look: "ink" | "line") => (
    <Button look={look} onClick={async () => (await parcels.load()) && setView("list")} disabled={busy || parcels.busy}>
      {parcels.busy ? "One moment…" : toTick > 0 && list?.some((d) => d.sent) ? `See who’s left to send: ${toTick}` : "Sizes and addresses"}
    </Button>
  );
  // It can't be undone, so it isn't the thing to press until everything has gone out.
  const delivered = (look: "ink" | "line") => (
    <Button
      look={look}
      onClick={async () => {
        // To say how many aren't ticked off. Not having the list doesn't stop them.
        if (store && !practice && saidWho(me)) await parcels.load();
        setView("sure");
      }}
      disabled={busy || parcels.busy}
    >
      They’ve all been delivered
    </Button>
  );
  return (
    <Screen
      top={[<ItemLine key="item" p={p} />]}
      next={lists && (toTick > 0 || noAddress > 0) ? toSend("ink") : delivered("ink")}
      actions={
        <>
          {parcels.problem && <Oops>{parcels.problem}</Oops>}
          {lists && (toTick > 0 || noAddress > 0 ? delivered("line") : toSend("line"))}
          {lists && (
            <button type="button" className={quietLink} onClick={() => setView("news")} disabled={busy}>
              Post an update for buyers
            </button>
          )}
          {store && !practice && (
            <button type="button" className={quietLink} onClick={() => setView("edit")} disabled={busy}>
              Change how buyers reach you
            </button>
          )}
          <button type="button" className={quietLink} onClick={() => setView("cancel")} disabled={busy}>
            Call it off
          </button>
        </>
      }
    >
      <h1 className="text-[34px]">{late ? "Have they been delivered?" : `${p.orders} sold. Now make them.`}</h1>
      {list && <Arrived p={p} list={list} here={parcels.here} />}
      {list && sizes.length > 0 && <CuttingList sizes={sizes} list={list} orders={p.orders} />}
      {noAddress > 0 && (
        <p>
          <b>
            {noAddress} {noAddress === 1 ? "buyer hasn’t" : "buyers haven’t"} given an address here.
          </b>{" "}
          Post an update to ask, and check they’ve got theirs before you say they’re all delivered.
        </p>
      )}
      <Board p={p} />
      {late && (
        <p>
          They were due by {day(t.deliver_by)}. If you don’t say they’re delivered by <b>{when(last)}</b>, buyers get{" "}
          {dollars(backEach)} back each.
        </p>
      )}
      <dl>
        {t.upfront > 0n && <Row big label="Yours now" value={dollars(t.upfront * BigInt(p.orders))} />}
        <Row label="Held until buyers confirm" value={all} note="Yours when buyers say it came" />
        {!late && (
          <Row
            label="Deliver by"
            value={day(t.deliver_by)}
            note={`After ${day(last)}, buyers get ${dollars(backEach)} back each`}
          />
        )}
      </dl>
      {!practice && <ShopBell p={p} me={me} />}
      <News p={p} />
      <NextSteps
        at={toTick > 0 || noAddress > 0 ? 0 : 1}
        steps={[
          `Make them and send them out by ${day(t.deliver_by)}.`,
          "When everyone has theirs, tap “They’ve all been delivered”.",
          `Nine random buyers are asked. 7 yes and the held ${all} is yours.`,
        ]}
      />
    </Screen>
  );
}

/** So a shop needn't keep looking. */
function ShopBell({ p, me }: { p: Preorder; me: Person }) {
  const bell = useBell(p.id, me, useReady().bell);
  return (
    <div className="space-y-3">
      <p>
        {bell.state === "on"
          ? "We’ll notify you here when people order, when orders close, before it’s due, and when you’re paid."
          : bell.state === "off"
            ? "Don’t keep checking. We can tell you when people order, when orders close and when you’re paid."
            : null}
      </p>
      <BellButton bell={bell}>Notify me about orders</BellButton>
    </div>
  );
}

/** What the seller does next, with where they are now. */
function NextSteps({ steps, at }: { steps: string[]; at: number }) {
  return (
    <div>
      <h2 className="mb-3 text-[20px]">What you do next</h2>
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={step} className={`flex gap-3 text-base ${i < at ? "text-soft line-through" : ""}`}>
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${i === at ? "bg-sun text-ink" : "bg-wall text-soft"}`}
            >
              {i + 1}
            </span>
            <span className={i === at ? "font-semibold" : ""}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
