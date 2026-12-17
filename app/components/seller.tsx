"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { market, sorry } from "@/lib/live";
import { dollars, needed, type Preorder, secondAsk } from "@/lib/market";
import { Door, LoneDoor, Terrace } from "./doors";
import { answers, AskedNow, Counting, Drawing, Result } from "./results";
import {
  Button,
  ButtonLink,
  day,
  left,
  Note,
  Oops,
  quietLink,
  Row,
  Screen,
  useNow,
} from "./ui";
import Link from "next/link";

export function SellerScreen({ p, me }: { p: Preorder; me: Person }) {
  const now = useNow();
  const { terms: t } = p;
  const locked = t.price - t.upfront;
  const all = dollars(locked * BigInt(p.orders));
  const first = dollars(t.upfront * BigInt(p.orders));

  if (p.status === "Open") {
    const closed = p.orders === t.places || now > Number(t.order_by);
    return closed && p.orders >= t.minimum ? <Making p={p} me={me} /> : <Selling p={p} />;
  }
  if (p.status === "Drawing") return <Drawing p={p} top={[t.item, `${all} locked`]} />;
  if (p.status === "Asking") {
    if (now > Number(p.closes)) return <Counting p={p} top={[t.item, `${all} locked`]} />;
    return (
      <Screen
        ground="wall"
        top={[t.item, `${all} locked`]}
        picture={<AskedNow p={p} />}
        actions={<ButtonLink href={`/p/${p.id}/draw`}>See how they were picked</ButtonLink>}
      >
        <h1 className="text-[38px]">
          {p.sealed} {p.sealed === 1 ? "buyer has" : "buyers have"} answered
        </h1>
        <p>
          You’ll see what they said once everyone’s in, in {left(Number(p.closes), now)}. If someone
          doesn’t reply, another buyer is picked.
        </p>
      </Screen>
    );
  }
  if (p.status === "Paid") {
    return (
      <Screen
        ground="lit"
        picture={
          <div className="bg-wall pb-5 pt-5 text-white">
            <Result p={p} />
          </div>
        }
        actions={
          <>
            <ButtonLink href="/sell" look="ink">
              Start another preorder
            </ButtonLink>
            <Link href={`/p/${p.id}/draw`} className={quietLink}>
              Check it yourself
            </Link>
          </>
        }
      >
        <h1 className="text-[44px]">{all} is yours</h1>
        <p className="text-lg">
          {p.yes} of {answers(p)} buyers said it came.
        </p>
        <dl>
          <Row label="At the start" value={first} />
          <Row label="Today" value={all} />
          <Row big label="Altogether" value={dollars(t.price * BigInt(p.orders))} />
        </dl>
      </Screen>
    );
  }
  if (!answers(p)) {
    return (
      <Screen
        ground="pale"
        top={[t.item]}
        actions={<ButtonLink href="/sell">Start another preorder</ButtonLink>}
      >
        <h1 className="text-[40px]">It isn’t going ahead</h1>
        <p>Your {p.orders} buyers are getting {dollars(p.refund)} back each.</p>
      </Screen>
    );
  }
  return (
    <Screen
      ground="pale"
      top={[t.item]}
      picture={<Result p={p} onLight />}
      actions={<ButtonLink href={`/p/${p.id}/draw`}>See how they were picked</ButtonLink>}
    >
      <h1 className="text-[40px]">
        Only {p.yes} of {answers(p)} said it came
      </h1>
      <p>It took {needed(answers(p))}, so the {all} is going back to your buyers. This can’t be undone.</p>
      {t.upfront > 0n && <p>You still have the {first} from the start.</p>}
    </Screen>
  );
}

