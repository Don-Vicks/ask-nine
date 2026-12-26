"use client";

// The shop's own page. New here: what selling is like, and how to start. Coming back:
// the money, and what each preorder needs next.
import { type ReactNode, useState } from "react";
import { Account } from "@/components/account";
import { Fingerprint } from "@/components/fingerprint";
import { PhoneNotice } from "@/components/phone-notice";
import { List, useLooks } from "@/components/preorder-list";
import { PretendList } from "@/components/pretend-list";
import { SignOut } from "@/components/sign-out";
import { Stage } from "@/components/stage";
import { ButtonLink, Nav, quietLink } from "@/components/ui";
import type { Person } from "@/lib/chain";
import { inUsdc, useSales } from "@/lib/live";
import { dollars } from "@/lib/market";
import { photo } from "@/lib/photos";
import { useSaved } from "@/lib/saved";
import { takings } from "@/lib/takings";
import Link from "next/link";

export function Shop() {
  // Until the page wakes up nobody knows who's here, so it starts with what anyone can read.
  const { me } = useSaved();
  const [signing, setSigning] = useState(false);
  if (signing && !me) {
    return (
      <Stage>
        <Fingerprint start="back" back={() => setSigning(false)} done={() => setSigning(false)}>
          Your fingerprint opens your shop, on any phone or computer that has your passkeys.
        </Fingerprint>
      </Stage>
    );
  }
  return me ? <Mine key={me.address} me={me} /> : <ForShops signIn={() => setSigning(true)} />;
}

const Page = ({ children }: { children: ReactNode }) => (
  <div className="min-h-dvh text-[17px] leading-[1.45]">
    <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
      <Nav />
      {children}
    </div>
  </div>
);

// --- Coming back

function Mine({ me }: { me: Person }) {
  const sales = useSales();
  const looks = useLooks(sales.ids, "seller", me);
  if (sales.ids && !sales.ids.length && !sales.failed) return <ForShops me={me} />;

  const known = looks.flatMap((l) => (l.data ? [l.data.p] : []));
  // Practice dollars and test USDC can't be added together.
  const [practice, usdc] = [known.filter((p) => !inUsdc(p)), known.filter(inUsdc)];
  const moneys = [
    { name: "practice money", from: practice },
    { name: "test USDC", from: usdc },
  ].filter(({ from }, i) => from.length || (!i && !usdc.length));
  const ready = !!sales.ids && known.length === sales.ids.length;
  const show = (amount: bigint) => (ready ? dollars(amount) : "…");
  return (
    <Page>
      <main className="mx-auto max-w-[640px] space-y-10 pb-16 pt-5 lg:grid lg:max-w-none lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-14 lg:space-y-0">
        <section>
          <div className="mb-5 flex items-center justify-between gap-4">
            <h1 className="text-[40px] sm:text-[52px]">My shop</h1>
            <Link href="/sell" className="flex min-h-11 shrink-0 items-center rounded-full bg-ink px-5 text-[16px] font-semibold text-white">
              New preorder
            </Link>
          </div>
          <List as="seller" me={me} found={sales}>
            {null}
          </List>
        </section>
        <section className="space-y-5 lg:pt-[72px]">
          <h2 className="sr-only">Money</h2>
          {moneys.map(({ name, from }) => {
            const { yours, held, bond } = takings(from);
            return (
              <dl key={name} className="overflow-hidden rounded-[24px] bg-sun">
                <div className="p-5">
                  <dt className="font-medium">Paid to you, in {name}</dt>
                  <dd className="text-[44px] font-semibold leading-none tracking-[-0.04em]">{show(yours)}</dd>
                </div>
                <div className="grid grid-cols-2 border-t border-ink/15">
                  <div className="p-5">
                    <dt className="text-[15px]">Held until buyers confirm</dt>
                    <dd className="text-[24px] font-semibold tracking-[-0.03em]">{show(held)}</dd>
                  </div>
                  <div className="border-l border-ink/15 p-5">
                    <dt className="text-[15px]">Your bonds, held</dt>
                    <dd className="text-[24px] font-semibold tracking-[-0.03em]">{show(bond)}</dd>
                  </div>
                </div>
              </dl>
            );
          })}
          <p className="text-[15px] text-soft">
            {sales.hasMore ? "For the preorders shown. " : "For every preorder you’ve opened. "}
            What you’re paid goes into your Stellar account.
          </p>
          <div>
            <Account me={me} />
            <SignOut me={me} />
          </div>
        </section>
      </main>
    </Page>
  );
}

