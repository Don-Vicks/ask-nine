"use client";

// Where to send it. Only the shop can read this, and it never goes on Stellar.
import { type ReactNode, useState } from "react";
import { onlyHere, sorry } from "@/lib/live";
import { useSaved } from "@/lib/saved";
import { PRETEND_SIZES } from "@/lib/pretend";
import { type Delivery, type Listing, useReady } from "@/lib/shop";
import { Wrong } from "./photo-input";
import { Button, Oops, Screen, Small } from "./ui";

export type Draft = Required<Delivery>;
export const BLANK: Draft = { name: "", address: "", phone: "", email: "", size: "" };

const LIMITS = { name: 100, address: 400, phone: 30, email: 254 };
const box =
  "mt-1 block w-full rounded-box border-[1.5px] bg-white px-4 py-3 text-[17px] font-medium outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** The same checks as the server, which only sees this once they've paid. `call` if the rider needs a number. */
function check({ name, address, phone, email, size }: Draft, sizes: string[], call: boolean) {
  const wrong: Partial<Draft> = {};
  if (sizes.length && !sizes.includes(size)) wrong.size = "Pick your size.";
  if (!name.trim()) wrong.name = "Who’s it for?";
  if (address.trim().length < 5) wrong.address = "Where should it go?";
  if (call && !phone.trim()) wrong.phone = "Add a number, so the rider can call.";
  if (phone.trim() && !/^\+?[\d\s().-]{5,}$/.test(phone.trim())) wrong.phone = "Check the phone number.";
  if (email.trim() && !/^[\w.!#$%&'*+/=?^`{|}~-]{1,64}@([a-z\d-]+\.)+[a-z]{2,63}$/i.test(email.trim())) wrong.email = "Check the email address.";
  return wrong;
}

export const tidy = ({ name, address, phone, email, size }: Draft): Delivery => ({
  name: name.trim(),
  address: address.trim(),
  ...(phone.trim() && { phone: phone.trim() }),
  ...(email.trim() && { email: email.trim() }),
  ...(size && { size }),
});

export function DeliveryForm({
  draft,
  change,
  back,
  submit,
  action,
  listing,
  sizeIsFinal = false,
  children,
}: {
  draft: Draft;
  /** What the shop said about it: its sizes, and whether a rider has to call. */
  listing: Listing | null;
  /** Orders have closed, and the shop is making the size they picked. */
  sizeIsFinal?: boolean;
  change: (draft: Draft) => void;
  back: () => void;
  submit: (to: Delivery) => Promise<unknown>;
  action: string;
  children?: ReactNode;
}) {
  const ready = useReady();
  const { me } = useSaved();
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const sizes = listing?.sizes ?? [];
  // Older ones were opened before shops were asked about delivery, and don't need a number.
  const call = !!listing?.delivery;
  const wrong = check(draft, sizes, call);

  async function go() {
    setTried(true);
    const first = Object.keys(wrong)[0];
    if (first) return document.getElementById(first)?.focus();
    setBusy(true);
    setProblem("");
    try {
      await submit(tidy(draft));
    } catch (e) {
      setProblem(sorry(e));
      setBusy(false);
    }
  }

  const field = (k: keyof typeof LIMITS, label: string, autoComplete: string, type = "text", optional = false) => {
    const shown = tried && wrong[k];
    const input = {
      id: k,
      value: draft[k],
      maxLength: LIMITS[k],
      autoComplete,
      "aria-invalid": !!shown,
      "aria-describedby": shown ? `${k}-wrong` : undefined,
      className: `${box} ${shown ? "border-tom" : "border-line"}`,
      onChange: (e: { target: { value: string } }) => change({ ...draft, [k]: e.target.value }),
    };
    return (
      <div>
        <label className="block text-[15px] font-semibold">
          {label}
          {optional && <span className="font-medium text-soft"> (optional)</span>}
          {k === "address" ? <textarea rows={4} {...input} /> : <input type={type} {...input} />}
        </label>
        {shown && <Wrong id={`${k}-wrong`}>{shown}</Wrong>}
      </div>
    );
  };

  return (
    <Screen
      back={busy ? undefined : back}
      top={busy ? [""] : undefined}
      actions={
        <>
          {problem && <Oops>{problem}</Oops>}
          <Button type="submit" form="delivery" disabled={busy}>
            {busy ? "One moment…" : action}
          </Button>
          {me && !onlyHere(me) && (
            <Small>You may be asked for your fingerprint, so nobody else can see or change this.</Small>
          )}
        </>
      }
    >
      <h1 className="text-[32px]">{sizes.length > 0 && !sizeIsFinal ? "Your size and address" : "Where should it go?"}</h1>
      {children}
      <form
        id="delivery"
        noValidate
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        {sizes.length > 0 && (
          <SizePicker
            sizes={sizes}
            guide={listing?.guide}
            value={draft.size}
            final={sizeIsFinal && sizes.includes(draft.size)}
            wrong={tried ? wrong.size : undefined}
            onChange={(size) => change({ ...draft, size })}
          />
        )}
        {field("name", "Name", "name")}
        {field("address", call ? "Address, area, nearest landmark and country" : "Full address, with the country", "street-address")}
        {call ? field("phone", "Phone or WhatsApp, so the rider can call", "tel", "tel") : field("phone", "Phone, for the delivery", "tel", "tel", true)}
        {ready.email && (
          <div className="space-y-1.5">
            {field("email", "Email", "email", "email", true)}
            <Small>So we can tell you if you’re picked to say whether it came.</Small>
          </div>
        )}
      </form>
      <Small>
        Only the shop is shown this, and only after orders close. We keep it encrypted, and 30 days after the preorder ends
        nobody can see it here any more. Ask Nine is being tested, so a made-up address is fine.
      </Small>
    </Screen>
  );
}

/** Practising needs no address, so it's just the size. */
export function PickSize({ value, back, done }: { value?: string; back: () => void; done: (size: string) => void }) {
  const [size, setSize] = useState(value ?? "");
  const [tried, setTried] = useState(false);
  return (
    <Screen
      back={back}
      actions={
        <Button
          onClick={() => {
            if (size) return done(size);
            setTried(true);
            document.getElementById("size")?.focus();
          }}
        >
          Next
        </Button>
      }
    >
      <h1 className="text-[32px]">Pick your size</h1>
      <SizePicker sizes={PRETEND_SIZES} value={size} final={false} wrong={tried && !size ? "Pick your size." : undefined} onChange={setSize} />
      <p>In a real order, this is where you’d say where to send it. Practice skips that.</p>
    </Screen>
  );
}

function SizePicker({
  sizes,
  guide,
  value,
  final,
  wrong,
  onChange,
}: {
  sizes: string[];
  /** What the sizes measure. */
  guide?: string;
  value: string;
  final: boolean;
  wrong?: string;
  onChange: (size: string) => void;
}) {
  if (final) {
    return (
      <p>
        <b>Size {value}.</b> Orders have closed, so this can’t change now.
      </p>
    );
  }
  return (
    <fieldset aria-describedby={wrong ? "size-wrong" : undefined}>
      <legend className="text-[15px] font-semibold">Your size</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {sizes.map((size, i) => (
          <label
            key={size}
            className={`flex min-h-12 min-w-14 cursor-pointer items-center justify-center rounded-box border-[1.5px] px-4 text-[17px] font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink ${
              size === value ? "border-ink bg-ink text-white" : wrong ? "border-tom" : "border-line"
            }`}
          >
            <input
              id={i ? undefined : "size"}
              type="radio"
              name="size"
              className="sr-only"
              checked={size === value}
              onChange={() => onChange(size)}
            />
            {size}
          </label>
        ))}
      </div>
      {wrong && <Wrong id="size-wrong">{wrong}</Wrong>}
      {guide && <p className="mt-2 break-words text-[15px]">{guide}</p>}
    </fieldset>
  );
}

// What's been typed but not saved lasts as long as the tab, so the phone's own
// back button doesn't lose it.
const draftKey = (id: bigint) => `ask-nine:delivery:${id}`;

export function readDraft(id: bigint): Draft {
  try {
    return { ...BLANK, ...JSON.parse(sessionStorage.getItem(draftKey(id)) ?? "{}") };
  } catch {
    return BLANK;
  }
}

export function keepDraft(id: bigint, draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(draftKey(id), JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey(id));
  } catch {
    // A private window may refuse. It's still on the screen.
  }
}

/** Whether the shop has an address, and we have an email, as far as this browser knows. */
export type Told = "nothing" | "address" | "email" | null;
const TOLD = "ask-nine:told";

/** Keeps `set` up to date when this browser saves or loses an address. */
export function onTold(set: () => void) {
  window.addEventListener(TOLD, set);
  return () => window.removeEventListener(TOLD, set);
}

const toldKey = (id: bigint, person: string) => `ask-nine:told:${id}:${person}`;

export function readTold(id: bigint, person: string): Told {
  try {
    return localStorage.getItem(toldKey(id, person)) as Told;
  } catch {
    return null;
  }
}

export function keepTold(id: bigint, person: string, told: "nothing" | "address" | "email") {
  try {
    localStorage.setItem(toldKey(id, person), told);
    // The order screen can be showing already, while the address is still on its way.
    window.dispatchEvent(new Event(TOLD));
  } catch {
    // They can still open their details and look.
  }
}
