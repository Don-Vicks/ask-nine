"use client";

// Changing what buyers see, once it's open.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { contactProblem, readContact } from "@/lib/contact";
import { sorry } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { type Listing, photoUrl, saveListing, useListing } from "@/lib/shop";
import { readSizes, sizesProblem } from "@/lib/sizes";
import { type DeliversDraft, DeliversInput, deliversProblem, readDelivers } from "../choice";
import { ContactInput, DescriptionInput, GuideInput, PhotoInput, SizesInput } from "../photo-input";
import { Button, Oops, Screen, Small } from "../ui";

/** People have paid for what it says, so only how to reach the shop can change. */
export const fixed = (p: Preorder, listing: Listing | null) => p.orders > 0 && !!listing;

export function EditListing({ p, me, back }: { p: Preorder; me: Person; back: () => void }) {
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
