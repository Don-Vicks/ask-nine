"use client";

// Sending test USDC out of a Stellar account, to a wallet of their own. Practice money stays here.
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { Person } from "@/lib/chain";
import { onlyHere, seenSend, sendUsdc, useLostSend, walletCanTake } from "@/lib/live";
import network from "@/lib/network.json";
import { ends, exactly, inFours, notSent, plain, typedAs, wrongAddress, wrongAmount } from "@/lib/send";
import { unwritten } from "@/lib/usdc";
import { pill } from "./contact";
import { Wrong } from "./photo-input";
import { Button, Oops, quietLink, Row, Small } from "./ui";

const box =
  "block h-[54px] w-full min-w-0 rounded-box border-[1.5px] bg-white px-4 text-[17px] font-medium placeholder:font-normal placeholder:text-soft/80";

/** What they've agreed the details of. `after` is how far Stellar had got when it said that wallet can take it. */
type Checked = { to: string; amount: bigint; after: number; stranger?: boolean };

/** Read out when it changes, for people who can't see it. */
const Title = ({ children }: { children: string }) => (
  <h3 tabIndex={-1} ref={focus} className="text-[20px] outline-none!">
    {children}
  </h3>
);
const focus = (title: HTMLElement | null) => title?.focus();

export function Send({ me, has, buying, close }: { me: Person; has: bigint; buying: boolean; close: () => void }) {
  const client = useQueryClient();
  const id = useId();
  const [to, setTo] = useState("");
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState<{ to?: string | null; amount?: string | null }>({});
  const [checked, setChecked] = useState<Checked | null>(null);
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  /** Set the moment they tap, before the button can say so. */
  const tapped = useRef(false);
  const lost = useLostSend(me, !!busy);
  const forgotten = lost?.is === "forgotten";
  // Too long ago for anyone to say, so there's nothing to tell them.
  useEffect(() => {
    if (forgotten) seenSend();
  }, [forgotten]);

  async function check() {
    if (busy) return;
    const found = { to: wrongAddress(to, me.address, network), amount: wrongAmount(typed, has) };
    setWrong(found);
    setProblem("");
    if (found.to || found.amount) return document.getElementById(`${id}-${found.to ? "to" : "amount"}`)?.focus();
    setBusy("Checking that wallet…");
    try {
      const amount = unwritten(typed.trim());
      const { wrong: refused, ledger, stranger } = await walletCanTake(plain(to), amount);
      if (refused) setWrong({ to: refused });
      else setChecked({ to: plain(to), amount, after: ledger, stranger });
    } catch (e) {
      setProblem(notSent(e));
    }
    setBusy("");
  }

  async function send() {
    if (tapped.current || !checked) return;
    tapped.current = true;
    setProblem("");
    setBusy("Sending…");
    const slow = setTimeout(() => setBusy("Still sending. Hold on…"), 15_000);
    try {
      setSent(await sendUsdc(me, checked));
    } catch (e) {
      setProblem(notSent(e));
    }
    clearTimeout(slow);
    void client.invalidateQueries({ queryKey: ["balance", me.address] });
    setBusy("");
    tapped.current = false;
  }

  if (lost) {
    const what = `${exactly(BigInt(lost.sending.amount))} to ${ends(lost.sending.to)}`;
    if (lost.is === "looking" || forgotten) {
      return (
        <Panel>
          <p className="font-semibold">Sending {what}</p>
          <Button disabled>Checking if it went…</Button>
          <Small>It’s on its way, and we’re checking that it got there. This can take a minute or two. It won’t be sent twice.</Small>
        </Panel>
      );
    }
    const went = lost.is === "went";
    return (
      <Panel>
        {went ? (
          <p role="status" className="font-semibold">
            It went. You sent {what}.
          </p>
        ) : (
          <Oops>Sending {what} didn’t go through, and nothing was taken. You can try again.</Oops>
        )}
        <button
          type="button"
          className={pill}
          onClick={() => {
            setProblem("");
            seenSend();
            if (went) close();
          }}
        >
          {went ? "Done" : "OK"}
        </button>
      </Panel>
    );
  }

  if (sent && checked) {
    return (
      <Panel>
        <Title>Sent</Title>
        <p role="status">
          {exactly(checked.amount)} of test USDC is in {ends(checked.to)} now.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={`${network.txPage}${sent}`} target="_blank" rel="noreferrer" className={pill}>
            See the payment on Stellar
          </a>
          <button type="button" onClick={close} className={pill}>
            Done
          </button>
        </div>
      </Panel>
    );
  }

  if (checked) {
    return (
      <Panel>
        <Title key="check">Is this right?</Title>
        <dl>
          <Row big label="You send" value={exactly(checked.amount)} note="In test USDC" />
        </dl>
        <div>
          <p className="font-medium">To this address</p>
          <p className="mt-1.5 grid w-fit grid-cols-4 gap-x-4 gap-y-1 rounded-box bg-wall px-4.5 py-4 font-mono text-[17px]">
            {inFours(checked.to).map((four, i) => (
              <span key={i}>{four} </span>
            ))}
          </p>
        </div>
        <p>
          <b className="font-semibold">This can’t be undone.</b> Check every part of the address.
          {checked.stranger && " It’s a contract, and we can’t tell if it’s a wallet. If it isn’t, the money’s lost."}
        </p>
        {problem && <Oops>{problem}</Oops>}
        <Button icon={onlyHere(me) ? undefined : "finger"} onClick={send} disabled={!!busy}>
          {busy || `Send ${exactly(checked.amount)}`}
        </Button>
        {!busy && (
          <button
            type="button"
            className={quietLink}
            onClick={() => {
              setProblem("");
              setChecked(null);
            }}
          >
            Change it
          </button>
        )}
      </Panel>
    );
  }

  const field = (name: "to" | "amount") => ({
    id: `${id}-${name}`,
    autoComplete: "off",
    readOnly: !!busy,
    "aria-invalid": !!wrong[name],
    "aria-describedby": wrong[name] ? `${id}-${name}-wrong` : `${id}-${name}-note`,
    className: `${box} ${wrong[name] ? "border-tom" : "border-line"}`,
  });
  return (
    <Panel>
      <form
        noValidate
        className="space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <Title key="form">Send test USDC</Title>
        <div>
          <label htmlFor={`${id}-to`} className="mb-1 block text-[15px] font-semibold">
            To this address
          </label>
          <input
            {...field("to")}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={400}
            placeholder="Starts with G or C"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
          {wrong.to ? (
            <Wrong id={`${id}-to-wrong`}>{wrong.to}</Wrong>
          ) : (
            <p id={`${id}-to-note`} className="mt-1.5 text-[14px] text-soft">
              A wallet on Stellar’s test network. Not an exchange: they need a memo, and this can’t add one.
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-amount`} className="mb-1 block text-[15px] font-semibold">
            How much
          </label>
          <div className="flex items-center gap-3">
            <input {...field("amount")} inputMode="decimal" maxLength={24} placeholder="0.00" value={typed} onChange={(e) => setTyped(e.target.value)} />
            <button type="button" className={`${pill} shrink-0`} disabled={!!busy} onClick={() => setTyped(typedAs(has))}>
              All of it
            </button>
          </div>
          {wrong.amount ? (
            <Wrong id={`${id}-amount-wrong`}>{wrong.amount}</Wrong>
          ) : (
            <p id={`${id}-amount-note`} className="mt-1.5 text-[14px] text-soft">
              You have {exactly(has)} of test USDC.
            </p>
          )}
        </div>
        {buying && <Small>Payments are public. Sending to a shop, or to a wallet it knows is yours, shows it which buyer you are.</Small>}
        {problem && <Oops>{problem}</Oops>}
        <Button type="submit" disabled={!!busy}>
          {busy || "Next"}
        </Button>
        {!busy && (
          <button type="button" className={quietLink} onClick={close}>
            Cancel
          </button>
        )}
      </form>
    </Panel>
  );
}

const Panel = ({ children }: { children: ReactNode }) => <div className="space-y-3.5 border-y border-rule py-5">{children}</div>;
