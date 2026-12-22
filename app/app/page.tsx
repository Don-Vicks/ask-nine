import Link from "next/link";
import type { ReactNode } from "react";
import { Door, type DoorState, Logo } from "@/components/doors";
import { LiveReceipt, Reveal } from "@/components/landing-motion";
import { type Photo, photo } from "@/lib/photos";
import { ButtonLink, Nav } from "@/components/ui";

const wrap = "mx-auto max-w-[1120px] px-5 sm:px-8";
const section = `${wrap} py-14 sm:py-20`;

export default function Landing() {
  return (
    <div className="bg-pale text-lg leading-[1.5]">
      <main>
        <header className="overflow-hidden bg-white">
          <div className={wrap}>
            <Nav />
            <div className="grid items-center gap-10 pb-14 pt-6 sm:pt-12 lg:grid-cols-[1fr_400px] lg:gap-16">
              <div>
                <h1 className="text-[34px] sm:text-[64px]">Pay part now. The rest waits until it comes.</h1>
                <p className="mb-8 mt-5 max-w-[600px] text-lg text-soft sm:text-xl">
                  The shop gets part of the price to make it. The rest is held until nine buyers, picked at random,
                  say theirs came. If it never comes, buyers get the held money back, plus the shop’s bond if it put
                  one up.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <ButtonLink href="/try" className="sm:w-[200px]">
                    Try buying
                  </ButtonLink>
                  <ButtonLink href="/sell" look="line" className="sm:w-[200px]">
                    Sell something
                  </ButtonLink>
                </div>
                <p className="mt-4 text-[15px] text-soft">Practice money. Nothing to install.</p>
              </div>
              <LiveReceipt />
            </div>
          </div>
        </header>

        <section className="border-y border-rule bg-white">
          <div className={`${wrap} grid gap-8 py-10 sm:grid-cols-3 sm:py-12`}>
            <Stat n="9" title="buyers picked at random" note="After the shop says it’s delivered, never before." />
            <Stat n="7" title="yes answers to pay the shop" note="Answers stay sealed until all are in." />
            <Stat n="0" title="people who can move the held money" note="Not the shop, and not us. Stellar holds it." />
          </div>
        </section>

        <section className={`${section} pb-0 sm:pb-0`}>
          <div className="font-mono text-[12px] tracking-[0.08em] text-soft">MADE TO ORDER, PAID FOR FIRST</div>
          <h2 className="mt-2 text-[34px] sm:text-[44px]">For anything a shop makes after you pay</h2>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {GOODS.map(([name, item, price, shop], i) => (
              <Reveal key={name} delay={i * 90}>
                <li className="relative overflow-hidden rounded-[18px] border border-rule bg-white">
                  <img src={photo(name, 600)} alt={`${item}, an example`} loading="lazy" className="aspect-[4/5] w-full object-cover" />
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-ink">
                    EXAMPLE
                  </span>
                  <div className="p-3.5 sm:p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <b className="text-[15px] leading-tight sm:text-[17px]">{item}</b>
                      <span className="font-mono text-[15px] font-semibold">{price}</span>
                    </div>
                    <div className="mt-0.5 text-[13px] text-soft sm:text-[14px]">{shop}</div>
                  </div>
                </li>
              </Reveal>
            ))}
          </ul>
        </section>

        <section className={section}>
          <h2 className="mb-8 text-[34px] sm:text-[44px]">How it works</h2>
          <ol className="grid gap-10 md:grid-cols-3">
            <Step art={<Money />} title="1. You preorder">
              Part goes to the shop to make it, never more than half. The rest is held until buyers say it came.
            </Step>
            <Step
              art={<Four doors={[[3, "shut"], [60, "asked"], [32, "shut"], [61, "asked"]]} />}
              title="2. Nine buyers are asked"
            >
              When the shop says it’s delivered, nine random buyers are asked: did yours come?
            </Step>
            <Step
              art={<Four doors={[[61, "open"], [60, "open"], [35, "open"], [64, "no"]]} />}
              title="3. Paid, or refunded"
            >
              Seven yes and the shop gets the held money. Three or fewer, and buyers get it back. In between, 12 more are asked.
            </Step>
          </ol>
        </section>

        <section className="bg-white">
          <div className={`${section} grid gap-8 lg:grid-cols-[320px_1fr] lg:gap-16`}>
            <h2 className="text-[34px] sm:text-[40px]">Why not just pay the shop?</h2>
            <Compare />
          </div>
        </section>

        <section className="bg-[#f6ece6]">
          <div className={section}>
            <div className="font-mono text-[12px] tracking-[0.08em] text-tom">ONE PREORDER, START TO FINISH</div>
            <h2 className="mt-2 max-w-[700px] text-[34px] sm:text-[44px]">Ada orders a rain jacket from a shop she found on Instagram</h2>
            <ol className="mt-10 grid gap-4 md:grid-cols-4">
              {STORY.map(([day, title, text], i) => (
                <Reveal key={day} delay={i * 120} className="h-full">
                  <li className="flex h-full flex-col rounded-[18px] bg-white p-5 shadow-[0_8px_30px_rgba(17,17,16,0.05)]">
                    <span className="w-fit rounded-full bg-ink px-2.5 py-0.5 font-mono text-[12px] tracking-[0.06em] text-white">
                      {day}
                    </span>
                    <b className="mt-3 text-[19px] leading-tight">{title}</b>
                    <span className="mt-2 text-[16px] text-soft">{text}</span>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className={section}>
          <div className="grid gap-5 md:grid-cols-2">
            <Pitch
              who="FOR BUYERS"
              title="Order early without the gamble"
              points={[
                "Most of what you pay waits until buyers say it came.",
                "If it never comes, that part comes back to you.",
                "Picked to answer? It’s one tap: did yours come?",
              ]}
              href="/try"
              go="Try buying"
            />
            <Pitch
              who="FOR SHOPS"
              title="Get paid to make it, before you make it"
              points={[
                "Part of every order comes to you up front, to make them.",
                "Buyers who’ve been let down before can trust you on day one.",
                "The rest is paid to you once buyers confirm. No chasing.",
              ]}
              href="/sell?practice"
              go="Try selling"
            />
          </div>
        </section>

        <section className="bg-white">
          <div className={`${section} grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-16`}>
            <h2 className="text-[34px] sm:text-[40px]">Questions</h2>
            <div>
            <Question ask="What stops a shop faking it?">
              <p>
                Nobody knows which nine will be asked until after the shop says it’s delivered, and nobody sees an
                answer until all are in. So a shop can’t know whose word to buy.
              </p>
              <p>
                It can put up a bond it loses if buyers say no, and we warn buyers when the shop’s own money paid
                for orders. At least seven have to answer before it’s paid, so answer if you’re asked.
              </p>
            </Question>
            <Question ask="What if the nine don’t agree?">
              <p>
                If four, five or six say yes, it’s too close. Up to 12 more buyers are asked, and two in three
                have to say yes.
              </p>
            </Question>
            <Question ask="Who picks the nine?">
              <p>
                A public random number that doesn’t exist until after the shop says “delivered”. Anyone can
                check it.
              </p>
              <More href="/draw">Check a draw</More>
            </Question>
            <Question ask="Who holds the money?">
              <p>
                Stellar does. It’s a public network that runs the rules by itself. The shop can’t reach the
                held money, and neither can we.
              </p>
            </Question>
            <Question ask="What isn’t covered?">
              <p>
                The part the shop gets at the start, unless it put up a bond. One lost parcel: if yours is one of a few that never
                came, the shop is still paid. And buyers are asked if it came, not if they like it.
              </p>
            </Question>
            </div>
          </div>
        </section>
        <section className="bg-ink text-white">
          <div className={section}>
            <h2 className="text-[32px] sm:text-[44px]">See it work in three minutes</h2>
            <p className="mt-3 text-white/70">
              Play it with practice money. We play everyone else, so you see a whole preorder from order to payout.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/try" look="line" className="border-white! bg-white! text-ink! sm:w-[200px]">
                Try buying
              </ButtonLink>
              <ButtonLink href="/sell?practice" look="line" className="border-white! bg-transparent! text-white! sm:w-[200px]">
                Try selling
              </ButtonLink>
            </div>
            <p className="mt-8 font-mono text-[12px] tracking-[0.08em] text-white/60">CHECK ANY RESULT YOURSELF</p>
            <div className="mt-1 flex flex-wrap gap-x-6">
              <Link href="/draw" className="inline-flex min-h-11 items-center font-semibold underline">
                Check who was picked
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={`${wrap} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-8 text-base`}>
        <Logo size={24} />
        <p className="text-soft">Runs on Futurenet, one of Stellar’s test networks, with practice money. Product photos from Unsplash.</p>
      </footer>
    </div>
  );
}

function Step({ art, title, children }: { art: ReactNode; title: string; children: ReactNode }) {
  return (
    <li>
      <Reveal>
        <div className="flex h-[130px] items-center sm:h-[170px]">{art}</div>
        <h3 className="mb-2 mt-4 text-[22px]">{title}</h3>
        <p className="text-soft">{children}</p>
      </Reveal>
    </li>
  );
}

function Question({ ask, children }: { ask: string; children: ReactNode }) {
  return (
    <details className="group border-t border-rule last:border-b">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        {ask}
        <span aria-hidden className="text-3xl leading-none transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="space-y-2 pb-5 text-soft">{children}</div>
    </details>
  );
}

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="inline-flex min-h-11 items-center font-bold text-ink underline">
    {children}
  </Link>
);

function Four({ doors }: { doors: [number, DoorState][] }) {
  return (
    <svg aria-hidden viewBox="0 30 460 124" className="h-[90px] w-full">
      {doors.map(([n, state], i) => (
        <g key={n} transform={`translate(${i * 120} 0)`}>
          <Door n={n} state={state} />
        </g>
      ))}
    </svg>
  );
}

/** Step one's picture: where the $50 goes. */
function Money() {
  return (
    <div aria-hidden className="flex w-full gap-2 font-mono">
      <div className="flex-[3] rounded-[12px] border border-rule bg-white p-3">
        <div className="text-[11px] tracking-[0.08em] text-soft">TO THE SHOP</div>
        <div className="mt-1 text-[26px] font-semibold">$15</div>
      </div>
      <div className="flex-[7] rounded-[12px] bg-ink p-3 text-white">
        <div className="text-[11px] tracking-[0.08em] text-white/60">HELD</div>
        <div className="mt-1 text-[26px] font-semibold">$35</div>
      </div>
    </div>
  );
}

const ROWS: [string, string, string][] = [
  ["If it never comes", "You chase the shop, or your bank.", "You get the held money back."],
  ["Who says it came", "The shop.", "Nine buyers, picked at random."],
  ["Who holds the money", "The shop, from day one.", "Stellar, until buyers say it came."],
  ["What the shop gets first", "Everything.", "Part of it, to make it. Never more than half."],
];

/** Paying a shop up front, next to Ask Nine. */
function Compare() {
  return (
    <div className="overflow-hidden rounded-[22px] border border-rule bg-white text-[14px] sm:text-[16px]">
      <div className="grid grid-cols-[1fr_1fr_1fr] gap-3 border-b border-rule bg-fog px-4 py-3 sm:gap-4 sm:px-5 font-mono text-[12px] tracking-[0.08em] text-soft">
        <span />
        <span>PAY UP FRONT</span>
        <span className="text-ink">ASK NINE</span>
      </div>
      {ROWS.map(([what, usual, ours]) => (
        <div key={what} className="grid grid-cols-[1fr_1fr_1fr] gap-3 border-b border-rule px-4 py-4 last:border-0 sm:gap-4 sm:px-5">
          <span className="font-semibold">{what}</span>
          <span className="text-soft">{usual}</span>
          <span className="font-semibold">{ours}</span>
        </div>
      ))}
    </div>
  );
}

function Pitch({ who, title, points, href, go }: { who: string; title: string; points: string[]; href: string; go: string }) {
  return (
    <div className="flex flex-col rounded-[22px] border border-rule bg-white p-7 shadow-[0_8px_30px_rgba(17,17,16,0.06)]">
      <div className="font-mono text-[12px] tracking-[0.08em] text-soft">{who}</div>
      <h3 className="mt-2 text-[26px] sm:text-[30px]">{title}</h3>
      <ul className="mb-6 mt-4 space-y-2.5">
        {points.map((p) => (
          <li key={p} className="flex gap-3 text-soft">
            <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-ink" />
            {p}
          </li>
        ))}
      </ul>
      <ButtonLink href={href} look="line" className="mt-auto sm:w-[200px]">
        {go}
      </ButtonLink>
    </div>
  );
}

const STORY: [string, string, string][] = [
  ["DAY 1", "Ada preorders", "$15 goes to the shop to make it. The other $35 is held. She can see exactly where it is."],
  ["DAY 3", "It’s going ahead", "Twenty people have ordered, so the shop starts making them. Its bond is held too."],
  ["DAY 12", "Nine are picked", "The shop says they’re delivered. A random number nobody knew picks nine buyers. Ada is one."],
  ["DAY 13", "Seven say yes", "Ada taps “It came”, and so do six others. The shop gets the held money, without chasing anyone."],
];

function Stat({ n, title, note }: { n: string; title: string; note: string }) {
  return (
    <Reveal>
      <div className="flex items-baseline gap-4">
        <span className="font-mono text-[64px] font-semibold leading-none tracking-[-0.04em] sm:text-[80px]">{n}</span>
        <span className="text-[20px] font-semibold leading-tight">{title}</span>
      </div>
      <p className="mt-2 text-[16px] text-soft">{note}</p>
    </Reveal>
  );
}

const GOODS: [Photo, string, string, string][] = [
  ["suit", "Ankara two-piece", "$80", "Tailored to your size"],
  ["dress", "Wax-print dress", "$60", "Sewn after you order"],
  ["bag", "Leather weekend bag", "$95", "Hand-stitched in a batch of 30"],
  ["sneakers", "Custom sneakers", "$70", "Made in your colours"],
];
