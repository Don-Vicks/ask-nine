"use client";

// Sending test USDC in from a wallet of their own, for a preorder that takes it.
import { useState } from "react";
import type { Person } from "@/lib/chain";
import { dollars } from "@/lib/market";
import network from "@/lib/network.json";
import { Button, Note, Oops, Screen, Small } from "../ui";

export function SendIn({ me, balance, lacks, back }: { me: Person; balance: bigint; /** How much more they need. */ lacks: bigint; back: () => void }) {
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState("");
  async function copy() {
    setProblem("");
    try {
      await navigator.clipboard.writeText(me.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setProblem("This browser won’t copy it. Hold down on the address to copy it yourself.");
    }
  }
  return (
    <Screen
      back={back}
      next={
        <>
          <p role="status" className="flex items-center gap-2.5 text-[15px]">
            <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-sun" />
            {balance > 0n ? `${dollars(balance)} is here. Waiting for ${dollars(lacks)} more.` : "Waiting for it. Keep this open, and we’ll carry on when it arrives."}
          </p>
          {problem && <Oops>{problem}</Oops>}
          <Button onClick={copy}>{copied ? "Copied" : "Copy the address"}</Button>
        </>
      }
    >
      <h1 className="text-[32px]">Send it from your own wallet</h1>
      <p>
        Send <b>{dollars(lacks)}</b> of <b>Circle’s test USDC, on Stellar testnet</b>, to your account here:
      </p>
      <p className="select-all break-all rounded-box bg-wall px-4.5 py-4 font-mono text-[15px] leading-relaxed">{me.address}</p>
      <Note>
        <p>
          <b>Your wallet has to be able to pay an address that starts with C.</b> Some can only pay ones that start with G.
        </p>
        <p>
          <b>Switch it to testnet first.</b> Anything sent on Stellar’s main network won’t arrive, and we can’t get it back.
        </p>
      </Note>
      <Small>
        Only test USDC counts here, not practice money.{" "}
        <a href={`${network.contractPage}${network.usdc}`} target="_blank" rel="noreferrer" className="underline">
          See the token on Stellar
        </a>
      </Small>
    </Screen>
  );
}
