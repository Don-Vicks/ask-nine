"use client";

// Where to send it. Only the shop can read this, and it never goes on Stellar.
import { type ReactNode, useState } from "react";
import { onlyHere, sorry } from "@/lib/live";
import { useSaved } from "@/lib/saved";
import { type Delivery, useReady } from "@/lib/shop";
import { Wrong } from "./photo-input";
import { Button, Oops, Screen, Small } from "./ui";

export type Draft = Required<Delivery>;
export const BLANK: Draft = { name: "", address: "", phone: "", email: "" };

const LIMITS = { name: 100, address: 400, phone: 30, email: 254 };
const box =
  "mt-1 block w-full rounded-box border-[1.5px] bg-white px-4 py-3 text-[17px] font-medium outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** The same checks as the server, which only sees this once they've paid. */
function check({ name, address, phone, email }: Draft) {
  const wrong: Partial<Draft> = {};
  if (!name.trim()) wrong.name = "Who’s it for?";
  if (address.trim().length < 5) wrong.address = "Where should it go?";
  if (phone.trim() && !/^\+?[\d\s().-]{5,}$/.test(phone.trim())) wrong.phone = "Check the phone number.";
  if (email.trim() && !/^[\w.!#$%&'*+/=?^`{|}~-]{1,64}@([a-z\d-]+\.)+[a-z]{2,63}$/i.test(email.trim())) wrong.email = "Check the email address.";
  return wrong;
}

export const tidy = ({ name, address, phone, email }: Draft): Delivery => ({
  name: name.trim(),
  address: address.trim(),
  ...(phone.trim() && { phone: phone.trim() }),
  ...(email.trim() && { email: email.trim() }),
});

export function DeliveryForm({
  draft,
  change,
  back,
  submit,
  action,
  children,
}: {
  draft: Draft;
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
  const wrong = check(draft);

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

  const field = (k: keyof Draft, label: string, autoComplete: string, type = "text", optional = false) => {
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
      <h1 className="text-[32px]">Where should it go?</h1>
      {children}
      <p>Only the shop can see this.</p>
      <form
        id="delivery"
        noValidate
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        {field("name", "Name", "name")}
        {field("address", "Full address, with the country", "street-address")}
        {field("phone", "Phone, for the delivery", "tel", "tel", true)}
        {ready.email && (
          <div className="space-y-1.5">
            {field("email", "Email", "email", "email", true)}
            <Small>So we can tell you if you’re picked to say whether it came.</Small>
          </div>
        )}
      </form>
    </Screen>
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
