"use client";

// Who gets what: the shop's list once orders have closed. It goes by name and
// never by place number, so it can't show the shop who was picked to answer.
import { useState } from "react";
import type { Preorder } from "@/lib/market";
import { type Delivery, useSizes } from "@/lib/shop";
import { countSizes } from "@/lib/sizes";
import { Button, Note, Oops, Screen, Small } from "./ui";

export function ToSend({ p, list, back }: { p: Preorder; list: Delivery[]; back: () => void }) {
  const { sizes } = useSizes(p.id);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");
  const missing = p.orders - list.length;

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
      <h1 className="text-[32px]">Who to send them to</h1>
      {missing > 0 && (
        <Note>
          <p>
            <b>
              {missing} {missing === 1 ? "buyer hasn’t" : "buyers haven’t"} given an address yet.
            </b>{" "}
            Look again before you send them out.
          </p>
        </Note>
      )}
      {sizes.length > 0 && <CuttingList sizes={sizes} list={list} />}
      <ul>
        {list.map((d, i) => (
          <li key={i} className="flex items-start justify-between gap-4 border-b border-rule py-3.5 last:border-0">
            <span className="min-w-0 break-words">
              <b>{d.name}</b>
              <span className="block whitespace-pre-line">{d.address}</span>
              {d.phone && <span className="block">{d.phone}</span>}
            </span>
            {d.size && <span className="shrink-0 rounded-[10px] bg-wall px-3 py-1 font-semibold">{d.size}</span>}
          </li>
        ))}
      </ul>
      {list.length > 0 && <Small>Only use these to send the orders.</Small>}
    </Screen>
  );
}

function CuttingList({ sizes, list }: { sizes: string[]; list: Delivery[] }) {
  const unknown = list.filter((d) => !d.size).length;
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
function spreadsheet(list: Delivery[], sized: boolean) {
  const cell = (s = "") => `"${(/^\s*[=+\-@]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
  const row = (d: Delivery) => [d.name, ...(sized ? [d.size] : []), d.address, d.phone];
  const rows = [["Name", ...(sized ? ["Size"] : []), "Address", "Phone"], ...list.map(row)];
  // The first character tells Excel it isn't only English letters.
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}`;
}
