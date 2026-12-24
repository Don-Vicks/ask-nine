"use client";

import { useId, useState } from "react";

const LONGEST_SIDE = 1200;
const MOST_CHARACTERS = 300_000;

/** Redraws a photo small enough to send. Redrawing also drops what the camera wrote in it, like where it was taken. */
export async function shrink(file: Blob) {
  const photo = await createImageBitmap(file);
  let scale = Math.min(1, LONGEST_SIDE / Math.max(photo.width, photo.height));
  try {
    for (; ; scale *= 0.75) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(photo.width * scale));
      canvas.height = Math.max(1, Math.round(photo.height * scale));
      const pen = canvas.getContext("2d")!;
      // A see-through picture would turn black as a JPEG.
      pen.fillStyle = "#ffffff";
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(photo, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.7, 0.55]) {
        const url = canvas.toDataURL("image/jpeg", quality);
        if (url.length < MOST_CHARACTERS) return url;
      }
    }
  } finally {
    photo.close();
  }
}

/**
 * Picks one photo and shows it. `value` is a JPEG data URL, or the address of one
 * that's already `saved`. That can be swapped for another, but not taken away.
 */
export function PhotoInput({
  value,
  saved = "",
  onChange,
}: {
  value: string;
  saved?: string;
  onChange: (photo: string) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem("");
    try {
      onChange(await shrink(file));
    } catch {
      setProblem("That picture won’t open here. Try a JPEG or PNG.");
    }
    setBusy(false);
  }

  return (
    <div className="text-[15px] font-semibold">
      <p id={`${id}-label`}>
        Photo <span className="font-medium text-soft">(optional)</span>
      </p>
      {value && <img src={value} alt="Your photo" className="mt-1 h-44 w-full rounded-box bg-wall object-contain" />}
      <div className="mt-1 flex items-center gap-5">
        <label className="flex min-h-14 flex-1 cursor-pointer items-center justify-center rounded-box border-[1.5px] border-dashed border-line bg-wall px-4 text-base font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
          {busy ? "One moment…" : value ? "Choose another" : "Add a photo"}
          <input
            type="file"
            // Named types make an iPhone hand over a JPEG instead of its own format.
            accept="image/jpeg,image/png,image/webp"
            aria-labelledby={`${id}-label`}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {value !== saved && (
          <button type="button" className="min-h-12 px-2 underline underline-offset-4" onClick={() => onChange("")}>
            Remove
          </button>
        )}
      </div>
      {problem && <Wrong>{problem}</Wrong>}
    </div>
  );
}

export const MOST_WORDS = 600;

export function DescriptionInput({ value, onChange }: { value: string; onChange: (words: string) => void }) {
  return (
    <label className="block text-[15px] font-semibold">
      Description <span className="font-medium text-soft">(optional)</span>
      <textarea
        className="mt-1 block w-full rounded-box border-[1.5px] border-line bg-white px-4 py-3 text-[17px] font-normal leading-snug placeholder:text-soft/80"
        rows={3}
        maxLength={MOST_WORDS}
        placeholder="Colours, how it fits, what it’s made of"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

type Typed = { value: string; onChange: (typed: string) => void; wrong?: string };

function OneLine({ id, label, hint, longest, note, value, onChange, wrong }: Typed & { id: string; label: string; hint: string; longest: number; note?: string }) {
  return (
    <div>
      <label className="block text-[15px] font-semibold">
        {label} <span className="font-medium text-soft">(optional)</span>
        <input
          id={id}
          className={`mt-1 block h-[54px] w-full rounded-box border-[1.5px] bg-white px-4 text-[17px] font-medium placeholder:font-normal placeholder:text-soft/80 ${wrong ? "border-tom" : "border-line"}`}
          maxLength={longest}
          autoComplete="off"
          autoCapitalize="none"
          placeholder={hint}
          value={value}
          aria-invalid={!!wrong}
          aria-describedby={wrong ? `${id}-wrong` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      {wrong ? <Wrong id={`${id}-wrong`}>{wrong}</Wrong> : note && <p className="mt-1.5 text-[14px] text-soft">{note}</p>}
    </div>
  );
}

/** Typed as a list, with commas. Buyers pick one of them. */
export const SizesInput = (typed: Typed) => <OneLine id="sizes" label="Sizes" hint="S, M, L, XL" longest={160} {...typed} />;

export const ContactInput = (typed: Typed) => (
  <OneLine
    id="contact"
    label="WhatsApp or Instagram"
    hint="+234 801 234 5678 or @yourshop"
    longest={120}
    note="So buyers can ask you things. Anyone with the link sees it."
    {...typed}
  />
);

/** What's wrong with one field, right under it. */
export const Wrong = ({ id, children }: { id?: string; children: string }) => (
  <span id={id} role="alert" className="mt-1.5 block text-[15px] font-semibold leading-snug text-tom">
    {children}
  </span>
);
