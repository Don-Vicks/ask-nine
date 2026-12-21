import Link from "next/link";
import type { ReactNode } from "react";
import { Door, type DoorState, Logo } from "@/components/doors";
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
                <h1 className="text-[34px] sm:text-[64px]">
                  Preorder. Nine random buyers decide if the shop is paid.
                </h1>
                <p className="mb-8 mt-5 max-w-[600px] text-lg text-soft sm:text-xl">
                  The shop gets a small part to make it. The rest is held until
                  nine buyers, picked at random, say whether theirs came. Nobody
                  sees an answer until all are in.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <ButtonLink href="/try" className="sm:w-[200px]">
                    Try buying
                  </ButtonLink>
                  <ButtonLink href="/sell" look="line" className="sm:w-[200px]">
                    Sell something
                  </ButtonLink>
                </div>
                <p className="mt-4 text-[15px] text-soft">
                  Practice money. Nothing to install.
                </p>
              </div>
              <Receipt />
            </div>
          </div>
        </header>

        <section className={section}>
          <h2 className="mb-8 text-[34px] sm:text-[44px]">How it works</h2>
          <ol className="grid gap-10 md:grid-cols-3">
            <Step art={<Money />} title="1. You preorder">
              A small part goes to the shop to make it. The rest is held until
              buyers say it came.
            </Step>
            <Step
              art={
                <Four
                  doors={[
                    [3, "shut"],
                    [60, "asked"],
                    [32, "shut"],
                    [61, "asked"],
                  ]}
                />
              }
              title="2. Nine buyers are asked"
            >
              When the shop says it’s delivered, nine random buyers are asked:
              did yours come?
            </Step>
            <Step
              art={
                <Four
                  doors={[
                    [61, "open"],
                    [60, "open"],
                    [35, "open"],
                    [64, "no"],
                  ]}
                />
              }
              title="3. Paid, or refunded"
            >
              If seven say yes, the shop gets the held money. If not, buyers get
              it back.
            </Step>
          </ol>
        </section>

        <section className="bg-white">
          <div
            className={`${section} grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-16`}
          >
            <h2 className="text-[34px] sm:text-[40px]">Questions</h2>
            <div>
              <Question ask="Can the shop cheat?">
                <p>
                  It’s hard when buyers answer, because nobody can know which
                  nine will be asked. If it delivers nothing and bribes 80 of
                  200 buyers, it gets paid 2.8% of the time.
                </p>
                <p>
                  It’s easier when they don’t. At least seven have to answer
                  before the shop is paid, so answer if you’re asked.
                </p>
                <More href="/cheat">Try to cheat it</More>
              </Question>
              <Question ask="What if the nine don’t agree?">
                <p>
                  If four, five or six say yes, it’s too close. Up to 12 more
                  buyers are asked, and two in three have to say yes.
                </p>
              </Question>
              <Question ask="Who picks the nine?">
                <p>
                  A public random number that doesn’t exist until after the shop
                  says “delivered”. Anyone can check it.
                </p>
                <More href="/draw">Check a draw</More>
              </Question>
              <Question ask="Who holds the money?">
                <p>
                  Stellar does. It’s a public network that runs the rules by
                  itself. The shop can’t reach the held money, and neither can
                  we.
                </p>
              </Question>
              <Question ask="What isn’t covered?">
                <p>
                  The small part the shop gets at the start. One lost parcel: if
                  yours is one of a few that never came, the shop is still paid.
                  And buyers are asked if it came, not if they like it.
                </p>
              </Question>
            </div>
          </div>
        </section>
        <section className="bg-ink text-white">
          <div className={section}>
            <h2 className="text-[32px] sm:text-[44px]">
              See it work in three minutes
            </h2>
            <p className="mt-3 text-white/70">
              Play it with practice money. We play everyone else, so you see a
              whole preorder from order to payout.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink
                href="/try"
                look="line"
                className="border-white! bg-white! text-ink! sm:w-[200px]"
              >
                Try buying
              </ButtonLink>
              <ButtonLink
                href="/sell?practice"
                look="line"
                className="border-white! bg-transparent! text-white! sm:w-[200px]"
              >
                Try selling
              </ButtonLink>
            </div>
            <p className="mt-8 font-mono text-[12px] tracking-[0.08em] text-white/60">
              DON’T TAKE OUR WORD FOR IT
            </p>
            <div className="mt-1 flex flex-wrap gap-x-6">
              <Link
                href="/cheat"
                className="inline-flex min-h-11 items-center font-semibold underline"
              >
                Try to cheat it
              </Link>
              <Link
                href="/draw"
                className="inline-flex min-h-11 items-center font-semibold underline"
              >
                Check who was picked
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={`${wrap} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-8 text-base`}
      >
        <Logo size={24} />
        <p className="text-soft">
          Runs on Stellar’s test network with practice money.
        </p>
      </footer>
    </div>
  );
}

