"use client";

import { type ReactNode, useRef, useState } from "react";
import { PRACTICE_ANSWER_SECS } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { isExample, stockPhoto } from "@/lib/photos";
import { photoUrl, useListing, useSizes } from "@/lib/shop";
import { Parcel } from "./parcels";

type Item = Pick<Preorder, "id" | "terms">;

/** The seller's photo, or one of ours on our own examples. `known` is false until we've found out. */
function usePicture({ id, terms: { item, shop, answer_secs } }: Item, width: number) {
  const listing = useListing(id);
  const { known } = useSizes(id);
  const [broken, setBroken] = useState(false);
  const theirs = !!listing?.photo;
  // Nobody can add a photo to a practice one, so there's nothing to wait for.
  const settled = known || answer_secs <= BigInt(PRACTICE_ANSWER_SECS);
  // Only one of our own examples may borrow a photo, and it says so.
  const stock = settled && isExample(shop, answer_secs, PRACTICE_ANSWER_SECS) ? stockPhoto(item, width) : null;
  return {
    src: broken ? null : theirs ? photoUrl(id) : stock,
    example: !theirs,
    alt: theirs ? item : `${item}, an example photo`,
    known: settled,
    onError: () => setBroken(true),
  };
}

/** The seller's photo, or a parcel if there isn't one. Fills whatever it's put in. A big one opens. */
export function ItemPicture({ p, small = false }: { p: Item; small?: boolean }) {
  const { src, example, alt, known, onError } = usePicture(p, small ? 200 : 1400);
  if (!known) return <span className="block h-full w-full bg-wall" />;
  if (!src) {
    return (
      <span className="flex h-full w-full items-center justify-center bg-wall">
        <Parcel state="shut" className={small ? "h-1/2" : "h-2/5 max-h-52"} />
      </span>
    );
  }
  if (small) {
    return <img src={src} alt={alt} onError={onError} className={`h-full w-full object-cover ${example ? "object-top" : ""}`} />;
  }
  return (
    <Opens src={src} alt={alt}>
      {/* A shop's own photo is shown whole. Ours are already framed on the clothes. */}
      <img src={src} alt={alt} onError={onError} className={`h-full w-full bg-wall ${example ? "object-cover object-top" : "object-contain"}`} />
      {example && (
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[13px] font-semibold text-ink">
          Example photo
        </span>
      )}
    </Opens>
  );
}

/** Tap it to see the whole photo, as big as the screen. */
function Opens({ src, alt, children }: { src: string; alt: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`${alt}. See the whole photo`}
        className="relative block h-full w-full focus-visible:-outline-offset-3"
        onClick={() => {
          setOpen(true);
          box.current?.showModal();
        }}
      >
        {children}
      </button>
      <dialog
        ref={box}
        aria-label={alt}
        onClose={() => setOpen(false)}
        onClick={() => box.current?.close()}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink p-0"
      >
        {open && <img src={src} alt={alt} className="h-full w-full object-contain" />}
        <button type="button" className="absolute right-4 top-4 min-h-11 rounded-full bg-white px-5 text-[15px] font-semibold text-ink">
          Close
        </button>
      </dialog>
    </>
  );
}

/** The product across the top of a phone. A wide screen has it alongside already. */
export function ItemBanner({ p, short }: { p: Preorder; /** There's a warning under it that has to be seen. */ short: boolean }) {
  const { src, known } = usePicture(p, 1400);
  return (
    <div className={`${short || (known && !src) ? "h-[250px]" : "h-[340px]"} shrink-0 overflow-hidden sm:rounded-[24px] lg:hidden`}>
      <ItemPicture p={p} />
    </div>
  );
}

/** The clothes themselves, on the screens after someone has ordered. Nothing if there's no photo. */
export function ItemThumb({ p, className = "size-24" }: { p: Item; className?: string }) {
  const { src, example, alt, known, onError } = usePicture(p, 400);
  if (known && !src) return null;
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-[14px] bg-wall ${className}`}>
      {src && (
        <Opens src={src} alt={alt}>
          <img src={src} alt={alt} onError={onError} className="h-full w-full object-cover object-top" />
          {example && (
            <span className="absolute bottom-1 left-1 rounded-full bg-white/90 px-1.5 text-[11px] font-semibold leading-[18px] text-ink">
              Example
            </span>
          )}
        </Opens>
      )}
    </span>
  );
}

/** What this is about, in one line, on screens where something else is the point. */
export const ItemLine = ({ p, big = false }: { p: Preorder; /** Show the clothes properly. */ big?: boolean }) => (
  <span className="flex min-w-0 items-center gap-3">
    {big ? (
      <ItemThumb p={p} className="size-20" />
    ) : (
      <span className="size-11 shrink-0 overflow-hidden rounded-[12px] bg-wall lg:hidden">
        <ItemPicture p={p} small />
      </span>
    )}
    <span className="min-w-0 leading-tight">
      <span className="block break-words">{p.terms.item}</span>
      <span className="block break-words text-[14px] font-normal text-soft">{p.terms.shop}</span>
    </span>
  </span>
);

/** For a buyer who's been picked: what they ordered, and which one they are. */
export const YouWerePicked = ({ p, n, size }: { p: Preorder; n: number; size?: string }) => (
  <div className="px-6 pt-5">
    <div className="flex items-center gap-4 rounded-[22px] bg-sun p-3.5 leading-tight">
      <ItemThumb p={p} />
      <span className="min-w-0">
        <b className="block text-[22px] font-semibold tracking-[-0.025em]">You were picked</b>
        You’re buyer {n}
        {size && `. You ordered size ${size}`}
      </span>
      <Parcel state="asked" className="ml-auto h-12 shrink-0" />
    </div>
  </div>
);