// --- New here

const STEPS: { title: string; what: string; notice: [title: string, words: string] }[] = [
  {
    title: "Open it. Send the link.",
    what: "Say what it is, the price and the sizes, and add a photo. Then share the link on WhatsApp or Instagram. It goes ahead once enough people order, 20 or more.",
    notice: ["7 people have ordered your Ankara two-piece", "23 more by 7 Jan and it goes ahead."],
  },
  {
    title: "Get part of the price, and start sewing.",
    what: "On a $50 two-piece you can take $15 from each buyer up front. The other $35 is held where neither side can touch it.",
    notice: ["Your Ankara two-piece is going ahead", "30 people have ordered. You have $450 to start making them."],
  },
  {
    title: "See how many of each size to cut.",
    what: "Within an hour of orders closing you get the names, addresses and sizes. Tick each one as you send it, and that buyer hears it’s on the way. You can post an update to your buyers any time until they’re asked.",
    notice: ["Orders have closed: 40 to make", "See who to send your Ankara two-piece to. Deliver by 4 Feb."],
  },
  {
    title: "Say they’re delivered. Nine buyers are asked.",
    what: "They’re picked at random and say if theirs came. If 7 or more say yes, the rest is yours. You see their numbers, never their names.",
    notice: ["You’ve been paid $1,400", "8 of 9 buyers said their Ankara two-piece came."],
  },
];