function Step({
  art,
  title,
  children,
}: {
  art: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <li>
      <div className="flex h-[130px] items-center sm:h-[170px]">{art}</div>
      <h3 className="mb-2 mt-4 text-[22px]">{title}</h3>
      <p className="text-soft">{children}</p>
    </li>
  );
}

function Question({ ask, children }: { ask: string; children: ReactNode }) {
  return (
    <details className="group border-t border-rule last:border-b">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        {ask}
        <span
          aria-hidden
          className="text-3xl leading-none transition-transform group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="space-y-2 pb-5 text-soft">{children}</div>
    </details>
  );
}

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link
    href={href}
    className="inline-flex min-h-11 items-center font-bold text-ink underline"
  >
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

/** The whole idea on one receipt: what you pay, who decides, what happened. */
function Receipt() {
  const said = [1, 1, 1, 0, 1, 1, 1, 1, 0];
  return (
    <div
      role="img"
      aria-label="An example: a $50 jacket. $15 to the shop, $35 held. 7 of 9 buyers said it came, so the shop was paid."
      className="rounded-[22px] border border-rule bg-white p-6 shadow-[0_8px_30px_rgba(17,17,16,0.06)]"
    >
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">Harbour rain jacket</span>
        <span className="font-mono text-xl font-semibold">$50</span>
      </div>
      <div className="mt-4 border-t border-dashed border-[#bdbdb8] pt-3 text-[15px]">
        <div className="flex justify-between py-1">
          <span>To the shop now</span>
          <span className="font-mono">$15</span>
        </div>
        <div className="flex justify-between py-1 font-semibold">
          <span>Held until buyers confirm</span>
          <span className="font-mono">$35</span>
        </div>
      </div>
      <div className="mt-4 border-t border-dashed border-[#bdbdb8] pt-4">
        <div className="font-mono text-[12px] tracking-[0.08em] text-soft">
          9 RANDOM BUYERS
        </div>
        <div className="mt-2.5 grid grid-cols-9 gap-1.5">
          {said.map((yes, i) => (
            <span
              key={i}
              className={`h-8 rounded-[7px] ${yes ? "bg-ink" : "border-[1.5px] border-tom bg-white"}`}
            />
          ))}
        </div>
        <div className="mt-3 flex justify-between text-[15px]">
          <span>7 said it came</span>
          <span className="font-semibold">Shop gets the $35</span>
        </div>
      </div>
    </div>
  );
}

/** Step one's picture: where the $50 goes. */
function Money() {
  return (
    <div aria-hidden className="flex w-full gap-2 font-mono">
      <div className="flex-[3] rounded-[12px] border border-rule bg-white p-3">
        <div className="text-[11px] tracking-[0.08em] text-soft">
          TO THE SHOP
        </div>
        <div className="mt-1 text-[26px] font-semibold">$15</div>
      </div>
      <div className="flex-[7] rounded-[12px] bg-ink p-3 text-white">
        <div className="text-[11px] tracking-[0.08em] text-white/60">HELD</div>
        <div className="mt-1 text-[26px] font-semibold">$35</div>
      </div>
    </div>
  );
}
