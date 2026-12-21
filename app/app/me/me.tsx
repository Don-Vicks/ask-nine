"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Fingerprint } from "@/components/fingerprint";
import { Stage } from "@/components/stage";
import { Button, ButtonLink, Nav, quietLink } from "@/components/ui";
import type { Person } from "@/lib/chain";
import { onlyHere, signOut, useBalance, useOrders, useSales } from "@/lib/live";
import { dollars } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { List } from "./list";

export function Me() {
  const router = useRouter();
  const { me, payer } = useSaved();
  // Nobody knows who's here until the page wakes up, so don't guess.
  if (!payer) return <div className="min-h-dvh bg-pale" />;
  if (!me) {
    return (
      <Stage>
        <Fingerprint start="back" back={() => router.push("/")} done={() => {}}>
          Sign in to see what you’ve ordered and what you’re selling.
        </Fingerprint>
      </Stage>
    );
  }
  return <SignedIn key={me.address} me={me} />;
}

function SignedIn({ me }: { me: Person }) {
  const orders = useOrders();
  const sales = useSales();
  const { data: balance } = useBalance(me.address);
  return (
    <div className="min-h-dvh bg-pale text-lg font-medium leading-[1.42]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-8">
        <Nav />
        <main className="mx-auto max-w-[640px] space-y-12 pb-16 pt-5 lg:grid lg:max-w-none lg:grid-cols-2 lg:gap-x-12 lg:gap-y-10 lg:space-y-0">
          <section>
            <h1 className="mb-5 text-[40px] sm:text-[52px]">My orders</h1>
            <List as="buyer" me={me} found={orders}>
              <p>Nothing yet. To order from a shop, open the link it sent you.</p>
              <ButtonLink href="/try">Try a practice order</ButtonLink>
            </List>
          </section>
          <section>
            <h2 className="mb-5 text-[30px] sm:text-[36px] lg:text-[52px]">My shop</h2>
            <List as="seller" me={me} found={sales}>
              <p>You’re not selling anything yet.</p>
              <ButtonLink href="/sell" look="line">
                Sell something
              </ButtonLink>
            </List>
          </section>
          <section className="border-t-2 border-rule pt-4 lg:col-span-2 lg:max-w-[520px]">
            <h2 className="sr-only">My account</h2>
            <p className="flex justify-between gap-4">
              <span className="font-semibold">Practice money</span>
              <b>{balance === undefined ? "…" : dollars(balance)}</b>
            </p>
            <SignOut me={me} />
          </section>
        </main>
      </div>
    </div>
  );
}

function SignOut({ me }: { me: Person }) {
  const [sure, setSure] = useState(false);
  const queries = useQueryClient();
  const leave = () => {
    signOut();
    // Addresses and orders shouldn't stay behind for the next person.
    queries.clear();
  };
  if (!sure) {
    const go = () => (onlyHere(me) ? setSure(true) : leave());
    return (
      <button type="button" onClick={go} className={`${quietLink} mt-3`}>
        Sign out
      </button>
    );
  }
  return (
    <div role="group" aria-labelledby="lose" className="mt-5 space-y-3 rounded-box bg-white p-5">
      <h3 id="lose" className="text-[26px]">
        You won’t be able to get back in
      </h3>
      <p>
        This account has no fingerprint, so only this browser can open it. Sign out, and its orders, sales and
        practice money are gone for good.
      </p>
      <Button look="ink" autoFocus onClick={() => setSure(false)}>
        Stay signed in
      </Button>
      <Button look="line" onClick={leave}>
        Sign out and lose it
      </Button>
    </div>
  );
}