function ForShops({ me, signIn }: { me?: Person; signIn?: () => void }) {
  return (
    <Page>
      <main className="pb-20 pt-6 sm:pt-10">
        <div className="grid items-center gap-9 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          <div>
            <h1 className="text-[46px] leading-[0.98] tracking-[-0.045em] sm:text-[76px]">Every order paid before you cut the fabric.</h1>
            <p className="mt-5 max-w-[560px] text-[19px] leading-[1.4] sm:text-[21px]">
              For shops that sew in batches. Buyers pay in full when they order, and can’t back out while you sew.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/sell" className="sm:w-auto sm:px-8">
                Open a preorder
              </ButtonLink>
              <ButtonLink href="/sell?practice" look="line" className="sm:w-auto sm:px-8">
                Practise with pretend buyers
              </ButtonLink>
            </div>
            {signIn && (
              <button type="button" onClick={signIn} className={`${quietLink} mt-2 sm:w-fit!`}>
                Already have a shop here? Sign in
              </button>
            )}
          </div>
          <img
            src={`${photo("maker", 1100)}&ar=1:1&crop=focalpoint&fp-x=0.42&fp-y=0.62&fp-z=1.5`}
            alt="Hands sewing at a machine"
            className="h-[260px] w-full rounded-[32px] bg-wall object-cover sm:h-[380px] lg:h-[460px]"
          />
        </div>

        <h2 className="mt-16 text-[34px] sm:mt-24 sm:text-[52px]">What you do, and what your phone tells you</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2 md:gap-5">
          {STEPS.map(({ title, what, notice }, i) => (
            <li key={title} className={`rounded-[28px] bg-wall p-6 sm:p-8 ${i < 2 ? "" : "md:col-span-2"} ${i === 2 ? "grid gap-7 md:grid-cols-2 md:gap-12" : ""}`}>
              <div className={`flex h-full flex-col gap-7 ${i === 2 ? "" : "justify-between"} ${i === 3 ? "md:grid md:grid-cols-2 md:items-center md:gap-12" : ""}`}>
                <div>
                  <span className="mb-4 flex size-8 items-center justify-center rounded-full bg-sun text-[16px] font-semibold">{i + 1}</span>
                  <h3 className="text-[26px] leading-[1.08] sm:text-[32px]">{title}</h3>
                  <p className="mt-3 text-soft">{what}</p>
                </div>
                <PhoneNotice title={notice[0]}>{notice[1]}</PhoneNotice>
              </div>
              {i === 2 && <PretendList />}
            </li>
          ))}
        </ol>

        <h2 className="mt-16 text-[34px] sm:mt-24 sm:text-[52px]">Before you start</h2>
        <dl className="mt-6 grid gap-x-14 md:grid-cols-2">
          <Fact ask="How do I sign in?">
            With your fingerprint or face. There’s no password. It’s how you get back to your shop, so use a phone that
            saves your passkeys. If you carry on without one, your shop only works in that one browser.
          </Fact>
          <Fact ask="What’s the bond?">
            Money of your own that you can put up, as much as you take up front. You get it back when you’re paid. If
            buyers are refunded, it goes to them. It’s your choice. What you get for it is an easier yes: buyers who don’t
            know you can see they’d get everything back, not just the part that waits.
          </Fact>
          <Fact ask="Does the bond leave me money for fabric?">
            Not extra. On 20 pieces at $50 you put up $300, then get $300 when the 20th person orders. If you need your
            buyers’ money to buy the fabric, don’t put one up. Your buyers then risk the part you take first.
          </Fact>
          <Fact ask="What if buyers lie and say it never came?">
            One or two rarely change the result, because who’s asked is random. With 20 orders and everyone answering, you’re
            always paid if five lie, but usually not if seven do. If half the others stay silent, five are usually enough. So
            remind everyone to answer. One person can also order from several accounts.
          </Fact>
          <Fact ask="What if a buyer has a problem?">
            Add your WhatsApp or Instagram, and every buyer gets a button to message you. If one parcel goes missing,
            it’s for you and that buyer to sort out.
          </Fact>
          <Fact ask="What if I can’t deliver?">
            Call it off, and buyers get back what was held, and your bond. The part you took up front isn’t taken back
            from you. If you go quiet, buyers get the same two weeks after the day you promised.
          </Fact>
          <Fact ask="Why seven answers?">
            It takes at least 7 of the buyers who are asked to answer, or they’re all refunded. So there’s a button to remind
            everyone who ordered, because we don’t show you who was picked.
          </Fact>
          <Fact ask="What does it cost?">
            Nothing while we’re testing. Later we plan to take 1.5% of what’s released to the shop, and nothing when
            buyers are refunded.
          </Fact>
          <Fact ask="Can buyers pay in naira?">
            Not yet. Prices are fixed in dollars. Buyers see about what that is in naira, as a guide.
          </Fact>
          <Fact ask="How many should I start with?">
            40 if you can, going ahead at 30 or more. You need seven answers to be paid, and not everyone replies. If only
            3 in 10 people do, a shop that delivered to 40 is still paid 97% of the time, one with 30 is paid 84%, and one
            with 20 only 39%.
          </Fact>
          <Fact ask="How do I get my money out?">
            You’re paid in digital dollars, into your own account. While we’re testing they’re test ones: you can send
            test USDC to another Stellar wallet, and practice money stays here. Turning real ones into naira in your bank needs a partner we don’t have yet, so we won’t take real money
            until we do.
          </Fact>
          <Fact ask="Is it real money?">
            Not yet. Ask Nine is being tested, so the dollars are practice money or Circle’s test USDC. You choose which when you
            open one. Both are free and worth nothing.
          </Fact>
          <Fact ask="Why not just take a deposit?">
            If you and your buyers know each other, do. It’s simpler. With people you don’t know, we think a deposit
            leaves you both exposed. They lose it if nothing comes, and you’ve sewn it all if they never pay the rest.
            Here every order is paid in full before you start, most of it waits, and your bond can cover the part you
            take first.
          </Fact>
        </dl>
        <ButtonLink href="/sell" className="mt-10 sm:w-fit sm:px-8">
          {me ? "Open your first preorder" : "Open a preorder"}
        </ButtonLink>
      </main>
    </Page>
  );
}

const Fact = ({ ask, children }: { ask: string; children: ReactNode }) => (
  <div className="border-t border-rule py-5">
    <dt className="text-[19px] font-semibold">{ask}</dt>
    <dd className="mt-1.5 text-soft">{children}</dd>
  </div>
);
