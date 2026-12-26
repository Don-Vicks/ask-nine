"use client";

// Who gets what: the shop's list, once orders have closed and it has opened. It goes by name and
// never by place number, so it can't show the shop who was picked to answer.
import { useState } from "react";
import { contactLink, readNumber } from "@/lib/contact";
import type { Preorder } from "@/lib/market";
import { sorry } from "@/lib/live";
import { PRETEND_SIZES } from "@/lib/pretend";
import { type Delivery, type Parcel, useSizes } from "@/lib/shop";
import { countSizes } from "@/lib/sizes";
import { Icon } from "./icons";
import type { Parcels } from "./seller/shared";
import { Button, day, Note, Oops, Screen, Small } from "./ui";

export function ToSend({
  p,
  parcels: { list: given, here, tick },
  practice,
  back,
}: {
  p: Preorder;
  parcels: Parcels;
  practice: boolean;
  back: () => void;
}) {
  const saved = useSizes(p.id).sizes;
  const sizes = practice ? PRETEND_SIZES : saved;
  // Once buyers are being asked, it's only there to look things up. Who said theirs hasn't come would
  // tell a shop who to lean on.
  const open = p.status === "Open";
  // Until then, they need the shop first.
  const list = open ? [...(given ?? [])].sort((a, b) => Number(b.late) - Number(a.late)) : (given ?? []);
  const [saving, setSaving] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");
  const missing = p.orders - list.length;
  const waiting = list.filter((d) => !d.sent).map((d) => d.ref);

  async function mark(refs: string[], sent: boolean) {
    setSaving(refs);
    setProblem("");
    try {
      await tick(refs, sent);
    } catch (e) {
      setProblem(sorry(e));
    }
    setSaving([]);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        list.map((d) => [d.name, d.size && `Size ${d.size}`, d.address, d.phone].filter(Boolean).join("\n")).join("\n\n"),
      );
      setCopied(true);
    } catch {
      setProblem("This browser won’t copy. Download the list instead.");
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([spreadsheet(list, sizes.length > 0)], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `orders-${p.id}.csv`;
    link.click();
    // Some browsers are still reading it when click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <Screen
      back={back}
      actions={
        list.length > 0 && (
          <>
            {problem && <Oops>{problem}</Oops>}
            <Button onClick={copy}>{copied ? "Copied" : "Copy all"}</Button>
            <Button look="line" onClick={download}>
              Download as a spreadsheet
            </Button>
          </>
        )
      }
    >
      <h1 className="text-[32px]">
        {!open ? "Who ordered" : waiting.length === list.length ? "Who to send them to" : `${list.length - waiting.length} of ${p.orders} sent`}
      </h1>
      {practice && <p>These are made-up buyers. Yours would be here within about an hour of orders closing.</p>}
      <Arrived p={p} list={list} here={here} />
      {missing > 0 && open && (
        <Note>
          <p>
            <b>
              {missing} {missing === 1 ? "buyer hasn’t" : "buyers haven’t"} given an address yet.
            </b>{" "}
            Look again before you send them out.
          </p>
        </Note>
      )}
      {sizes.length > 0 && <CuttingList sizes={sizes} list={list} orders={p.orders} />}
      {list.length > 0 && open && <p>Tick each one when you send it. That buyer hears it’s on the way.</p>}
      <ul>
        {list.map((d) => (
          <li key={d.ref} className="flex items-start gap-3 border-b border-rule py-3.5 last:border-0">
            {open && (
              <button
                type="button"
                role="checkbox"
                aria-checked={!!d.sent}
                aria-label={`Sent to ${d.name}`}
                disabled={saving.length > 0}
                onClick={() => mark([d.ref], !d.sent)}
                className="-m-2 flex size-11 shrink-0 items-center justify-center"
              >
                <span
                  className={`flex size-7 items-center justify-center rounded-[9px] border-[1.5px] ${d.sent ? "border-yes bg-yes text-white" : "border-line"} ${saving.includes(d.ref) ? "opacity-40" : ""}`}
                >
                  {d.sent && <Icon name="tick" size={18} />}
                </span>
              </button>
            )}
            <span className="min-w-0 flex-1 break-words">
              <b>{d.name}</b>
              {d.sent && <span className="text-[15px] text-soft"> · sent {day(BigInt(d.sent))}</span>}
              {open && d.late && <span className="block font-semibold text-tom">Not yet: they say it hasn’t come</span>}
              <span className="block whitespace-pre-line">{d.address}</span>
              {d.phone && <Reach p={p} name={d.name} phone={d.phone} />}
            </span>
            {d.size && <span className="shrink-0 rounded-[10px] bg-wall px-3 py-1 font-semibold">{d.size}</span>}
          </li>
        ))}
      </ul>
      {waiting.length > 0 && open && (
        <Button look="line" onClick={() => mark(waiting, true)} disabled={saving.length > 0}>
          {waiting.length === list.length ? "Mark them all as sent" : `Mark the other ${waiting.length} as sent`}
        </Button>
      )}
      {list.length > 0 && !practice && <Small>Only use these to send the orders.</Small>}
    </Screen>
  );
}

