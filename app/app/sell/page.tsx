"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/doors";
import { Fingerprint } from "@/components/fingerprint";
import { Button, day, Note, Oops, Row, Screen } from "@/components/ui";
import { Stage } from "@/components/stage";
import { dates, market, PRACTICE_ANSWER_SECS, sorry } from "@/lib/live";
import { DOLLAR, dollars } from "@/lib/market";
import { saveRun, useSaved } from "@/lib/saved";

const START = {
  shop: "Northgate Goods",
  item: "Harbour rain jacket",
  price: "50",
  places: "20",
  minimum: "20",
  orderDays: "14",
  deliverDays: "56",
  share: "30",
};

export default function Sell() {
  const router = useRouter();
  const { me } = useSaved();
  const [form, setForm] = useState(START);
  const [step, setStep] = useState<"form" | "sign" | "check">("form");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const n = Object.fromEntries(
    Object.entries(form).map(([k, v]) => [k, Number(v)]),
  ) as Record<keyof typeof form, number>;
  const price = BigInt(Math.round((n.price || 0) * 100)) * (DOLLAR / 100n);
  const upfront = (price * BigInt(Math.round(n.share || 0))) / 100n;
  const terms = {
    item: form.item.trim(),
    shop: form.shop.trim(),
    price,
    upfront,
    places: n.places,
    minimum: n.minimum,
    ...dates(n.orderDays || 1, n.deliverDays || 2, PRACTICE_ANSWER_SECS),
  };
  const wrong = check(form, n);

  async function open() {
    setBusy(true);
    setProblem("");
    try {
      const { id } = await market().create(me!, terms);
      saveRun(id, { practice: true, seller: "me", fillTo: 0 });
      router.push(`/p/${id}`);
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  if (step === "sign") {
    return (
      <Stage>
        <Fingerprint back={() => setStep("form")} done={() => setStep("check")}>
          There’s no password. You’ll use it to open a preorder, and to say when it’s delivered.
        </Fingerprint>
      </Stage>
    );
  }

  if (step === "check") {
    const locked = price - upfront;
    return (
      <Stage>
        <Screen
          back={() => setStep("form")}
          actions={
            <>
              {problem && <Oops>{problem}</Oops>}
              <Button icon="finger" onClick={open} disabled={busy}>
                {busy ? "Opening…" : "Open for orders"}
              </Button>
            </>
          }
        >
          <h1 className="text-4xl">Look right?</h1>
          <p>You can’t change it later.</p>
          <dl>
            <Row big label={terms.item} value={dollars(price)} />
            <Row label="How many" value={terms.places} note={`Goes ahead at ${terms.minimum}`} />
            <Row
              label="You get to make it"
              value={`${dollars(upfront)} each`}
              note={`Once ${terms.minimum} people order`}
            />
            <Row label="You get when it arrives" value={`${dollars(locked)} each`} note="Once buyers say it came" />
            <Row
              label="Deliver by"
              value={day(terms.deliver_by)}
              note={`After ${day(terms.deliver_by + terms.grace)}, buyers get ${dollars(locked)} back`}
            />
          </dl>
        </Screen>
      </Stage>
    );
  }

  const field = (k: keyof typeof START, label: string, extra?: { suffix?: string; text?: boolean }) => (
    <label className="block text-[15px] font-semibold">
      {label}
      <span className="mt-1 flex h-[50px] items-center rounded-box border-2 border-ink bg-white px-3.5 text-lg focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-tom">
        {k === "price" && "$"}
        <input
          className="w-full min-w-0 bg-transparent font-semibold outline-none"
          value={form[k]}
          inputMode={extra?.text ? "text" : "decimal"}
          maxLength={extra?.text ? 60 : 6}
          onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        />
        {extra?.suffix}
      </span>
    </label>
  );
  const places = BigInt(Number.isInteger(n.places) ? n.places : 0);

  return (
    <Stage>
      <Screen
        top={[
          <span key="logo" className="sm:hidden">
            <Logo />
          </span>,
        ]}
        actions={
          <>
            {wrong && <Oops>{wrong}</Oops>}
            <Button disabled={!!wrong} onClick={() => setStep(me ? "check" : "sign")}>
              Next
            </Button>
          </>
        }
      >
        <h1 className="text-4xl">What are you selling?</h1>
        {field("item", "Item", { text: true })}
        {field("shop", "Your shop", { text: true })}
        <div className="grid grid-cols-2 gap-x-3 gap-y-3.5">
          {field("price", "Price")}
          {field("places", "How many")}
        </div>
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">
            More options
          </summary>
          <div className="grid grid-cols-2 gap-x-3 gap-y-3.5 pt-2">
            {field("orderDays", "Take orders for", { suffix: "days" })}
            {field("deliverDays", "Deliver within", { suffix: "days" })}
            {field("minimum", "Fewest orders")}
            {field("share", "Paid up front", { suffix: "%" })}
          </div>
        </details>
        {!wrong && (
          <Note>
            <p>
              Sell all {form.places} and you get <b>{dollars(upfront * places)} to make them</b>, then{" "}
              <b>{dollars((price - upfront) * places)} when they arrive</b>.
            </p>
          </Note>
        )}
      </Screen>
    </Stage>
  );
}

function check(form: typeof START, n: Record<keyof typeof START, number>) {
  const whole = (x: number) => Number.isInteger(x);
  if (!form.item.trim() || !form.shop.trim()) return "Say what it is and who’s selling it.";
  if (!(n.price >= 1 && n.price <= 10_000)) return "The price can be $1 to $10,000.";
  if (!whole(n.places) || n.places < 20 || n.places > 200) return "You can have 20 to 200 places.";
  if (!whole(n.minimum) || n.minimum < 20 || n.minimum > n.places)
    return "It can go ahead at 20 orders or more, up to the number of places.";
  if (!whole(n.share) || n.share < 0 || n.share > 50) return "You can take up to 50% at the start.";
  if (!whole(n.orderDays) || n.orderDays < 1 || n.orderDays > 90) return "You can take orders for 1 to 90 days.";
  if (!whole(n.deliverDays) || n.deliverDays <= n.orderDays || n.deliverDays > n.orderDays + 180)
    return "Deliver after orders close, and within 180 days of that.";
  return "";
}
