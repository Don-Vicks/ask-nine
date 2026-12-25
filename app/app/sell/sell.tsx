"use client";

// Opening a preorder: fills in the form, picks the screen, and does the opening.
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deliversProblem, readDelivers } from "@/components/choice";
import { Fingerprint } from "@/components/fingerprint";
import { PhoneBar, Stage } from "@/components/stage";
import { Screen, useTop } from "@/components/ui";
import { readContact } from "@/lib/contact";
import { market, mustChoose, onlyHere, openMine, openOnce, sorry, topUp } from "@/lib/live";
import type { Preorder } from "@/lib/market";
import { stockPhoto } from "@/lib/photos";
import { saved, saveRun, useSaved } from "@/lib/saved";
import { getListing, saveListing, session, useReady } from "@/lib/shop";
import { readSizes } from "@/lib/sizes";
import { CheckScreen } from "./check-screen";
import { ASKED, check, EMPTY, type Form, type Left, PRACTICE, sameDeal, termsOf } from "./form";
import { FormScreen } from "./form-screen";
import { draft, lastShop, lastTime } from "./kept";
import { FirstTry, SaveDetails } from "./opened";
import { Preview } from "./parts";

/** `again` is one of the shop's own that ended, to start from. */
export function Sell({ practice, again }: { practice: boolean; again: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const { me } = useSaved();
  const ready = useReady();
  const [form, setForm] = useState<Form>(practice ? PRACTICE : EMPTY);
  // A photo takes a moment to prepare, and they may type meanwhile.
  const latest = useRef(form);
  const [left, setLeft] = useState<Left>({});
  const [step, setStep] = useState<"form" | "sign" | "check">("form");
  const [made, setMade] = useState<bigint | null>(null);
  /** An earlier try that did open, with terms they've since changed. */
  const [first, setFirst] = useState<Preorder | null>(null);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const more = useRef<HTMLDetailsElement>(null);
  useTop(step, made);

  // The phone's own back button leaves this page. What they typed should still be here after.
  const [fetching, setFetching] = useState(!!again);
  useEffect(() => {
    if (practice) return;
    const { opened, by, older, ...typed } = draft.read();
    const fill = (part: Partial<Form>) => {
      latest.current = { ...latest.current, ...lastShop.read(), ...part };
      setForm(latest.current);
    };
    let left = false;
    async function start() {
      if (opened && by === saved().me?.address) {
        setFetching(true);
        const id = BigInt(opened);
        // They may have added its details on its own page since.
        const [has, first] = await Promise.all([
          getListing(id).catch(() => null),
          older ? market().preorder(id).catch(() => null) : null,
        ]);
        if (left) return;
        if (!has) {
          // It opened, but this page closed before its details were saved.
          fill(typed);
          return first ? setFirst(first) : setMade(id);
        }
        draft.clear();
      } else if (!opened && (typed.again ?? "") === again) return fill(typed);
      if (!again) return fill({});
      setFetching(true);
      try {
        const { part, whole } = await lastTime(again);
        if (left) return;
        fill(part);
        if (!whole) setProblem("We couldn’t bring back the sizes, delivery and description. Fill those in here, or reload to try again.");
      } catch {
        if (left) return;
        fill({});
        setProblem("We couldn’t bring back the last one. Fill it in here, or reload to try again.");
      }
    }
    void start().finally(() => !left && setFetching(false));
    return () => {
      left = true;
    };
  }, [practice, again]);
  function change(part: Partial<Form>) {
    const next = { ...latest.current, ...part };
    latest.current = next;
    setForm(next);
    if (!practice) draft.write(next);
  }

  // Without somewhere to keep them, there's no asking for a photo or who pays for delivery. Until we
  // know, they're there, so the page doesn't move under someone typing.
  const details = !practice && (ready.store || !ready.known);
  const wrong = check(form, details, deliversProblem(form.delivers));
  const terms = termsOf(form, practice);
  const locked = terms.price - terms.upfront;
  const sizes = readSizes(form.sizes);
  const listing = {
    description: form.description.trim(),
    ...(form.photo && { photo: form.photo }),
    ...(sizes.length && { sizes, guide: form.guide.trim() }),
    delivery: readDelivers(form.delivers),
    contact: readContact(form.contact),
    ...(ready.email && form.email.trim() && { email: form.email.trim() }),
  };

  function next() {
    const first = ASKED.find((k) => wrong[k]);
    if (!first) {
      setProblem("");
      if (!mustChoose(saved(), practice)) return setStep("check");
      // Practice needs no fingerprint: a throwaway account in this browser will do.
      if (practice) {
        setBusy("Opening your account…");
        return void openMine("browser", true)
          .then(() => setStep("check"), () => setStep("sign"))
          .finally(() => setBusy(""));
      }
      return setStep("sign");
    }
    setLeft(Object.fromEntries(ASKED.map((k) => [k, true])));
    const input = document.getElementById(first);
    if (more.current?.contains(input)) more.current.open = true;
    input?.focus();
  }

  async function open() {
    setBusy("Opening…");
    setProblem("");
    try {
      // Phones only ask for a fingerprint soon after a tap, so this one can't wait
      // until after. If it doesn't work, the preorder still can.
      if (details) await session(me!).catch(() => {});
      // The bond is practice money too, while Ask Nine is on a test network.
      if (terms.bond > 0n) await topUp(me!, terms.bond * BigInt(terms.places));
      const full = { ...terms, seller: me!.address, token: market().chain.network.token };
      const { id, before } = practice ? { ...(await market().create(me!, terms)), before: null } : await openOnce(me!, full);
      saveRun(id, { practice, seller: "me", fillTo: 0 });
      const older = !!before && !sameDeal(before.terms, full);
      if (!practice) {
        lastShop.write({ shop: form.shop, contact: form.contact });
        if (details) draft.write({ ...form, opened: String(id), by: me!.address, older });
        else draft.clear();
      }
      if (older) {
        setBusy("");
        return setFirst(before);
      }
      if (!details) return router.push(`/p/${id}`);
      setMade(id);
      await tell(id);
    } catch (e) {
      const said = sorry(e);
      const unsure = !practice && said.startsWith("Stellar is slow right now, so");
      setProblem(unsure ? "We’re not sure it opened. Try again: if it did, you’ll go to it, and there won’t be a second one." : said);
      setBusy("");
    }
  }

  /** The preorder is open by now, so trying this again never makes a second one. */
  async function tell(id: bigint) {
    setBusy("Saving…");
    setProblem("");
    try {
      // If there's one already, it's this one, or something they've added since.
      if (!(await getListing(id))) await saveListing(me!, id, listing);
      draft.clear();
      await client.invalidateQueries({ queryKey: ["listing", String(id)] });
      router.push(`/p/${id}`);
    } catch (e) {
      setProblem(sorry(e));
      setBusy("");
    }
  }

  const preview = (
    <Preview
      item={terms.item}
      shop={terms.shop}
      photo={form.photo || (practice ? stockPhoto(terms.item, 1400) : null)}
      own={!!form.photo}
      money={wrong.price || wrong.share ? null : { upfront: terms.upfront, locked }}
    />
  );

  if (fetching) {
    return (
      <Stage steps={<PhoneBar selling />}>
        <Screen>
          <h1 className="text-[32px]">Bringing back the last one…</h1>
        </Screen>
      </Stage>
    );
  }

  if (first && made === null) {
    const { id, terms: t } = first;
    return (
      <Stage>
        <FirstTry
          terms={t}
          go={() => {
            // What's typed here may be about something else by now, so it stays for the next one.
            if (details && t.item !== terms.item) draft.write(form);
            if (!details || t.item !== terms.item) return router.push(`/p/${id}`);
            setMade(id);
            void tell(id);
          }}
        />
      </Stage>
    );
  }

  if (made !== null) {
    return (
      <Stage picture={preview}>
        <SaveDetails id={made} busy={busy} problem={problem} again={() => tell(made)} />
      </Stage>
    );
  }

  if (step === "sign") {
    return (
      <Stage picture={preview}>
        <Fingerprint back={() => setStep("form")} done={() => setStep("check")}>
          There’s no password. You’ll use your fingerprint or face to open a preorder, and to say when it’s delivered.
        </Fingerprint>
      </Stage>
    );
  }

  if (step === "check") {
    return (
      <Stage picture={preview}>
        <CheckScreen {...{ form, terms, listing, practice, details, busy, problem, open }} noFinger={practice || !me || onlyHere(me)} back={() => setStep("form")} />
      </Stage>
    );
  }

  return (
    <Stage steps={<PhoneBar practice={practice} selling />} picture={preview}>
      <FormScreen {...{ form, change, terms, wrong, left, setLeft, more, practice, details, ready, busy, problem, next }} />
    </Stage>
  );
}
