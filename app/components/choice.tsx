"use client";

import type { ReactNode } from "react";
import { type Delivers, LONGEST_DELIVERS } from "@/lib/shop";
import { OneLine, Wrong } from "./photo-input";

/** One question with a few answers, and none of them picked for you. */
export function Choices<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  wrong,
}: {
  /** Goes on the first answer, so a missing one can be jumped to. */
  id: string;
  label: string;
  value: T | "";
  options: { value: T; title: string; more?: ReactNode }[];
  onChange: (value: T) => void;
  wrong?: string;
}) {
  return (
    <fieldset aria-describedby={wrong ? `${id}-wrong` : undefined}>
      <legend className="mb-1 text-[15px] font-semibold">{label}</legend>
      <div className="space-y-2.5">
        {options.map((o, i) => (
          <label
            key={o.value}
            className={`flex min-h-[54px] cursor-pointer items-start gap-3 rounded-box border-[1.5px] px-4 py-3.5 text-base has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${value === o.value ? "border-ink" : wrong ? "border-tom" : "border-line"}`}
          >
            <input
              id={i ? undefined : id}
              type="radio"
              name={id}
              className="mt-0.5 size-5 shrink-0 accent-ink outline-none focus-visible:shadow-none"
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            <span className="min-w-0">
              <span className="block font-semibold">{o.title}</span>
              {o.more}
            </span>
          </label>
        ))}
      </div>
      {wrong && <Wrong id={`${id}-wrong`}>{wrong}</Wrong>}
    </fieldset>
  );
}

/** Who pays the rider. `included` is null until the shop has said. */
export type DeliversDraft = { included: boolean | null; note: string };

export const deliversProblem = ({ included, note }: DeliversDraft) =>
  included === false && !note.trim() ? "Say roughly how much, and where to." : undefined;

/** What to send our server, or nothing if the shop hasn't said. */
export const readDelivers = ({ included, note }: DeliversDraft): Delivers | undefined =>
  included === null ? undefined : { included, note: note.trim() };

export function DeliversInput({
  value,
  onChange,
  wrong,
  wrongNote,
}: {
  value: DeliversDraft;
  onChange: (value: DeliversDraft) => void;
  wrong?: string;
  wrongNote?: string;
}) {
  const { included, note } = value;
  return (
    <div className="space-y-3.5">
      <Choices
        id="delivers"
        label="Delivery"
        value={included === null ? "" : included ? "included" : "buyer"}
        options={[
          { value: "included", title: "Included in the price" },
          { value: "buyer", title: "Buyer pays the rider" },
        ]}
        // The two notes answer different questions, so one can't stand in for the other.
        onChange={(who) => onChange({ included: who === "included", note: (who === "included") === included ? note : "" })}
        wrong={wrong}
      />
      {included !== null && (
        <OneLine
          id="deliversNote"
          label={included ? "Where you deliver to" : "Roughly how much, and where to"}
          hint={included ? "Anywhere in Lagos" : "about ₦3,000 in Lagos"}
          longest={LONGEST_DELIVERS}
          optional={included}
          autoCapitalize="sentences"
          value={note}
          onChange={(typed) => onChange({ included, note: typed })}
          wrong={wrongNote}
        />
      )}
    </div>
  );
}
