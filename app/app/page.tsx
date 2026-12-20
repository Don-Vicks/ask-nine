import Link from "next/link";
import type { ReactNode } from "react";
import { Door, type DoorState, FRAME_ON_LIGHT, Logo } from "@/components/doors";
import { ButtonLink, Nav, Split } from "@/components/ui";
import { DOLLAR } from "@/lib/market";

const wrap = "mx-auto max-w-[1120px] px-5 sm:px-8";
const section = `${wrap} py-14 sm:py-20`;
const row = [12, 31, 47, 68, 90, 113, 134, 158, 186];

export default function Landing() {
  return (
    <div className="bg-pale text-lg font-medium leading-[1.45]">
      <main>
        <header className="overflow-hidden bg-wall text-white">
          <div className={wrap}>
            <Nav light />
            <div className="max-w-[860px] pb-12 pt-8 sm:pt-14">
              <h1 className="text-[44px] sm:text-[76px]">Preorder. Nine random buyers decide if the shop is paid.</h1>
              <p className="mb-8 mt-6 max-w-[640px] text-xl sm:text-[22px]">
                The shop gets a small part to make it. The rest stays locked until nine buyers, picked at
                random, say whether theirs came. Nobody sees an answer until all are in.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/try" className="sm:w-auto">
                  Try buying
                </ButtonLink>
                <ButtonLink href="/sell" look="line" className="sm:w-auto">
                  Sell something
                </ButtonLink>
              </div>
              <p className="mt-4 text-base">Practice money. Nothing to install.</p>
            </div>
          </div>
          <svg
            role="img"
            aria-label="Nine front doors in a row. Eight are open with a parcel inside"
            viewBox="0 -10 1280 258"
            className="block h-[150px] w-auto max-w-none sm:h-auto sm:w-full"
          >
            {row.map((n, i) => (
              <g key={n} transform={`translate(${40 + i * 134} 0) scale(1.28)`}>
                <Door n={n} state={n === 90 ? "shut" : "open"} />
              </g>
            ))}
            <rect y={202} width={1280} height={46} fill="#12302C" />
          </svg>
        </header>

        <section className={section}>
          <h2 className="mb-8 text-[38px] sm:text-5xl">How it works</h2>
          <ol className="grid gap-10 md:grid-cols-3">
            <Step art={<Split upfront={15n * DOLLAR} locked={35n * DOLLAR} />} title="1. You pay">
              A small part goes to the shop. The rest is locked.
            </Step>
            <Step
              art={<Four doors={[[3, "shut"], [60, "asked"], [32, "shut"], [61, "asked"]]} />}
              title="2. Nine buyers are asked"
            >
              When the shop says it’s delivered, nine random buyers are asked: did yours come?
            </Step>
            <Step
              art={<Four doors={[[61, "open"], [60, "open"], [35, "open"], [64, "shut"]]} />}
              title="3. Paid, or refunded"
            >
              If seven say yes, the shop gets the locked money. If most say no, buyers get it back.
            </Step>
          </ol>
        </section>

        <section className="bg-white">
          <div className={`${section} max-w-[860px]!`}>
            <h2 className="mb-6 text-[34px] sm:text-[40px]">Questions</h2>
            <Question ask="Can the shop cheat?">
              <p>
                It’s hard when buyers answer, because nobody can know which nine will be asked. If it delivers
                nothing and bribes 80 of 200 buyers, it gets paid 2.8% of the time.
              </p>
              <p>
                It’s easier when they don’t. At least seven have to answer before the shop is paid, so answer if
                you’re asked.
              </p>
              <More href="/cheat">Try to cheat it</More>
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
                locked money, and neither can we.
              </p>
            </Question>
            <Question ask="What isn’t covered?">
              <p>
                The small part the shop gets at the start. One lost parcel: if yours is one of a few that never
                came, the shop is still paid. And buyers are asked if it came, not if they like it.
              </p>
            </Question>
          </div>
        </section>
      </main>

      <footer className={`${wrap} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-8 text-base`}>
        <Logo size={24} />
        <p>Runs on Stellar’s test network with practice money.</p>
      </footer>
    </div>
  );
}

function Step({ art, title, children }: { art: ReactNode; title: string; children: ReactNode }) {
  return (
    <li>
      <div className="flex h-[130px] items-center sm:h-[170px]">{art}</div>
      <h3 className="mb-2 mt-4 text-[26px]">{title}</h3>
      <p className="text-soft">{children}</p>
    </li>
  );
}

function Question({ ask, children }: { ask: string; children: ReactNode }) {
  return (
    <details className="group border-t-2 border-fog last:border-b-2">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-xl font-bold [&::-webkit-details-marker]:hidden">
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
    <svg aria-hidden viewBox="0 -34 460 194" className="h-full w-full">
      {doors.map(([n, state], i) => (
        <g key={n} transform={`translate(${i * 120} 0)`}>
          <Door n={n} state={state} frame={FRAME_ON_LIGHT} />
        </g>
      ))}
    </svg>
  );
}