/** How many say theirs has come. Only ever a total: a shop mustn't lean on anyone over it. */
export function Arrived({ p, list, here }: { p: Preorder; list: Parcel[]; here: number }) {
  const late = list.filter((d) => d.late).length;
  if (p.status !== "Open" || (!here && !late)) return null;
  return (
    <p>
      <b>
        {here} of {p.orders} say theirs came.
      </b>
      {late > 0 && ` ${late} ${late === 1 ? "says it hasn’t" : "say it hasn’t"} yet.`}
    </p>
  );
}

function Reach({ p, name, phone }: { p: Preorder; name: string; phone: string }) {
  const chat = contactLink(readNumber(phone), `Hi, this is ${p.terms.shop} about your ${p.terms.item}.`);
  const link = "inline-flex min-h-11 items-center underline underline-offset-4";
  return (
    <span className="flex flex-wrap gap-x-5">
      <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={link}>
        {phone}
      </a>
      {chat && (
        <a href={chat.href} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${name}`} className={`${link} font-semibold`}>
          WhatsApp
        </a>
      )}
    </span>
  );
}

export function CuttingList({ sizes, list, orders }: { sizes: string[]; list: Delivery[]; orders: number }) {
  // With the ones who haven't given an address, so it always adds up to every order.
  const unknown = orders - list.filter((d) => d.size).length;
  return (
    <section aria-labelledby="to-make">
      <h2 id="to-make" className="mb-2 text-[20px]">
        How many of each size
      </h2>
      <ul className="flex flex-wrap gap-2">
        {countSizes(sizes, list).map(({ size, count }) => (
          <li key={size} className={`min-w-[68px] rounded-[14px] px-3.5 py-2.5 ${count ? "bg-sun" : "bg-wall text-soft"}`}>
            <span className="block text-[14px] font-medium leading-tight">{size}</span>
            <b className="block text-[24px] leading-tight tracking-[-0.03em]">{count}</b>
          </li>
        ))}
      </ul>
      {unknown > 0 && (
        <p className="mt-2 text-base">
          {unknown} {unknown === 1 ? "buyer hasn’t" : "buyers haven’t"} picked a size.
        </p>
      )}
    </section>
  );
}

/** A buyer could type something a spreadsheet would run. A quote mark in front makes it plain words. */
function spreadsheet(list: Parcel[], sized: boolean) {
  const cell = (s = "") => `"${(/^\s*[=+\-@]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
  const row = (d: Parcel) => [d.name, ...(sized ? [d.size] : []), d.address, d.phone, d.sent ? "Yes" : ""];
  const rows = [["Name", ...(sized ? ["Size"] : []), "Address", "Phone", "Sent"], ...list.map(row)];
  // The first character tells Excel it isn't only English letters.
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}`;
}
