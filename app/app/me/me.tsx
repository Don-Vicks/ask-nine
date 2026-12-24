"use client";

import { useRouter } from "next/navigation";
import { Fingerprint } from "@/components/fingerprint";
import { Stage } from "@/components/stage";
import { ButtonLink, Nav } from "@/components/ui";
import type { Person } from "@/lib/chain";
import { useBalance, useOrders } from "@/lib/live";
import { dollars } from "@/lib/market";
import { useSaved } from "@/lib/saved";
import { List } from "@/components/preorder-list";
import { SignOut } from "@/components/sign-out";

export function Me() {
  const router = useRouter();
  const { me, payer } = useSaved();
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
        <Fingerprint start="back" back={() => router.push("/")} done={() => {}}>
          Sign in to see what you’ve ordered.
        </Fingerprint>
      </Stage>
    );
  }
  return <SignedIn key={me.address} me={me} />;
}

function SignedIn({ me }: { me: Person }) {
  const orders = useOrders();
  const { data: balance } = useBalance(me.address);
  return (
    <div className="min-h-dvh text-[17px] leading-[1.45]">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Nav />
        <main className="mx-auto max-w-[640px] space-y-10 pb-16 pt-5">
          <section>
            <h1 className="mb-5 text-[40px] sm:text-[52px]">My orders</h1>
            <List as="buyer" me={me} found={orders}>
              <p>Nothing yet. To order from a shop, open the link it sent you.</p>
              <ButtonLink href="/try">Try a practice order</ButtonLink>
            </List>
          </section>
          <section className="border-t border-rule pt-4">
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
