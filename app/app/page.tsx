import type { ReactNode } from "react";
import { Door, type DoorState, FRAME_ON_LIGHT, Logo } from "@/components/doors";
import { ButtonLink, Nav, Split } from "@/components/ui";
import { DOLLAR } from "@/lib/market";

const wrap = "mx-auto max-w-[1120px] px-5 sm:px-8";
const section = `${wrap} py-16 sm:py-[88px]`;
const row = [12, 31, 47, 68, 90, 113, 134, 158, 186];

export default function Landing() {
  return (
    <div className="bg-pale text-lg font-medium leading-[1.45]">
      <header className="overflow-hidden bg-wall text-white">
        <div className={wrap}>
          <Nav light />
          <div className="max-w-[940px] pb-14 pt-10 sm:pt-14">
            <h1 className="text-[44px] sm:text-[76px]">
              Preorder together. The seller is paid when buyers say it came.
            </h1>
            <p className="mb-8 mt-6 max-w-[760px] text-xl sm:text-[22px]">
              Most of your money stays locked until it arrives. Then nine buyers, picked at random, are
              asked one question.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/try" className="sm:w-auto">
                Try it as a buyer
              </ButtonLink>
              <ButtonLink href="/cheat" look="line" className="sm:w-auto">
                Try to cheat it
              </ButtonLink>
            </div>
          </div>
        </div>
        <svg
          role="img"
          aria-label="Nine front doors in a row. Eight are open with a parcel inside"
          viewBox="0 -10 1280 258"
          className="block h-[170px] w-auto max-w-none sm:h-auto sm:w-full"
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
        <div className="grid gap-11 md:grid-cols-3">
          <Step
            art={<Split upfront={15n * DOLLAR} locked={35n * DOLLAR} />}
            title="Pay, but mostly locked"
          >
            The seller gets a small part to start making it. You see how much before you pay. The rest is
            locked.
          </Step>
          <Step
            art={<Four doors={[[3, "shut"], [60, "asked"], [32, "shut"], [61, "asked"]]} />}
            title="Nine buyers are picked"
          >
            Once the seller says it’s delivered, nine buyers are drawn. Nobody can know who, or choose them.
          </Step>
          <Step
            art={<Four doors={[[61, "open"], [60, "open"], [35, "open"], [64, "shut"]]} />}
            title="Seven say yes, seller’s paid"
          >
            If three or fewer do, everyone gets their locked money back. In between, 12 more are asked.
          </Step>
        </div>
      </section>

      <section className="bg-white">
        <div className={section}>
          <h2 className="mb-8 text-[38px] sm:text-5xl">Nobody has to go first</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <Side title="If you’re buying" className="bg-fog">
              <p>You don’t have to hand a stranger the full price and hope.</p>
              <p>If it never comes, your locked money is back without a fight.</p>
              <p>If too few people order, you get all of it back.</p>
            </Side>
            <Side title="If you’re selling" className="bg-lit">
              <p>People who’ve never heard of you can order without worrying.</p>
              <p>You get money up front to make it.</p>
              <p>Every order is already paid for, so nobody turns it away at the door.</p>
            </Side>
          </div>
        </div>
      </section>

      <section className="bg-wall text-white">
        <div className={`${section} grid items-center gap-12 md:grid-cols-2 md:gap-16`}>
          <div>
            <h2 className="mb-5 text-[38px] sm:text-5xl">What if the seller pays people to say yes?</h2>
            <p className="mb-7 text-xl">
              They’d have to buy off most of the buyers, because they can’t know which nine will be asked.
            </p>
            <ButtonLink href="/cheat" className="sm:w-auto sm:self-start">
              Try to cheat it
            </ButtonLink>
          </div>
          <table className="w-full border-collapse">
            <caption className="pb-3 text-left text-[17px] font-semibold">
              Chance the seller is paid, out of 200 buyers
            </caption>
            <tbody>
              {[
                ["Delivered nothing, bribed 80", "2.8%"],
                ["Delivered nothing, bribed 100", "13.3%"],
                ["Delivered to 160, 40 still waiting", "97.1%"],
                ["Delivered to 180, 20 still waiting", "99.9%+"],
              ].map(([what, chance]) => (
                <tr key={what} className="border-t-2 border-dim">
                  <th scope="row" className="py-4 text-left text-[19px] font-semibold leading-tight">
                    {what}
                  </th>
                  <td className="whitespace-nowrap py-4 pl-5 text-right text-3xl font-extrabold tracking-[-0.03em] text-lit">
                    {chance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${section} grid gap-12 md:grid-cols-2 md:gap-16`}>
        <div className="space-y-4">
          <h2 className="text-[34px] sm:text-[40px]">Who holds the money?</h2>
          <p>
            Stellar does. It’s a public network that runs the rules by itself. The seller can’t reach the
            locked money, and neither can we.
          </p>
          <p>
            The draw uses a public random number that doesn’t exist until after the seller says
            “delivered”. Anyone can check it.
          </p>
          <ButtonLink href="/draw" look="line" className="sm:inline-flex sm:w-auto">
            Check a draw
          </ButtonLink>
        </div>
        <div className="space-y-4">
          <h2 className="text-[34px] sm:text-[40px]">What it doesn’t do</h2>
          <p>
            <b>It doesn’t cover the first part.</b> That money goes to the seller to get started.
          </p>
          <p>
            <b>It doesn’t judge quality.</b> Buyers are asked if it came, not if they like it.
          </p>
          <p>
            <b>It isn’t for small groups.</b> You need at least 20 buyers for a fair draw.
          </p>
        </div>
      </section>

      <footer className="bg-lit">
        <div className={`${wrap} pb-9 pt-14 sm:pt-16`}>
          <div className="flex flex-wrap items-center justify-between gap-7">
            <h2 className="text-[38px] sm:text-5xl">Got something to sell?</h2>
            <ButtonLink href="/sell" look="ink" className="sm:w-auto">
              Set up a preorder
            </ButtonLink>
          </div>
          <div className="mt-11 flex flex-wrap items-center justify-between gap-3.5 text-base">
            <Logo size={24} />
            <p>Runs on Stellar’s test network with practice money.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Step({ art, title, children }: { art: ReactNode; title: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex h-[190px] items-center">{art}</div>
      <h3 className="mb-2.5 mt-5 text-[28px]">{title}</h3>
      <p className="text-soft">{children}</p>
    </div>
  );
}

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

const Side = ({ title, className, children }: { title: string; className: string; children: ReactNode }) => (
  <div className={`space-y-3.5 rounded-box p-7 text-[19px] sm:p-10 ${className}`}>
    <h3 className="pb-2 text-[34px]">{title}</h3>
    {children}
  </div>
);
