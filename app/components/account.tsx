"use client";

// The Stellar account someone's fingerprint opened for them: what's in it, how to add to it, and
// where to see it for themselves.
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { ADD, addMoney, onlyHere, sorry, useBalance } from "@/lib/live";
import { dollars } from "@/lib/market";
import network from "@/lib/network.json";
import { pill } from "./contact";
import { Oops, Row, Small } from "./ui";

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

const Unknown = () => <Small>We can’t reach Stellar to check your balance. Trying again.</Small>;

/** What's in it. `lost` stays true while we ask again, so the words don't come and go. */
function useMoney(me: Person) {
  const { data, isError, errorUpdateCount } = useBalance(me.address);
  return { balance: data, lost: isError || (data === undefined && errorUpdateCount > 0) };
}

/**
 * `buying` unless it's on the shop's own page. Everyone's account and balance are public, so a
 * buyer's address, or a picture of their balance, tells a shop which buyer they are.
 */
function Inside({ me, buying }: { me: Person; buying: boolean }) {
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");

  async function add() {
    if (adding) return;
    setAdding(true);
    setAdded(false);
    setProblem("");
    try {
      await addMoney(me);
      setAdded(true);
      void client.invalidateQueries({ queryKey: ["balance", me.address] });
    } catch (e) {
      setProblem(sorry(e));
    }
    setAdding(false);
  }

  async function copy() {
    setProblem("");
    setAdded(false);
    try {
      await navigator.clipboard.writeText(me.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setProblem(`Copy this: ${me.address}`);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={add} aria-disabled={adding} className={`${pill} aria-disabled:opacity-50`}>
          {adding ? "Adding…" : `Add ${dollars(ADD)}`}
        </button>
        <a href={`${network.contractPage}${me.address}`} target="_blank" rel="noreferrer" className={pill}>
          See it on Stellar
        </a>
        <span role="status" className="text-[15px] font-semibold">
          {copied ? "Address copied" : added && `${dollars(ADD)} added`}
        </span>
      </div>
      {problem && (
        <div className="break-words">
          <Oops>{problem}</Oops>
        </div>
      )}
      <Small>It’s practice money, so adding more is free. There’s no way to add real money yet.</Small>
      <dl>
        <Row
          label="Who can open it"
          value={onlyHere(me) ? "This browser" : "Only you"}
          note={
            onlyHere(me)
              ? "Its key is kept here. Clear this browser, and the account is gone."
              : `With your fingerprint, face or passcode. ${buying ? "The shop can’t, and neither can we." : "We can’t."}`
          }
        />
        <Row
          label="Account address"
          value={
            <button type="button" onClick={copy} aria-label={`Copy my account address, ${short(me.address)}`} className="min-h-11 underline underline-offset-4">
              {short(me.address)}
            </button>
          }
          note={buying ? "Don’t send it, or a picture of this, to a shop. It shows which buyer you are." : "Tap it to copy"}
        />
      </dl>
    </div>
  );
}

/** On My orders and My shop. */
export function Account({ me, buying = false }: { me: Person; buying?: boolean }) {
  const { balance, lost } = useMoney(me);
  return (
    <section id="account" aria-labelledby="account-title" className="scroll-mt-6 space-y-4 rounded-[24px] border-[1.5px] border-rule p-5">
      <div>
        <h2 id="account-title" className="text-[20px]">
          Your Stellar account
        </h2>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5">
          <b className="text-[44px] font-semibold leading-none tracking-[-0.04em]">{balance === undefined ? "…" : dollars(balance)}</b>
          <span className="text-soft">practice money</span>
        </p>
        {lost && <Unknown />}
      </div>
      <Inside me={me} buying={buying} />
    </section>
  );
}

/** The same, folded away beside an order. The balance stays inside, where a picture of the order won't show it. */
export function AccountLine({ me, children }: { me: Person; children: string }) {
  const { balance, lost } = useMoney(me);
  return (
    <details className="group rounded-[24px] border-[1.5px] border-rule px-4">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-2 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="leading-tight">
          Your Stellar account
          <span className="block text-[14px] font-normal text-soft">{children}</span>
        </span>
        <span aria-hidden className="text-2xl font-normal leading-none transition-transform duration-200 group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="space-y-3 pb-2 pt-3">
        <p className="flex justify-between gap-4 font-semibold">
          In it now <b>{balance === undefined ? "…" : dollars(balance)}</b>
        </p>
        {lost && <Unknown />}
        <Inside me={me} buying />
      </div>
    </details>
  );
}
