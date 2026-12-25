"use client";

import { useRouter } from "next/navigation";
import { Account } from "@/components/account";
import { Fingerprint } from "@/components/fingerprint";
import { Stage } from "@/components/stage";
import { ButtonLink, Nav } from "@/components/ui";
import type { Person } from "@/lib/chain";
import { useOrders } from "@/lib/live";
import { useSaved } from "@/lib/saved";
import { List } from "@/components/preorder-list";
import { SignOut } from "@/components/sign-out";

export function Me() {
  const router = useRouter();
  const { me, payer, left } = useSaved();
  // Nobody knows who's here until the page wakes up, so don't guess.
  if (!payer) {
    return (
      <div className="min-h-dvh text-[17px] leading-[1.45]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
          <Nav />
          <main className="mx-auto max-w-[640px] pt-5">
            <h1 className="text-[40px] sm:text-[52px]">My orders</h1>
          </main>
        </div>
      </div>
    );
  }
  if (!me) {
    return (
      <Stage>
        <Fingerprint start={left ? "back" : "new"} back={() => router.push("/")} done={() => {}}>
          {left ? "Sign in to see your orders and your Stellar account." : "It keeps your orders, and the practice money you pay with."}
        </Fingerprint>
      </Stage>
    );
  }
  return <SignedIn key={me.address} me={me} />;
}

function SignedIn({ me }: { me: Person }) {
  const orders = useOrders();
  return (
    <div className="min-h-dvh text-[17px] leading-[1.45]">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Nav />
        <main className="mx-auto max-w-[640px] space-y-10 pb-16 pt-5 lg:grid lg:max-w-none lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-14 lg:space-y-0">
          <section>
            <h1 className="text-[40px] sm:text-[52px] lg:mb-5">My orders</h1>
            <a href="#account" className="mb-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4 lg:hidden">
              See your Stellar account
            </a>
            <List as="buyer" me={me} found={orders}>
              <p>Nothing yet. To order from a shop, open the link it sent you.</p>
              <ButtonLink href="/try">Try a practice order</ButtonLink>
            </List>
          </section>
          <div className="lg:pt-[72px]">
            <Account me={me} buying />
            <SignOut me={me} />
          </div>
        </main>
      </div>
    </div>
  );
}