function Selling({ p }: { p: Preorder }) {
  const { terms: t } = p;
  const [copied, setCopied] = useState(false);
  const more = t.minimum - p.orders;

  async function share() {
    const url = `${location.origin}/p/${p.id}?buyer`;
    const text = `${t.item}. Your money’s locked until buyers say it came.`;
    if (navigator.share) return navigator.share({ title: t.item, text, url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <Screen
      ground="wall"
      top={[t.item]}
      actions={
        <>
          <div className="mb-4 flex items-center gap-3.5 rounded-box bg-white p-4 text-ink">
            <LoneDoor n={61} state="open" className="w-[58px] shrink-0" />
            <div>
              <h2 className="text-[21px]">Share this with buyers</h2>
              <p className="mt-1.5 text-base text-soft">“Your money’s locked until buyers say it came.”</p>
            </div>
          </div>
          <Button icon="share" onClick={share}>
            {copied ? "Link copied" : "Share my preorder"}
          </Button>
          <Link href={`/p/${p.id}?buyer`} className={quietLink}>
            See what buyers see
          </Link>
        </>
      }
    >
      <h1 className="text-[56px]">
        {p.orders} order{p.orders === 1 ? "" : "s"}
      </h1>
      <p className="text-lg">
        {more > 0
          ? `${more} more and it goes ahead.`
          : `It’s going ahead. ${t.places - p.orders} places left.`}
      </p>
      <Terrace taken={p.orders} places={t.places} />
    </Screen>
  );
}

function Making({ p, me }: { p: Preorder; me: Person }) {
  const client = useQueryClient();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { terms: t } = p;
  const each = t.price - t.upfront;
  const all = dollars(each * BigInt(p.orders));

  async function ask() {
    setBusy(true);
    setProblem("");
    try {
      await market().delivered(p.id, me);
      await client.invalidateQueries({ queryKey: ["preorder"] });
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  if (sure) {
    return (
      <Screen
        back={() => setSure(false)}
        actions={
          <>
            {problem && <Oops>{problem}</Oops>}
            <Button icon="finger" onClick={ask} disabled={busy}>
              {busy ? "One moment…" : "Yes, ask nine buyers"}
            </Button>
            <Button look="line" onClick={() => setSure(false)} disabled={busy}>
              Not yet
            </Button>
          </>
        }
      >
        <h1 className="pt-5 text-[42px]">Has everyone got theirs?</h1>
        <p className="text-lg">
          Nine buyers will be picked at random and asked. You only get one go, so wait until the last one
          lands.
        </p>
        <Note>
          <p>
            <b>7 or more say yes:</b> you get {all}.
          </p>
          <p>
            <b>3 or fewer:</b> buyers get it back.
          </p>
          <p>
            <b>In between:</b> we ask {secondAsk(p.orders)} more.
          </p>
        </Note>
        <p className="text-base text-soft">
          A few still in the post won’t sink you. If 9 in 10 buyers have theirs, you’ll almost always be
          paid.
        </p>
      </Screen>
    );
  }
  const days = Math.max(0, Math.round((Number(t.deliver_by) - Date.now() / 1000) / 86_400));
  return (
    <Screen
      top={[t.item]}
      actions={<Button onClick={() => setSure(true)}>They’ve all been delivered</Button>}
    >
      <h1 className="text-5xl">
        {p.orders === t.places ? `All ${t.places} sold` : `${p.orders} sold`}
      </h1>
      <p className="text-lg">Every one is already paid for. Nobody can back out.</p>
      <dl>
        <Row big label="In your account" value={dollars(t.upfront * BigInt(p.orders))} />
        <Row label="Locked for you" value={all} note="Yours once buyers say it came" />
        <Row label="Deliver by" value={day(t.deliver_by)} note={`${days} days to go`} />
      </dl>
      <svg aria-hidden viewBox="0 0 780 178" className="-mx-6 block w-[calc(100%+3rem)] max-w-none">
        <rect width={780} height={178} fill="#1B4B44" />
        {[61, 32, 63, 60, 64, 65].map((n, i) => (
          <g key={n} transform={`translate(${14 + i * 128} 20)`}>
            <Door n={n} />
          </g>
        ))}
      </svg>
    </Screen>
  );
}
