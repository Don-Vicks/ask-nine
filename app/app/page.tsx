import Link from "next/link";
import type { ReactNode } from "react";
import { MoneyTrack, Tiles } from "@/components/board";
import { Logo } from "@/components/icons";
import { LiveNine } from "@/components/landing-motion";
import type { ParcelState } from "@/components/parcels";
import { ButtonLink, Nav, Split } from "@/components/ui";
import { EXAMPLE, GOODS } from "@/lib/example";
import { DOLLAR, dollars } from "@/lib/market";
import { naira, RATE } from "@/lib/naira";
import network from "@/lib/network.json";
import { closeUp, photo } from "@/lib/photos";

const wrap = "mx-auto max-w-[1240px] px-5 sm:px-8";
const section = `${wrap} pt-20 sm:pt-32`;
const heading = "text-[38px] leading-[1.02] sm:text-[60px]";
const more = "inline-flex min-h-11 items-center font-semibold text-ink underline";

export default function Landing() {
  return (
    <div className="text-[17px] leading-[1.5]">
      <header className="bg-sun">
        <div className={wrap}>
          <Nav onSun />
          <div className="grid items-center gap-10 pb-12 pt-6 sm:pb-20 lg:grid-cols-[1.12fr_1fr] lg:gap-16 lg:pt-8">
            <div>
              <h1 className="text-[50px] leading-[0.95] tracking-[-0.05em] sm:text-[84px] lg:text-[66px] xl:text-[84px]">
                Pay now. Most of it waits until your clothes come.
              </h1>
              <div className="mt-6 flex gap-4">
                <p className="max-w-[500px] flex-1 text-[18px] leading-[1.4] sm:text-[22px]">
                  Pay a shop you don’t know, and your clothes might never come. Here, nine buyers picked at random say
                  if theirs came. If seven or more say yes, the shop gets the rest.
                </p>
                {/* On a phone the nine are further down, so the clothes come up here. */}
                {/* In a <picture>, React doesn't preload it on every page that links here. */}
                <picture>
                  <img src={closeUp("suit", 500)} alt="A man in an Ankara two-piece, an example" className="h-[210px] w-[128px] rounded-[24px] bg-wall object-cover sm:hidden" />
                </picture>
              </div>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/try" className="sm:w-auto sm:px-8">
                  Try it with practice money
                </ButtonLink>
                <ButtonLink href="/watch" look="line" className="sm:w-auto sm:px-8">
                  Watch a whole preorder
                </ButtonLink>
              </div>
              <Link href="/shop" className="mt-3 inline-flex min-h-11 items-center text-[17px] font-semibold underline underline-offset-4">
                Sell clothes? See how it works for shops
              </Link>
            </div>
            <LiveNine />
          </div>
        </div>
      </header>

      <main>
        <section className={section}>
          <h2 className={`${heading} max-w-[800px]`}>For clothes sewn after you order</h2>
          <p className="mt-5 max-w-[640px] text-[18px] text-soft">
            Made first for small shops in Lagos: post one design, take 20 to 200 orders, then sew them all. Pick one of
            these to order it with practice money. {EXAMPLE.shop.split(",")[0]} is a made-up shop.
          </p>
          <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3">
            {GOODS.map(({ item, price, photo: name, at }, i) => (
              <li key={item} className="max-md:first:col-span-2">
                <Link href={`/try?item=${i}`} className="block">
                  <img
                    src={photo(name, 700)}
                    alt={`${item}, an example`}
                    loading="lazy"
                    className={`w-full rounded-[24px] bg-wall object-cover ${at} ${i ? "aspect-[4/5]" : "aspect-square md:aspect-[4/5]"}`}
                  />
                  <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-[16px] font-semibold sm:text-[19px]">
                    <span>{item}</span>
                    <span>{dollars(price)}</span>
                  </span>
                  <span className="flex flex-wrap justify-between gap-x-3 text-[15px] text-soft">
                    <span>S to XL, in 6 weeks</span>
                    <span>about {naira(price)}</span>
                  </span>
                  <span className="mt-1 inline-flex min-h-11 items-center text-[16px] font-semibold underline underline-offset-4">Try ordering it</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[15px] text-soft">
            Prices are in dollars. Naira is a guide, at the{" "}
            <a href={RATE.link} target="_blank" rel="noreferrer" className="underline">
              {RATE.from}
            </a>
            ’s rate for {RATE.on}.
          </p>
        </section>

        <section className={section}>
          <h2 className={`${heading} max-w-[860px]`}>Today, one side has to take the risk</h2>
          <div className="mt-8 grid gap-4 sm:mt-12 md:grid-cols-2 md:gap-5">
            <Risk
              when="Buyers pay first"
              big="“After a couple of days I contacted her but my message did not deliver.”"
              sources={[["Daily Trust, November 2025", "https://dailytrust.com/how-nigerians-lose-fortunes-to-online-scams/"]]}
            >
              <p>
                A mother who says she paid about ₦2 million online for fabrics for her daughter’s wedding. They never
                came, and the seller had blocked her.
              </p>
              <p className="mt-3 text-[15px] text-white/75">
                Another buyer in the same report paid a seller in Lagos ₦40,000 over WhatsApp, for bags, a gown and more.
                When she asked for her money back, she was blocked too.
              </p>
            </Risk>
            <Risk
              when="Buyers pay on delivery"
              big="“…expecting his salary yesterday and it hasn’t come”"
              sources={[["Nairametrics, June 2025", "https://nairametrics.com/2025/06/10/pay-on-delivery-hurting-nigerias-e-commerce-growth-stakeholders-warn/"]]}
            >
              What a buyer says on delivery day, according to the chief operating officer of a big Nigerian online
              store. By then a small shop has bought the fabric and sewn it.
            </Risk>
          </div>
          <div className="mt-4 grid items-center gap-7 rounded-[32px] bg-sun p-7 sm:p-12 md:mt-5 md:grid-cols-[1.5fr_1fr] md:gap-12">
            <div>
              <h3 className="text-[32px] leading-[1.04] sm:text-[46px]">Here, most of the money waits.</h3>
              <p className="mt-4 max-w-[560px] text-[18px] sm:text-[20px]">
                Buyers pay in full, so the shop isn’t left with clothes nobody pays for. But it only gets part of it to
                start. The rest moves when buyers say theirs came.
              </p>
            </div>
            <ButtonLink href="/watch?nothing">Watch a shop send nothing</ButtonLink>
          </div>
        </section>

        <section className={section}>
          <h2 className={`${heading} max-w-[760px]`}>How a $50 preorder works</h2>
          <ol className="mt-12 space-y-16 sm:mt-16 sm:space-y-28">
            <Step
              n={1}
              title="You order. The shop gets $15 to make it."
              art={
                <div className="rounded-[32px] bg-sun p-5 sm:p-8">
                  <p className="mb-4 flex items-baseline justify-between gap-3 text-[20px] font-semibold tracking-[-0.03em] sm:text-[24px]">
                    <span>You pay</span>
                    <span>$50</span>
                  </p>
                  <div className="rounded-[24px] bg-white p-3 sm:p-4">
                    <Split upfront={15n * DOLLAR} locked={35n * DOLLAR} />
                  </div>
                </div>
              }
            >
              The other $35 is held. Nobody can move it early: not the shop, and not us. The shop never gets more than
              half at the start. It can put up $15 of its own to cover yours, and you see if it did.
            </Step>
            <Step
              n={2}
              flip
              title="The shop says it’s delivered. Nine buyers are asked."
              art={
                <div className="rounded-[32px] bg-sun p-5 sm:p-8">
                  <p className="mb-4 text-[20px] font-semibold tracking-[-0.03em] sm:text-[24px]">20 buyers, 9 picked</p>
                  <Tiles
                    alt="Twenty parcels. Nine of them have a question mark."
                    tiles={Array.from({ length: 20 }, (_, i) => ({ n: i + 1, state: PICKED.has(i + 1) ? "asked" : "shut" }))}
                  />
                </div>
              }
            >
              They’re picked by a public random number that doesn’t exist until then, so the shop can’t choose them.
              Each gets one question: did yours come? Nobody sees an answer until time is up.
            </Step>
            <li>
              <h3 className="max-w-[760px] text-[30px] sm:text-[42px]">
                <Badge n={3} /> Their answers decide where the $35 goes.
              </h3>
              <div className="mt-8 grid gap-4 md:grid-cols-2 md:gap-5">
                <Ending tone="bg-yes" yes={8} at="shop" title="7 or more say yes" what="The shop gets the $35." />
                <Ending tone="bg-tom" yes={1} at="buyers" title="3 or fewer say yes" what="Every buyer gets $35 back, and the $15 too if the shop put up a bond." />
              </div>
              <p className="mt-5 text-soft">
                In between, it’s too close. Up to 12 more buyers are asked, and two in three have to say yes. If only
                yours is missing, the shop is still paid, so message them.
              </p>
            </li>
          </ol>
        </section>

        <section className={section}>
          <div className="grid overflow-hidden rounded-[32px] bg-ink text-white md:grid-cols-2">
            <div className="flex flex-col p-7 pb-9 sm:p-14">
              <h2 className={heading}>Make clothes? Every order is paid before you cut the fabric.</h2>
              <p className="mb-8 mt-5 max-w-[440px] text-[18px] text-white/80">
                Buyers can’t back out while you sew. Take part of the price up front, and the rest is yours once they
                say it came. Put up a bond of your own, and buyers who don’t know you yet risk less.
              </p>
              <ButtonLink href="/shop" look="sun" className="mt-auto sm:w-fit sm:px-8">
                See how it works for shops
              </ButtonLink>
            </div>
            <img src={photo("maker", 1100)} alt="A woman sewing at a machine, a tape measure around her neck" loading="lazy" className="order-first h-[300px] w-full object-cover object-[50%_45%] md:order-none md:h-0 md:min-h-full" />
          </div>
        </section>

        <section id="questions" className={`${section} scroll-mt-6 grid gap-6 lg:grid-cols-[1fr_1.7fr] lg:gap-14`}>
          <h2 className={heading}>Questions</h2>
          <div>
            <Question ask="Who holds the money?">
              <p>
                Stellar does. It’s a public network that runs the rules by itself. The shop can’t reach the
                held money, and neither can we.
              </p>
            </Question>
            <Question ask="What stops a shop faking it?">
              <p>
                Nobody knows which nine will be asked until after the shop says it’s delivered, so it can’t line up the
                right people before then. It could still try to win them over afterwards, and nothing on Stellar can
                stop that.
              </p>
              <p>
                It can put up a bond it loses if buyers say no, and we warn buyers when orders came
                from accounts the shop’s money reached. At least seven have to answer before it’s paid, so answer if you’re asked.
              </p>
              <Link href="/cheat" className={more}>
                Try to cheat it yourself
              </Link>
            </Question>
            <Question ask="What if buyers lie?">
              <p>
                They could say it never came, to get money back and keep the clothes. One or two rarely change the result,
                because nobody chooses who’s asked. In a preorder of 20 where everyone answers, the shop is always paid if
                five lie, and usually isn’t if seven do. When half the others stay silent, five are usually enough. So answer if
                you’re asked.
              </p>
              <Link href="/cheat" className={more}>
                See how many it takes
              </Link>
            </Question>
            <Question ask="Who picks the nine?">
              <p>Nobody does. A public random number picks them, and anyone can check it.</p>
              <Link href="/draw" className={more}>
                Check a draw
              </Link>
            </Question>
            <Question ask="Do I need a crypto wallet?">
              <p>
                No. When you use your fingerprint or face, you get a Stellar account of your own. It pays for your order, and
                any refund comes back to it. You open it the way you unlock your phone, and we can’t open it.
              </p>
              <Link href="/me" className={more}>
                See your account
              </Link>
            </Question>
            <Question ask="Can I pay in naira?">
              <p>
                Not yet. Prices are fixed in dollars, and the naira beside them is only a guide. For now it’s all
                test money anyway. When it’s real, the first buyers will be people who already have digital dollars. You can
                try that now, with test USDC from Circle.
              </p>
              <Link href={`/p/${network.usdcPreorder}`} className={more}>
                Order with test USDC
              </Link>
            </Question>
            <Question ask="Can I cancel?">
              <p>
                Not once you’ve paid. If too few people order, you get all of it back. If enough do and the shop then
                calls it off, you get back what was held, and its bond if it put one up.
              </p>
            </Question>
            <Question ask="Can I order two?">
              <p>Not from one account. It’s one order each, so no account can be picked twice for the same preorder.</p>
            </Question>
            <Question ask="Why not half now, half later?">
              <p>
                If you already know each other, a deposit is simpler. If you don’t, we think it leaves you both
                exposed: your half is gone if nothing comes, and the shop has sewn it all if you never pay the rest. Here
                the shop can take up to half first too, but it can put up a bond that covers it, and the page tells you
                if it hasn’t.
              </p>
            </Question>
            <Question ask="What isn’t covered?">
              <p>
                The part the shop gets at the start, unless it put up a bond. One lost parcel: if yours is one of a few that never
                came, the shop is still paid. And buyers are asked if it came, not if they like it.
              </p>
            </Question>
          </div>
        </section>
      </main>

      <footer className="mt-20 bg-sun sm:mt-32">
        <div className={`${wrap} py-14 sm:py-20`}>
          <h2 className={`${heading} max-w-[760px]`}>See a whole preorder in about five minutes</h2>
          <p className="mt-5 max-w-[480px] text-[18px]">
            Order with practice money. We play the shop and the other buyers, and you choose how it ends.
          </p>
          <ButtonLink href="/try" className="mt-8 sm:w-fit sm:px-8">
            Try it with practice money
          </ButtonLink>
          <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-[15px]">
            <Logo size={22} onSun />
            <p>You pay with practice money.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

const PICKED = new Set([2, 4, 7, 8, 11, 13, 14, 17, 20]);

const Badge = ({ n }: { n: number }) => (
  <span className="mr-2 inline-flex size-[1.25em] translate-y-[-0.06em] items-center justify-center rounded-full bg-sun align-middle text-[0.72em]">
    {n}
  </span>
);

function Step({ n, title, art, flip, children }: { n: number; title: string; art: ReactNode; flip?: boolean; children: ReactNode }) {
  return (
    <li className="grid items-center gap-7 md:grid-cols-2 md:gap-16">
      <div className={flip ? "md:order-last" : ""}>
        <h3 className="text-[30px] sm:text-[42px]">
          <Badge n={n} /> {title}
        </h3>
        <p className="mt-4 max-w-[460px] text-[18px] text-soft">{children}</p>
      </div>
      {art}
    </li>
  );
}

/** What goes wrong today, with where we read it. */
function Risk({ when, big, sources, children }: { when: string; big: string; sources: [string, string][]; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-[32px] bg-ink p-7 text-white sm:p-10">
      <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-sun sm:text-[20px]">{when}</h3>
      <p className="mt-4 text-[32px] font-semibold leading-[1.06] tracking-[-0.045em] sm:text-[42px]">{big}</p>
      <div className="mb-6 mt-5 max-w-[460px] text-[17px] text-white/85 sm:text-[18px]">{children}</div>
      <div className="mt-auto flex flex-wrap gap-x-6">
        {sources.map(([name, href]) => (
          <a key={href} href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-[15px] text-white/75 underline underline-offset-4">
            {name}
          </a>
        ))}
      </div>
    </div>
  );
}

/** One way it can end: what nine buyers said, and where the money went. */
function Ending({ tone, yes, at, title, what }: { tone: string; yes: number; at: "shop" | "buyers"; title: string; what: string }) {
  const state = (i: number): ParcelState => (yes > 4 ? (i === 5 ? "missing" : "came") : i === 5 ? "came" : "missing");
  return (
    <div className={`flex flex-col rounded-[32px] p-6 text-white sm:p-9 ${tone}`}>
      <h4 className="text-[28px] font-semibold leading-tight tracking-[-0.035em] sm:text-[34px]">{title}</h4>
      <p className="mb-auto mt-1 pb-6 text-[18px]">{what}</p>
      <Tiles alt={`${yes} of 9 said it came`} tiles={Array.from({ length: 9 }, (_, i) => ({ n: [...PICKED][i], state: state(i) }))} />
      <div className="mt-6">
        <MoneyTrack at={at} amount="$35" light />
      </div>
    </div>
  );
}

function Question({ ask, children }: { ask: string; children: ReactNode }) {
  return (
    <details className="group border-t border-rule last:border-b">
      <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[19px] font-semibold [&::-webkit-details-marker]:hidden">
        {ask}
        <span aria-hidden className="text-3xl font-normal leading-none transition-transform duration-200 group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="max-w-[640px] space-y-2 pb-6 text-soft">{children}</div>
    </details>
  );
}
